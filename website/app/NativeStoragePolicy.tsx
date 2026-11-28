'use client';
import {useEffect,useRef} from 'react';
import {nativeConfig} from '../packages/chatbox-client/runtime';
import {clearPhotoCache,mediaCacheBytes} from './media-cache';
export function NativeStoragePolicy({userId,onClear}:{userId?:string;onClear?:()=>void}){
 const callback=useRef(onClear);callback.current=onClear;
 useEffect(()=>{
  if(!userId||!nativeConfig()||!window.chatboxNative)return;
  let alive=true,running=false;
  const check=async()=>{if(running||!alive)return;running=true;try{
   const settings=await window.chatboxNative!.request('applicationSettings') as {downloadBytes?:number;transfer?:unknown;autoReset?:{enabled:boolean;limitGB:number;scope:string}};
   const policy=settings.autoReset;if(!alive||!policy?.enabled||settings.transfer||!['cache','downloads','both'].includes(policy.scope))return;
   const cached=policy.scope==='downloads'?0:await mediaCacheBytes(userId),downloads=policy.scope==='cache'?0:settings.downloadBytes||0;
   if(!alive||cached+downloads<Math.max(1,policy.limitGB)*1073741824)return;
   if(policy.scope!=='cache')await window.chatboxNative!.request('applicationSettings',{action:'clearDownloads'});
   if(policy.scope!=='downloads'){await clearPhotoCache(userId);if(alive)callback.current?.();}
   window.dispatchEvent(new Event('chatbox:storage-cleared'));
  }catch{/* Transient filesystem errors preserve files and retry later. */}finally{running=false;}};
  const listener=()=>void check();const stop=window.chatboxNative!.onEvent(event=>{if(event.type==='storage-exported')listener();});void check();const timer=setInterval(listener,15000);window.addEventListener('chatbox:storage-policy',listener);window.addEventListener('focus',listener);
  return()=>{alive=false;stop();clearInterval(timer);window.removeEventListener('chatbox:storage-policy',listener);window.removeEventListener('focus',listener);};
 },[userId]);return null;
}
