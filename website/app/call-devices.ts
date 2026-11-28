"use client";
import {useCallback,useEffect,useState} from 'react';
export const callMicrophoneConstraints:MediaTrackConstraints={echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:{ideal:1}};
export function useCallDevices(){
 const [camera,setCamera]=useState<boolean|null>(null),[cameras,setCameras]=useState<MediaDeviceInfo[]>([]),[outputs,setOutputs]=useState<MediaDeviceInfo[]>([]),[canChooseOutput,setCanChooseOutput]=useState(false);
 const refresh=useCallback(async()=>{
  const media=navigator.mediaDevices;if(!media?.getUserMedia){setCamera(false);return;}
  try{const devices=await media.enumerateDevices();const video=devices.filter(d=>d.kind==='videoinput');setCameras(video);setOutputs(devices.filter(d=>d.kind==='audiooutput'));setCamera(devices.length?video.length>0:null);
   setCanChooseOutput('setSinkId' in HTMLMediaElement.prototype&&(devices.filter(d=>d.kind==='audiooutput').length>1||'selectAudioOutput' in media));
   try{const permission=await navigator.permissions.query({name:'camera' as PermissionName});if(permission.state==='denied')setCamera(false);}catch{}
  }catch{setCamera(null);}
 },[]);
 useEffect(()=>{void refresh();const media=navigator.mediaDevices;media?.addEventListener('devicechange',refresh);const visible=()=>{if(!document.hidden)void refresh();};document.addEventListener('visibilitychange',visible);return()=>{media?.removeEventListener('devicechange',refresh);document.removeEventListener('visibilitychange',visible);};},[refresh]);
 return {camera,cameras,outputs,canChooseOutput,refresh};
}
