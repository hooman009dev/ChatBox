import {Room,RoomEvent,ConnectionState,Track,AudioPresets,type RemoteTrack,type RemoteParticipant,type RemoteTrackPublication} from 'livekit-client';
import type {AudioConnection,AudioPeerTrack,CallAudioEngine} from './call-audio-engine';

/** Microphone media only. Camera, screen audio and Cinema never enter this Room. */
export class LiveKitVoice implements CallAudioEngine {
 private room:Room;
 private closed=false;
 private tracks=new Map<string,AudioPeerTrack>();
 private microphone:MediaStream|null=null;
 private capture:Promise<MediaStream|null>|null=null;
 private desiredMicrophone=false;
 private started=performance.now();
 private connectedAt=0;
 constructor(private event:(type:string,data:any)=>void){
  this.room=new Room({audioCaptureDefaults:{echoCancellation:true,noiseSuppression:true,autoGainControl:true},publishDefaults:{audioPreset:AudioPresets.speech,dtx:false,red:true}});
  this.room.on(RoomEvent.ConnectionStateChanged,state=>{this.event('phase',state===ConnectionState.Reconnecting?'reconnecting':'connecting');this.state();});
  this.room.on(RoomEvent.Connected,()=>{this.connectedAt=performance.now();this.event('diagnostic',{stage:'audio-connected',elapsedMs:this.connectedAt-this.started});this.state();});
  this.room.on(RoomEvent.TrackSubscribed,(track:RemoteTrack,publication:RemoteTrackPublication,participant:RemoteParticipant)=>{
   if(track.kind!==Track.Kind.Audio||publication.source!==Track.Source.Microphone){void publication.setSubscribed(false);return;}
   const userId=participant.identity.slice(0,participant.identity.lastIndexOf('.'));
   this.tracks.set(track.sid!,{id:'livekit:'+track.sid,userId,source:'microphone',kind:'audio',stream:new MediaStream([track.mediaStreamTrack])});
   this.event('tracks',[...this.tracks.values()]);this.event('diagnostic',{stage:'remote-audio-track',elapsedMs:performance.now()-this.started});this.state();
  });
  this.room.on(RoomEvent.TrackUnsubscribed,track=>{this.tracks.delete(track.sid!);this.event('tracks',[...this.tracks.values()]);this.state();});
  this.room.on(RoomEvent.TrackMuted,()=>this.state());this.room.on(RoomEvent.TrackUnmuted,()=>this.state());
  this.room.on(RoomEvent.ActiveSpeakersChanged,peers=>{this.event('speakers',peers.map(p=>({userId:p.identity.slice(0,p.identity.lastIndexOf('.')),volume:p.audioLevel>0?20*Math.log10(p.audioLevel):-100})));});
  this.room.on(RoomEvent.Disconnected,reason=>{if(!this.closed){this.event('error','Audio connection ended: '+reason);this.state();}});
 }
 get ready(){return !this.closed&&this.room.state===ConnectionState.Connected;}
 get received(){return [...this.tracks.values()].filter(t=>t.stream.getAudioTracks().some(track=>track.readyState==='live'&&!track.muted)).map(t=>t.userId);}
 private state(){this.event('state',{ready:this.ready,received:this.received});}
 async diagnostics(){
  const rows:Record<string,unknown>[]=[];
  const publications=[...this.room.localParticipant.audioTrackPublications.values(),...[...this.room.remoteParticipants.values()].flatMap(p=>[...p.audioTrackPublications.values()])];
  for(const publication of publications){const report=await publication.track?.getRTCStatsReport();report?.forEach(row=>{if(['inbound-rtp','outbound-rtp','transport','candidate-pair','local-candidate','remote-candidate','codec'].includes(row.type))rows.push({...row});});}
  return {ready:this.ready,received:this.received,elapsedMs:performance.now()-this.started,connectedMs:this.connectedAt?this.connectedAt-this.started:null,stats:rows};
 }
 async connect(connection:AudioConnection){
  if(this.closed)throw Error('Call closed.');
  await this.room.connect(connection.url,connection.token,{autoSubscribe:true,maxRetries:2,peerConnectionTimeout:8000,websocketTimeout:6000});
  if(this.closed){await this.room.disconnect(true);throw Error('Call closed.');}
  this.state();
 }
 async setMicrophone(enabled:boolean):Promise<MediaStream|null>{
  this.desiredMicrophone=enabled;
  if(!enabled){if(this.microphone){await this.room.localParticipant.setMicrophoneEnabled(false);this.microphone=null;this.event('local-closed','microphone');}return null;}
  if(this.closed)throw Error('Call closed.');if(this.microphone)return this.microphone;if(this.capture)return this.capture;
  this.capture=(async()=>{
   const publication=await this.room.localParticipant.setMicrophoneEnabled(true,{echoCancellation:true,noiseSuppression:true,autoGainControl:true});
   if(this.closed||!this.desiredMicrophone){await this.room.localParticipant.setMicrophoneEnabled(false);return null;}
   const track=publication?.audioTrack?.mediaStreamTrack;if(!track)throw Error('Microphone is unavailable.');
   this.microphone=new MediaStream([track]);this.event('local',{source:'microphone',stream:this.microphone});
   this.event('diagnostic',{stage:'microphone-ready',elapsedMs:performance.now()-this.started,settings:track.getSettings()});this.state();return this.microphone;
  })().finally(()=>{this.capture=null;});return this.capture;
 }
 close(){if(this.closed)return;this.closed=true;this.desiredMicrophone=false;this.microphone?.getTracks().forEach(track=>track.stop());this.microphone=null;this.tracks.clear();this.room.removeAllListeners();void this.room.disconnect(true);}
}
