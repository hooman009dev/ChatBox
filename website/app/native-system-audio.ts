import {nativeConfig} from '../packages/chatbox-client/runtime';
export async function nativeSystemAudio():Promise<{track:MediaStreamTrack;close:()=>void}|null>{
 if(nativeConfig()?.platform!=='windows')return null;
 const context=new AudioContext({sampleRate:48000});let worklet:AudioWorkletNode|null=null,destination:MediaStreamAudioDestinationNode|null=null,unsubscribe:(()=>void)|undefined,closed=false;
 const close=()=>{if(closed)return;closed=true;unsubscribe?.();worklet?.disconnect();destination?.stream.getTracks().forEach(t=>t.stop());void context.close().catch(()=>{});void window.chatboxNative?.request('systemAudio',{action:'stop'}).catch(()=>{});};
 try{
  await context.audioWorklet.addModule('/cinema/system-audio-worklet.js');worklet=new AudioWorkletNode(context,'chatbox-screen-audio',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2]});destination=context.createMediaStreamDestination();worklet.connect(destination);
  unsubscribe=window.chatboxNative!.onEvent(event=>{if(event.type==='system-audio-ended')close();if(event.type!=='system-audio-data'||closed)return;const pcm=(event.data as {pcm?:unknown})?.pcm;if(typeof pcm!=='string'||pcm.length>32768)return;try{const raw=atob(pcm);if(raw.length%4)return;const buffer=new ArrayBuffer(raw.length),bytes=new Uint8Array(buffer);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);const samples=new Int16Array(buffer),floats=new Float32Array(samples.length);for(let i=0;i<samples.length;i++)floats[i]=samples[i]/32768;worklet?.port.postMessage(floats,[floats.buffer]);}catch{/* Ignore malformed or late native frames. */}});
  const state=await window.chatboxNative!.request('systemAudio',{action:'start'}) as {enabled:boolean};if(!state.enabled||closed){close();return null;}await context.resume();return{track:destination.stream.getAudioTracks()[0],close};
 }catch(e){close();throw e;}
}
