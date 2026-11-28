"use client";
import {LiquidCacheMeter} from "./LiquidCacheMeter";
import {useEffect,useState} from 'react';
import {clearPhotoCache,mediaCacheBytes} from './media-cache';
import {NativeStoragePolicy} from './NativeStoragePolicy';
import {IconLabel} from './UiIcon';
export function MediaRuntime({userId,onClear}:{userId?:string;onClear?:()=>void}){
 useEffect(()=>{const stop=(event:DragEvent)=>{if(event.target instanceof Element&&event.target.closest('img,video,svg,.avatar,.sticker'))event.preventDefault();};const menu=(event:MouseEvent)=>{if(event.target instanceof Element&&event.target.closest('input,textarea,[contenteditable=true]'))return;if(event.target instanceof Element&&event.target.closest('img,svg image')&&!event.target.closest('.msgBubble,.mediaViewer'))event.preventDefault();};document.addEventListener('contextmenu',menu,true);document.addEventListener('dragstart',stop,true);return()=>{document.removeEventListener('dragstart',stop,true);document.removeEventListener('contextmenu',menu,true);};},[]);
 useEffect(()=>{if(!('serviceWorker' in navigator))return;if(!userId){void navigator.serviceWorker.register('/chatbox-notifications-sw.js').catch(()=>{});return;}let alive=true,warmed=false;
 const warm=async()=>{
  const shell=document.querySelector('.tgShell'),personal=shell?getComputedStyle(shell).getPropertyValue('--custom-wallpaper'):'';
  const urls=[...new Set([...Array.from(document.images,n=>n.currentSrc||n.src),...Array.from(document.querySelectorAll<SVGImageElement>('svg image'),n=>n.href.baseVal),...['everyday','cosmos','music','gaming'].map(name=>'/wallpapers/'+name+'.webp'),...[...personal.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(match=>match[1])].filter(url=>{try{const u=new URL(url,location.origin);return u.origin===location.origin&&(/^\/(avatars|uploads|onboarding|stickers|icons|wallpapers)\//.test(u.pathname)||/^\/api\/(users\/[^/]+\/avatar|chats\/channel\/[^/]+\/avatar|chats\/[^/]+\/messages\/[^/]+\/(file|preview))$/.test(u.pathname)||u.pathname==='/api/me/wallpaper'&&u.searchParams.get('image')==='1');}catch{return false;}}))];
  let index=0;await Promise.all([0,1].map(async()=>{while(alive&&index<urls.length){const url=urls[index++];try{const response=await fetch(url,{cache:'force-cache',credentials:'same-origin'});await response.arrayBuffer();}catch{}}}));
 };

 const requestedIdentity=(event:MessageEvent)=>{if(event.data?.type==='chatbox:media-identify')event.ports?.[0]?.postMessage({userId:alive?userId:null});};navigator.serviceWorker.addEventListener('message',requestedIdentity);
 const identify=()=>{const controller=navigator.serviceWorker.controller;if(!controller)return;if(warmed){controller.postMessage({type:'chatbox:media-user',userId});return;}const channel=new MessageChannel();channel.port1.onmessage=()=>{channel.port1.close();if(alive&&!warmed){warmed=true;void warm();}};controller.postMessage({type:'chatbox:media-user',userId},[channel.port2]);};
 navigator.serviceWorker.register('/chatbox-notifications-sw.js').then(()=>{if(alive)identify();}).catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',identify);const timer=setInterval(identify,30000);return()=>{alive=false;clearInterval(timer);navigator.serviceWorker.controller?.postMessage({type:'chatbox:media-user',userId:null});navigator.serviceWorker.removeEventListener('controllerchange',identify);navigator.serviceWorker.removeEventListener('message',requestedIdentity);};},[userId]);return <NativeStoragePolicy userId={userId} onClear={onClear}/>;
}
export function MediaCacheControl({userId,fa,onClear}:{userId:string;fa:boolean;onClear:()=>void}){
 const [bytes,setBytes]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let alive=true;const refresh=()=>void mediaCacheBytes(userId).then(n=>{if(alive)setBytes(n);});refresh();const timer=setInterval(refresh,20000);window.addEventListener('chatbox:storage-cleared',refresh);return()=>{alive=false;clearInterval(timer);window.removeEventListener('chatbox:storage-cleared',refresh);};},[userId]);
 async function clear(){setBusy(true);setError('');try{await clearPhotoCache(userId);onClear();setBytes(await mediaCacheBytes(userId));}catch{setError(fa?'پاک‌سازی انجام نشد؛ دوباره تلاش کن.':'Unable to clear cache. Please retry.');}finally{setBusy(false);}}
 return <div className="mediaCacheControl"><LiquidCacheMeter bytes={bytes} fa={fa}/><div><strong>{fa?'داده‌های پنهان':'Media cache'}</strong><small>{fa?'عکس‌ها، آواتارها، ویدیوها و استیکرها':'Photos, avatars, videos and stickers'} · {(bytes/(bytes<1048576?1024:1048576)).toLocaleString(fa?'fa-IR':'en-US',{maximumFractionDigits:1})} {bytes<1048576?(fa?'کیلوبایت':'KB'):(fa?'مگابایت':'MB')}</small>{error&&<small role="alert">{error}</small>}</div><button className="secondaryBtn" type="button" disabled={busy} onClick={()=>void clear()}><IconLabel icon="refresh">{busy?(fa?'در حال پاک‌سازی…':'Clearing…'):(fa?'پاک‌سازی':'Reset')}</IconLabel></button></div>;
}
