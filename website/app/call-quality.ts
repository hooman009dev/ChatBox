export type CallQuality='low'|'medium'|'high';
export const CALL_QUALITY={low:{audio:24000,video:400000,screen:600000,width:640,height:360,fps:15},medium:{audio:40000,video:1200000,screen:1800000,width:1280,height:720,fps:24},high:{audio:96000,video:6000000,screen:8000000,width:1920,height:1080,fps:30}};
const queues=new WeakMap<RTCPeerConnection,Promise<boolean>>();
const requests=new WeakMap<RTCPeerConnection,number>();
export function applyCallQuality(pc:RTCPeerConnection,quality:CallQuality,screen=false){
 const ticket=(requests.get(pc)??0)+1;requests.set(pc,ticket);
 const ready=()=>requests.get(pc)===ticket&&pc.connectionState==='connected'&&pc.signalingState==='stable';
 const run=async()=>{if(!ready())return false;const profile=CALL_QUALITY[quality];let applied=0;for(const sender of pc.getSenders()){
  if(!ready())return false;const track=sender.track;if(!track)continue;const parameters=sender.getParameters();if(!parameters.encodings?.length)return false;
  for(const encoding of parameters.encodings){encoding.maxBitrate=track.kind==='audio'?profile.audio:screen?profile.screen:profile.video;if(track.kind==='video'){encoding.maxFramerate=profile.fps;encoding.scaleResolutionDownBy=1;}}
  if(track.kind==='video')parameters.degradationPreference=screen?'maintain-resolution':'balanced';
  await sender.setParameters(parameters);
  if(!ready()||sender.track!==track)return false;
  if(track.kind==='video'&&track.readyState==='live'){
   const deviceId=track.getSettings?.().deviceId;
   const stable={...track.getConstraints?.(),...(!screen&&deviceId?{deviceId:{exact:deviceId}}:{})};
   await track.applyConstraints({...stable,width:{ideal:profile.width,max:profile.width},height:{ideal:profile.height,max:profile.height},frameRate:{max:profile.fps}}).catch(()=>track.applyConstraints({...stable,frameRate:{max:profile.fps}}).catch(()=>{}));
  }
  if(!ready()||sender.track!==track)return false;applied++;
 }return applied>0;};
 const pending=(queues.get(pc)??Promise.resolve(false)).catch(()=>false).then(run);queues.set(pc,pending);return pending;
}
