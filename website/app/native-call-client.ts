import {LiveCallClient,type LiveTrack} from './live-call-client';
import {nativeConfig} from '../packages/chatbox-client/runtime';
import type {types} from 'mediasoup-client';

export const usesNativeCalls=()=>nativeConfig()?.platform==='android'&&nativeConfig()?.capabilities.nativeCalls===true;
export async function nativeCallState(){return usesNativeCalls()?await command('state') as any:null;}
function command(name:string,data:Record<string,unknown>={}){if(!window.chatboxNative)throw Error('Native media unavailable.');return window.chatboxNative.request('call',{command:name,data});}

/** The service receives audio and publishes all local media. This adapter owns
 * only display video, which may disappear without ending the native call. */
class AndroidCallClient extends LiveCallClient {
 private readySignal=false;
 private unsubscribe:(()=>void)|null=null;
 private nativeState:any=null;
 private identifiers:{callId:string;instance:string};
 private displayGeneration=0;
 private advertised:any[]=[];
 private rebuildingDisplay:Promise<void>|null=null;
 constructor(onEvent:LiveCallClient['onEvent'],identifiers:{callId:string;instance:string}){super(onEvent);this.identifiers=identifiers;}
 override get signalingReady(){return !this.closed&&this.readySignal;}
 override rpc(method:string,data:Record<string,unknown>={}):Promise<any>{if(this.closed||!this.readySignal)return Promise.reject(Error('Connection is unavailable.'));return command('rpc',{method,data}).then(result=>{const state=result as any;if(!this.closed&&method.startsWith('cinema-')&&state?.generation&&Number.isFinite(state.revision))this.onEvent('cinema',state);return result;});}
 override async connect(ticket:string){
  this.unsubscribe=window.chatboxNative!.onEvent(event=>{if(this.closed||event.type!=='native-call')return;const message=event.data as any;
   if(message.type==='signal')void this.event(message.data.type,message.data.data);
   else if(message.type==='snapshot')void this.event('snapshot',message.data);
   else if(message.type==='media-state'){this.nativeState=message.data;this.emitMediaState();}
   else if(message.type==='livekit-speakers')this.onEvent('speakers',message.data.speakers||[]);
   else if(message.type==='local'){const source=message.data.source;this.producers.set(source,{id:message.data.producerId} as types.Producer);if(source==='microphone')this.onEvent('local',{source,stream:new MediaStream()});}
   else if(message.type==='local-closed'){this.producers.delete(message.data.source);this.onEvent('local-closed',message.data.source);}
   else if(message.type==='disconnected'){this.readySignal=false;this.onEvent('disconnected',message.data);}
   else if(message.type==='error')this.onEvent('error',message.data.message);
  });
  const state=await command('connect',{...this.identifiers,ticket}) as any;
  this.readySignal=true;this.callId=state.call.id;this.userId=state.userId;this.audioEngine=state.call.audio_engine==='livekit'?'livekit':'mediasoup';this.canSpeak=!!state.call.members.find((m:any)=>m.user_id===this.userId)?.can_speak;
  const {Device}=await import('mediasoup-client');this.device=new Device();await this.device.load({routerRtpCapabilities:await this.rpc('capabilities')});
  this.iceServers=(await fetch('/api/rtc/config',{cache:'no-store'}).then(r=>r.json())).iceServers||[];
  this.recv=await this.transport('recv');this.onEvent('snapshot',state);await this.consumeAll(state.producers||[]);
  const resumed=await command('state') as any;for(const source of resumed.sources||[]){if(source==='microphone'){this.producers.set(source,{id:'native-microphone'} as types.Producer);this.onEvent('local',{source,stream:new MediaStream()});}}
  const calibrate=async()=>{const start=performance.timeOrigin+performance.now(),result=await this.rpc('clock'),end=performance.timeOrigin+performance.now();return {rtt:end-start,offset:result.serverTime-(start+end)/2};};
  void Promise.allSettled([0,1,2].map(calibrate)).then(results=>{const best=results.flatMap(result=>result.status==='fulfilled'?[result.value]:[]).sort((a,b)=>a.rtt-b.rtt)[0];if(best){this.offset=best.offset;this.lead=Math.min(1000,Math.max(500,Math.ceil(best.rtt*2+300)));}});
  this.readinessTimer=setInterval(()=>{void calibrate().then(sample=>{this.offset=sample.offset;}).catch(()=>{});},4000);
  return state;
 }
 override async hasMultipleCameras(){return Number(await command('camera-count'))>1;}
 override async switchCamera(){await command('switch-camera');}
 override async transport(direction:'send'|'recv'){
  if(direction!=='recv'||!this.device)throw Error('The service owns outgoing media.');
  const options=await this.rpc('transport',{direction:'recv',role:'display'});
  const transport=this.device.createRecvTransport({...options,iceServers:this.iceServers});
  transport.on('connect',({dtlsParameters},ok,bad)=>{this.rpc('connect',{transportId:transport.id,dtlsParameters}).then(()=>ok(),bad);});
  transport.on('connectionstatechange',state=>{if(state==='failed'||state==='disconnected'||state==='closed')void this.recover(transport);});return transport;
 }
 override async consumeAll(list:any[]){
  this.advertised=list;if(this.closed)return;
  if(this.recv&&['failed','disconnected','closed'].includes(this.recv.connectionState)&&list.some(source=>source.kind==='video')){await this.resetDisplay();return;}
  if(!this.recv)return;const generation=this.displayGeneration;
  // Audio stays in the service, but its producer metadata still drives mute
  // badges and speaking halos in the shared participant view.
  const live=new Set(list.map(source=>source.id));
  for(const [id,track] of this.tracks)if(!live.has(id)&&!id.startsWith('livekit:')){track.consumer?.close();this.tracks.delete(id);}
  for(const source of list)if(source.kind==='audio'&&source.userId!==this.userId&&!this.tracks.has(source.id))this.tracks.set(source.id,{...source,stream:new MediaStream()});
  this.onEvent('tracks',[...this.tracks.values()].filter(track=>track.userId!==this.userId));
  for(const source of list){
   if(source.kind!=='video'||this.tracks.has(source.id)||this.consuming.has(source.id))continue;
   this.consuming.add(source.id);
   try{
    const options=await this.rpc('consume',{transportId:this.recv.id,producerId:source.id,rtpCapabilities:this.device!.rtpCapabilities});
    if(this.closed||generation!==this.displayGeneration)return;
    const consumer=await this.recv.consume({...options,appData:source}),stream=new MediaStream([consumer.track]);
    this.tracks.set(source.id,{...source,stream,consumer} as LiveTrack);await this.rpc('resume-consumer',{consumerId:consumer.id});
    if(source.userId===this.userId)this.onEvent('local',{source:source.source,stream});
    this.onEvent('tracks',[...this.tracks.values()].filter(track=>track.userId!==this.userId));
   }catch(error){if(!this.closed&&generation===this.displayGeneration&&this.advertised.some(item=>item.id===source.id)&&!String(error).includes('Cannot consume'))this.onEvent('error',error instanceof Error?error.message:String(error));}finally{this.consuming.delete(source.id);}
  }
 }
 // Display reception is disposable. A retired/idle WebView video transport
 // must never disconnect native signaling, microphone audio or Cinema.
 override async recover(transport:types.Transport){
  if(this.closed||transport!==this.recv||this.restarting.has(transport.id))return;
  this.restarting.add(transport.id);
  try{const iceParameters=await this.rpc('restart-ice',{transportId:transport.id});if(!this.closed&&transport===this.recv)await transport.restartIce({iceParameters});}
  catch{if(!this.closed&&transport===this.recv)await this.resetDisplay().catch(error=>this.onEvent('error',error.message));}
  finally{this.restarting.delete(transport.id);}
  if(!this.closed&&transport===this.recv&&!this.recovery.has(transport.id))this.recovery.set(transport.id,setTimeout(()=>{this.recovery.delete(transport.id);if(!this.closed&&transport===this.recv&&transport.connectionState!=='connected'&&this.advertised.some(source=>source.kind==='video'))void this.resetDisplay().catch(error=>this.onEvent('error',error.message));},5000));
 }
 private resetDisplay(){
  if(this.rebuildingDisplay)return this.rebuildingDisplay;
  this.rebuildingDisplay=(async()=>{
   this.displayGeneration++;const previous=this.recv;this.recv=null;
   for(const [id,track] of this.tracks)if(track.kind==='video'){track.consumer?.close();this.tracks.delete(id);}
   previous?.close();if(this.closed||!this.readySignal)return;
   const transport=await this.transport('recv');if(this.closed){transport.close();return;}this.recv=transport;
   await this.consumeAll(this.advertised);
  })().finally(()=>{this.rebuildingDisplay=null;});return this.rebuildingDisplay;
 }
 override emitMediaState(){if(!this.nativeState)return;if(this.audioEngine==='livekit'){for(const id of this.tracks.keys())if(id.startsWith('livekit:'))this.tracks.delete(id);for(const peer of this.nativeState.peers||[])this.tracks.set(peer.id,{...peer,stream:new MediaStream()});this.onEvent('tracks',[...this.tracks.values()].filter(t=>t.userId!==this.userId));}this.mediaReady=!!this.nativeState.ready;this.onEvent('media-state',this.nativeState);}
 override async event(type:string,data:any){
  if(type==='snapshot'){this.audioEngine=data.call.audio_engine==='livekit'?'livekit':'mediasoup';this.canSpeak=!!data.call.members.find((m:any)=>m.user_id===this.userId)?.can_speak;this.onEvent(type,data);await this.consumeAll(data.producers||[]);return;}
  if(type==='speakers'&&this.audioEngine==='livekit')return;
  if(type==='producers'){await this.consumeAll(data);return;}
  if(type==='consumer-closed'||type==='producer-closed'){
   for(const [id,track] of this.tracks)if(id===data.id||track.consumer?.id===data.id){track.consumer?.close();this.tracks.delete(id);if(track.userId===this.userId)this.onEvent('local-closed',track.source);}
   this.onEvent('tracks',[...this.tracks.values()].filter(track=>track.userId!==this.userId));
  }
  this.onEvent(type,data);
 }
 override async publish(source:'microphone'|'camera'|'screen'){await command('publish',{source});}
 override stop(source:string){void command('stop',{source}).catch(error=>{if(!this.closed)this.onEvent('error',error.message);});}
 setVolume(userId:string,volume:number){void command('volume',{userId,volume}).catch(()=>{});}
 override closeCall(){void command('end').catch(()=>{});this.dispose();}
 override dispose(){
  if(this.closed)return;this.closed=true;this.readySignal=false;this.displayGeneration++;this.unsubscribe?.();this.unsubscribe=null;
  if(this.readinessTimer)clearInterval(this.readinessTimer);this.readinessTimer=null;
  for(const timer of this.recovery.values())clearTimeout(timer);this.recovery.clear();this.restarting.clear();
  const transportId=this.recv?.id;for(const track of this.tracks.values())track.consumer?.close();this.tracks.clear();this.recv?.close();this.recv=null;this.producers.clear();
  if(transportId)void command('detach',{transportId}).catch(()=>{});
 }
}
export function createLiveCallClient(onEvent:LiveCallClient['onEvent'],identifiers:{callId:string;instance:string}){return usesNativeCalls()?new AndroidCallClient(onEvent,identifiers):new LiveCallClient(onEvent,identifiers);}
export function setNativeParticipantVolume(client:LiveCallClient|null,userId:string,volume:number){if(client instanceof AndroidCallClient)client.setVolume(userId,volume);}
