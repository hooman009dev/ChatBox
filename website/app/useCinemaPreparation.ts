'use client';
import {useEffect,useRef,useState} from 'react';
export type MoviePreparation={state:'none'|'receiving'|'processing'|'ready'|'error';key?:string;progress?:number|null;received?:number;total?:number|null;errorCode?:string;omittedSubtitles?:number};
const none:MoviePreparation={state:'none'};
export function useCinemaPreparation({callId,generation,url,enabled,failed}:{callId:string;generation:string;url:string;enabled:boolean;failed:boolean}){
 const identity=callId+'\0'+generation+'\0'+url,latest=useRef(identity);latest.current=identity;
 const [stored,setStored]=useState<{identity:string;value:MoviePreparation}>({identity:'',value:none}),[requesting,setRequesting]=useState(false),[requestVersion,setRequestVersion]=useState(0),post=useRef<AbortController|null>(null);
 const value=stored.identity===identity?stored.value:none;
 const endpoint='/api/calls/live/prepare?callId='+encodeURIComponent(callId)+'&sourceGeneration='+encodeURIComponent(generation);
 useEffect(()=>{post.current?.abort();setRequesting(false);},[identity]);
 useEffect(()=>{if(!enabled||!callId)return;let active=true,timer:ReturnType<typeof setTimeout>|undefined;const controller=new AbortController();
  const poll=async()=>{try{const response=await fetch(endpoint,{cache:'no-store',signal:controller.signal});if(!response.ok){if(active)timer=setTimeout(poll,5000);return;}const data=await response.json();if(!active||latest.current!==identity||data.sourceGeneration!==generation||!['none','receiving','processing','ready','error'].includes(data.state))return;setStored({identity,value:data});if(['receiving','processing'].includes(data.state)||failed&&data.state!=='ready')timer=setTimeout(poll,3000);}catch{if(active)timer=setTimeout(poll,5000);}};void poll();
  return()=>{active=false;controller.abort();clearTimeout(timer);};
 },[enabled,callId,generation,url,failed,requestVersion]);
 async function request(){if(!enabled||requesting)return;post.current?.abort();const controller=new AbortController();post.current=controller;setRequesting(true);try{const response=await fetch('/api/calls/live/prepare',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({callId,sourceGeneration:generation}),signal:controller.signal}),data=await response.json();if(latest.current!==identity)return;if(!response.ok){setStored({identity,value:{state:'error',errorCode:typeof data.errorCode==='string'?data.errorCode:'preparation_unavailable'}});return;}if(data.sourceGeneration===generation)setStored({identity,value:data});setRequestVersion(old=>old+1);}catch{if(!controller.signal.aborted&&latest.current===identity)setStored({identity,value:{state:'error',errorCode:'source_unavailable'}});}finally{if(latest.current===identity)setRequesting(false);}}
 useEffect(()=>()=>post.current?.abort(),[]);
 const mediaUrl=value.state==='ready'&&typeof value.key==='string'&&/^[a-f0-9]{64}$/.test(value.key)?'/api/calls/live/media?callId='+encodeURIComponent(callId)+'&sourceGeneration='+encodeURIComponent(generation)+'&prepared='+value.key:null;
 return{value,request,requesting,mediaUrl};
}
export function preparationMessage(code:string|undefined,fa:boolean){
 const messages:Record<string,[string,string]>={source_too_large:['این فایل از سقف آماده‌سازی سرور بزرگ‌تره. فایل محلی یا منبع دیگه‌ای رو امتحان کن.','This source exceeds the server preparation limit. Try a local file or another source.'],output_too_large:['نسخهٔ آماده‌شده از فضای مجاز بزرگ‌تر شد. منبع سبک‌تری رو امتحان کن.','The prepared movie exceeded the storage limit. Try a smaller source.'],server_busy:['سرور مشغول آماده‌کردن فیلم‌های دیگه‌ست؛ کمی بعد دوباره بزن.','The server is preparing other movies. Please retry shortly.'],storage_full:['فعلاً فضای کافی برای آماده‌سازی روی سرور نیست.','There is not enough server space to prepare this movie.'],tools_unavailable:['ابزار آماده‌سازی روی سرور در دسترس نیست.','Server media preparation tools are unavailable.'],unsupported_container:['این نوع منبع برای آماده‌سازی پشتیبانی نمی‌شه. یک لینک مستقیم فیلم یا فایل محلی رو امتحان کن.','This container cannot be prepared. Try a direct movie file or a local file.'],source_changed:['منبع فیلم عوض شد؛ آماده‌سازی قبلی رو کنار گذاشتم.','The movie source changed; previous preparation was canceled.'],interrupted:['آماده‌سازی قطع شد؛ می‌تونی دوباره امتحان کنی.','Preparation was interrupted. You can retry.']};
 return(messages[code||'']||['فیلم آماده نشد؛ لینک و اتصال منبع رو بررسی کن و دوباره بزن.','The movie could not be prepared. Check its source and retry.'])[fa?0:1];
}
