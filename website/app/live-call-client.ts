import {nativeSystemAudio} from './native-system-audio';
import {callSocketURL} from "../packages/chatbox-client/runtime";
import type {Device,types} from 'mediasoup-client';
import type {CallAudioEngine,AudioConnection} from './call-audio-engine';
let warmRtc:{at:number;promise:Promise<RTCIceServer[]>}|null=null;
export function prepareLiveCall(){
 if(!warmRtc||Date.now()-warmRtc.at>300000)warmRtc={at:Date.now(),promise:fetch('/api/rtc/config',{cache:'no-store',signal:AbortSignal.timeout(4000)}).then(async r=>{if(!r.ok)throw Error('RTC configuration unavailable.');return (await r.json()).iceServers||[];}).catch(()=>{warmRtc=null;return [];})};
 return {rtc:warmRtc.promise,device:import('mediasoup-client')};
}
export type LiveTrack={id:string;userId:string;source:string;kind:string;stream:MediaStream;consumer?:types.Consumer};
export class LiveCallClient {
 ws:WebSocket|null=null;device:Device|null=null;send:types.Transport|null=null;recv:types.Transport|null=null;
 producers=new Map<string,types.Producer>();tracks=new Map<string,LiveTrack>();pending=new Map<number,{resolve:(v:any)=>void;reject:(e:Error)=>void;timer:ReturnType<typeof setTimeout>}>();
 screenAudioClose:(()=>void)|null=null;
 audioEngine:'mediasoup'|'livekit'='mediasoup';audio:CallAudioEngine|null=null;audioStarting:Promise<void>|null=null;legacyStarting:Promise<void>|null=null;answered=false;
 private instance='';
 private initialized=false;
 private latestSnapshot:any=null;
 callId='';userId='';expectedAudio=new Set<string>();mediaReady=false;wantMicrophone=false;canSpeak=true;seq=0;closed=false;consuming=new Set<string>();offset=0;lead=700;
 onEvent:(type:string,data:any)=>void;iceServers:RTCIceServer[]=[];
 recovery=new Map<string,ReturnType<typeof setTimeout>>();restarting=new Set<string>();readinessTimer:ReturnType<typeof setInterval>|null=null;unreadySince=0;reconciling=false;
 lastSignalProbe=0;probingSignal=false;
 get signalingReady(){return !this.closed&&this.ws?.readyState===WebSocket.OPEN&&!!this.callId;}
 constructor(onEvent:LiveCallClient['onEvent'],identifiers?:{callId:string;instance:string}){this.onEvent=onEvent;this.instance=identifiers?.instance||'';}
 rpc(method:string,data:Record<string,unknown>={}):Promise<any>{
  return new Promise((resolve,reject)=>{if(this.closed||this.ws?.readyState!==WebSocket.OPEN){reject(Error('Connection is unavailable.'));return;}const id=++this.seq;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Signaling request timed out.'));},6000);this.pending.set(id,{resolve,reject,timer});this.ws.send(JSON.stringify({id,method,...data}));});
 }
 async connect(ticket:string){
  const url=callSocketURL();
  this.ws=new WebSocket(url);
  this.ws.onmessage=e=>{let b;try{b=JSON.parse(e.data);}catch{return;}if(b.id){const p=this.pending.get(b.id);if(p){clearTimeout(p.timer);this.pending.delete(b.id);b.error?p.reject(Error(b.error)):p.resolve(b.result);if(!b.error&&this.callId)void window.chatboxNative?.request('connection',{action:'alive'}).catch(()=>{});}}else this.event(b.type,b.data);};
  this.ws.onclose=e=>{if(!this.closed)this.onEvent('disconnected',{transferred:e.code===4009,forbidden:e.code===4003});for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Connection closed.'));}this.pending.clear();};
  await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Media service is unavailable.')),6000);this.ws!.onopen=()=>{clearTimeout(timer);resolve();};this.ws!.onerror=()=>{clearTimeout(timer);reject(Error('Media service is unavailable.'));};});
  let snapshot=await this.rpc('auth',{ticket});this.lastSignalProbe=Date.now();this.callId=snapshot.call.id;this.userId=snapshot.userId||'';this.canSpeak=!!snapshot.call.members.find((m:any)=>m.user_id===this.userId)?.can_speak;this.expectedAudio=new Set((snapshot.producers||[]).filter((p:any)=>p.kind==='audio'&&p.userId!==this.userId).map((p:any)=>p.id));
  // Clock calibration must not serialize seven network round trips before audio.
  const calibration=Promise.allSettled([0,1,2].map(async()=>{const start=performance.timeOrigin+performance.now(),r=await this.rpc('clock'),end=performance.timeOrigin+performance.now();return {rtt:end-start,offset:r.serverTime-(end+start)/2};})).then(results=>{const samples=results.flatMap(r=>r.status==='fulfilled'?[r.value]:[]).sort((a,b)=>a.rtt-b.rtt);if(samples.length){this.offset=samples[0].offset;this.lead=Math.min(1000,Math.max(500,Math.ceil(samples[0].rtt*2+300)));}});
  const warm=prepareLiveCall(),rtc=warm.rtc.then(servers=>{this.iceServers=servers;});
  const {Device}=await warm.device;this.device=new Device();await this.device.load({routerRtpCapabilities:await this.rpc('capabilities')});
  await rtc;void calibration;
  if((this.latestSnapshot?.call?.snapshot_at||0)>(snapshot.call.snapshot_at||0))snapshot={...this.latestSnapshot,userId:this.userId};
  this.initialized=true;this.canSpeak=!!snapshot.call.members.find((m:any)=>m.user_id===this.userId)?.can_speak;
  this.audioEngine=snapshot.call.audio_engine==='livekit'?'livekit':'mediasoup';this.answered=!!snapshot.call.answered_at;
  if(this.audioEngine==='mediasoup')await this.ensureLegacyMedia();
  else if(this.answered)await this.ensureAudio();
  this.readinessTimer=setInterval(()=>void this.checkReadiness(),2000);this.unreadySince=Date.now();
  this.onEvent('snapshot',snapshot);void this.consumeAll(snapshot.producers||[]).catch(e=>this.onEvent('error',e.message));return snapshot;
 }
 async ensureLegacyMedia(){if(this.send&&this.recv)return;if(this.legacyStarting)return this.legacyStarting;this.legacyStarting=Promise.all([this.transport('send'),this.transport('recv')]).then(([send,recv])=>{if(this.closed){send.close();recv.close();return;}this.send=send;this.recv=recv;}).finally(()=>{this.legacyStarting=null;});return this.legacyStarting;}
 async ensureAudio(){
  if(this.audioStarting)return this.audioStarting;if(this.audio||this.closed||!this.answered)return;
  this.audioStarting=(async()=>{
   const {LiveKitVoice}=await import('./livekit-voice');
   if(this.closed)return;
   const response=await fetch('/api/calls/audio',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({callId:this.callId,instance:this.instance}),cache:'no-store',signal:AbortSignal.timeout(7000)});
   if(!response.ok)throw Error('Audio connection is unavailable.');const connection=await response.json() as AudioConnection;if(this.closed)return;
   const voice=new LiveKitVoice((type,data)=>{
    if(this.closed)return;
    if(type==='tracks'){for(const id of this.tracks.keys())if(id.startsWith('livekit:'))this.tracks.delete(id);for(const track of data)this.tracks.set(track.id,track);this.onEvent('tracks',[...this.tracks.values()]);}
    else if(type==='state')this.emitMediaState();
    else if(type==='local'){this.producers.set('microphone',{id:'livekit-microphone'} as types.Producer);this.onEvent(type,data);}
    else if(type==='local-closed'){this.producers.delete('microphone');this.onEvent(type,data);}
    else if(type==='diagnostic')console.debug('[ChatBox audio]',data);
    else this.onEvent(type,data);
   });
   this.audio=voice;try{await voice.connect(connection);if(this.closed)voice.close();}catch(error){voice.close();if(this.audio===voice)this.audio=null;throw error;}
  })().finally(()=>{this.audioStarting=null;});return this.audioStarting;
 }
 async checkReadiness(){
  if(this.closed)return;
  if(this.signalingReady&&!this.probingSignal&&Date.now()-this.lastSignalProbe>=8000){this.probingSignal=true;this.lastSignalProbe=Date.now();void this.rpc('clock').catch(()=>{if(!this.closed){this.onEvent('disconnected',{reason:'Signaling connection stopped responding.'});this.dispose();}}).finally(()=>{this.probingSignal=false;});}
  this.emitMediaState();if(this.mediaReady||!this.answered){this.unreadySince=0;return;}
  this.unreadySince||=Date.now();
  if(Date.now()-this.unreadySince>14000){this.onEvent('disconnected',{reason:'Media connection did not become ready.'});this.dispose();return;}
  if(this.reconciling)return;this.reconciling=true;
  try{const fresh=await this.rpc('snapshot');if(!this.closed){await this.consumeAll(fresh.producers||[]);this.emitMediaState();}}catch{/* The deadline above also covers a live socket with stalled media RPCs. */}finally{this.reconciling=false;}
 }
 serverNow(){return performance.timeOrigin+performance.now()+this.offset;}
 async transport(direction:'send'|'recv'){
  const options=await this.rpc('transport',{direction});if(this.closed)throw Error('Call closed.');
  const t=direction==='send'?this.device!.createSendTransport({...options,iceServers:this.iceServers}):this.device!.createRecvTransport({...options,iceServers:this.iceServers});
  t.on('connect',({dtlsParameters},ok,bad)=>{this.rpc('connect',{transportId:t.id,dtlsParameters}).then(()=>ok(),bad);});
  if(direction==='send')t.on('produce',({kind,rtpParameters,appData},ok,bad)=>{this.rpc('produce',{transportId:t.id,kind,rtpParameters,source:appData.source}).then(({id})=>ok({id}),bad);});
  t.on('connectionstatechange',state=>{this.emitMediaState();if(state==='connected'){const timer=this.recovery.get(t.id);if(timer)clearTimeout(timer);this.recovery.delete(t.id);this.restarting.delete(t.id);}else if((state==='failed'||state==='disconnected')&&!this.recovery.has(t.id)){
   const timer=setTimeout(()=>{this.recovery.delete(t.id);if(!this.closed&&t.connectionState!=='connected')void this.recover(t);},state==='failed'?0:3500);this.recovery.set(t.id,timer);
  }});return t;
 }
 async recover(t:types.Transport){if(this.closed||this.restarting.has(t.id))return;this.restarting.add(t.id);
  const timeout=setTimeout(()=>{this.recovery.delete(t.id);if(!this.closed&&t.connectionState!=='connected'){this.onEvent('disconnected',{});this.dispose();}},6500);this.recovery.set(t.id,timeout);
  try{const iceParameters=await this.rpc('restart-ice',{transportId:t.id});if(!this.closed)await t.restartIce({iceParameters});}catch{if(!this.closed){this.onEvent('disconnected',{});this.dispose();}}
 }
 emitMediaState(){
  if(this.audioEngine==='livekit'){this.mediaReady=!!this.audio?.ready&&(!this.wantMicrophone||!this.canSpeak||this.producers.has('microphone'));this.onEvent('media-state',{ready:this.mediaReady,received:this.audio?.received||[]});return;}
  const received=[...this.tracks.values()].filter(t=>t.kind==='audio'&&t.consumer?.track.readyState==='live'&&!t.consumer.track.muted).map(t=>t.userId);
  const transportReady=this.send?.connectionState==='connected'||this.recv?.connectionState==='connected';
  const outgoingReady=this.wantMicrophone&&this.canSpeak?this.producers.has('microphone')&&this.send?.connectionState==='connected':!this.producers.has('microphone')||this.send?.connectionState==='connected';
  const incomingReady=[...this.expectedAudio].every(id=>{const t=this.tracks.get(id);return t?.consumer?.track.readyState==='live'&&!t.consumer.track.muted;});
  this.mediaReady=!!transportReady&&outgoingReady&&incomingReady;
  this.onEvent('media-state',{ready:this.mediaReady,received,send:this.send?.connectionState,recv:this.recv?.connectionState});
 }
 async event(type:string,data:any){
  if(type==='snapshot'){
   this.latestSnapshot=data;
   this.canSpeak=!!data.call.members.find((m:any)=>m.user_id===this.userId)?.can_speak;this.answered=!!data.call.answered_at;this.audioEngine=data.call.audio_engine==='livekit'?'livekit':'mediasoup';
   if(this.answered&&this.initialized){void (this.audioEngine==='livekit'?this.ensureAudio():this.ensureLegacyMedia()).then(()=>{if(this.wantMicrophone&&this.canSpeak&&!this.closed&&!this.producers.has('microphone'))return this.publish('microphone');}).catch(error=>this.onEvent('error',String(error)));}
   if(!this.canSpeak&&this.producers.has('microphone'))this.stop('microphone');
  }
  if(type==='speakers'&&this.audioEngine==='livekit')return;
  if(type==='snapshot'||type==='producers'){const list=type==='snapshot'?data.producers:data;this.expectedAudio=new Set((list||[]).filter((p:any)=>p.kind==='audio'&&p.userId!==this.userId).map((p:any)=>p.id));}
  if(type==='producer-closed')this.expectedAudio.delete(data.id);

  // Deliver state in WebSocket order. Waiting for media here allowed an older
  // snapshot to overwrite a newer movie source while a consumer was connecting.
  if(type==='snapshot'||type==='producers'){this.onEvent(type,data);if(this.recv)void this.consumeAll(type==='snapshot'?data.producers:data).catch(e=>this.onEvent('error',e.message));this.emitMediaState();return;}
  if(type==='producer-closed'){for(const [id,t] of this.tracks)if(id===data.id){t.consumer?.close();this.tracks.delete(id);}for(const [source,p] of this.producers)if(p.id===data.id){p.close();this.producers.delete(source);this.onEvent('local-closed',source);this.emitMediaState();}this.onEvent('tracks',[...this.tracks.values()]);}
  if(type==='consumer-closed'){for(const [id,t] of this.tracks)if(t.consumer&&t.consumer.id===data.id){t.consumer.close();this.tracks.delete(id);}this.onEvent('tracks',[...this.tracks.values()]);}
  this.emitMediaState();this.onEvent(type,data);
 }
 async consumeAll(list:any[]){
  if(this.audioEngine==='livekit'){list=list.filter(p=>p.source!=='microphone');if(list.length&&!this.recv)await this.ensureLegacyMedia();}
  if(!this.recv||!this.device||this.closed)return;
  for(const p of [...list].sort((a,b)=>Number(b.kind==='audio')-Number(a.kind==='audio'))){if(p.userId===this.userId)continue;if(this.tracks.has(p.id)||this.consuming.has(p.id))continue;this.consuming.add(p.id);
   try{const options=await this.rpc('consume',{transportId:this.recv.id,producerId:p.id,rtpCapabilities:this.device.rtpCapabilities});if(this.closed)return;const c=await this.recv.consume(options);const track:LiveTrack={...p,stream:new MediaStream([c.track]),consumer:c};this.tracks.set(p.id,track);c.track.addEventListener('unmute',()=>this.emitMediaState());c.track.addEventListener('mute',()=>this.emitMediaState());await this.rpc('resume-consumer',{consumerId:c.id});this.onEvent('tracks',[...this.tracks.values()]);this.emitMediaState();}catch(e){const stale=this.tracks.get(p.id);stale?.consumer?.close();if(stale?.consumer)void this.rpc('close-consumer',{consumerId:stale.consumer.id}).catch(()=>{});this.tracks.delete(p.id);if(!String(e).includes('Cannot consume'))this.onEvent('error',e instanceof Error?e.message:'Media receive failed.');}finally{this.consuming.delete(p.id);}
  }
 }
 async publish(source:'microphone'|'camera'|'screen'){
  if(source==='microphone'&&!this.answered)return;
  if(source==='microphone'&&this.audioEngine==='livekit'){await this.ensureAudio();await this.audio?.setMicrophone(true);this.emitMediaState();return;}
  if(this.audioEngine==='livekit'&&!this.send)await this.ensureLegacyMedia();
  if(!this.send||this.closed)throw Error('Connect to the call first.');if(this.producers.has(source))return;
  const stream=source==='screen'?await navigator.mediaDevices.getDisplayMedia({video:{frameRate:15},audio:{restrictOwnAudio:true} as MediaTrackConstraints,systemAudio:'include',selfBrowserSurface:'exclude'} as DisplayMediaStreamOptions):await navigator.mediaDevices.getUserMedia(source==='microphone'?{audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false}:{video:{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24}},audio:false});
  const track=source==='microphone'?stream.getAudioTracks()[0]:stream.getVideoTracks()[0];if(source==='screen')track.contentHint='detail';try{
   if(this.closed)throw Error('Call closed.');
   const p=await this.send.produce({track,appData:{source},...(source==='microphone'?{}:{encodings:[{rid:'low',scaleResolutionDownBy:4,maxBitrate:250000},{rid:'mid',scaleResolutionDownBy:2,maxBitrate:800000},{rid:'high',scaleResolutionDownBy:1,maxBitrate:source==='screen'?4000000:1500000}],codecOptions:{videoGoogleStartBitrate:500}})});this.producers.set(source,p);track.onended=()=>this.stop(source);p.on('transportclose',()=>this.stop(source));this.onEvent('local',{source,stream});this.emitMediaState();
   if(source==='screen'){try{const native=await nativeSystemAudio();if(native){this.screenAudioClose=native.close;stream.addTrack(native.track);}}catch(e){this.onEvent('error',String(e));}}
   if(source==='screen')for(const audio of stream.getAudioTracks()){
    const settings=audio.getSettings() as MediaTrackSettings&{restrictOwnAudio?:boolean};const surface=track.getSettings().displaySurface;
    if(!this.screenAudioClose&&surface!=='browser'&&settings.restrictOwnAudio!==true){audio.stop();this.onEvent('error','Screen audio unavailable without call echo. Share a browser tab with audio.');continue;}
    try{const producer=await this.send.produce({track:audio,appData:{source:'screen-audio'}});this.producers.set('screen-audio',producer);audio.onended=()=>this.stop('screen-audio');}catch(e){audio.stop();this.onEvent('error',String(e));}
   }
  }catch(e){stream.getTracks().forEach(t=>t.stop());throw e;}
 }
 async hasMultipleCameras(){return (await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput').length>1;}
 async switchCamera(){
  const producer=this.producers.get('camera');if(!producer?.track)return;
  const devices=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='videoinput');if(devices.length<2)return;
  const current=producer.track.getSettings().deviceId,index=devices.findIndex(d=>d.deviceId===current),next=devices[(index+1)%devices.length];
  const stream=await navigator.mediaDevices.getUserMedia({video:{deviceId:{exact:next.deviceId},width:{ideal:1280},height:{ideal:720}},audio:false}),track=stream.getVideoTracks()[0],previous=producer.track;
  try{await producer.replaceTrack({track});previous?.stop();track.onended=()=>this.stop('camera');this.onEvent('local',{source:'camera',stream});}catch(e){stream.getTracks().forEach(t=>t.stop());throw e;}
 }
 stop(source:string){if(source==='microphone'&&this.audioEngine==='livekit'){this.producers.delete(source);void this.audio?.setMicrophone(false).catch(e=>this.onEvent('error',String(e)));this.emitMediaState();return;}if(source==='screen'){this.stop('screen-audio');this.screenAudioClose?.();this.screenAudioClose=null;}const p=this.producers.get(source);if(!p)return;this.producers.delete(source);p.close();this.rpc('close-producer',{producerId:p.id}).catch(()=>{});this.onEvent('local-closed',source);this.emitMediaState();}
 focus(id:string){for(const t of this.tracks.values())if(t.consumer?.kind==='video')this.rpc('layers',{consumerId:t.consumer.id,main:t.id===id}).catch(()=>{});}
 closeCall(){this.dispose();}
 dispose(){this.screenAudioClose?.();this.screenAudioClose=null;this.closed=true;this.audio?.close();this.audio=null;if(this.readinessTimer)clearInterval(this.readinessTimer);this.readinessTimer=null;for(const timer of this.recovery.values())clearTimeout(timer);this.recovery.clear();for(const p of this.producers.values())p.close?.();this.producers.clear();for(const t of this.tracks.values())t.consumer?.close();this.tracks.clear();this.send?.close();this.recv?.close();this.ws?.close();for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Call closed.'));}this.pending.clear();}
}
