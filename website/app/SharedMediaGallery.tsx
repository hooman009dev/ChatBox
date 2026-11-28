"use client";
import {useEffect,useRef,useState} from 'react';
import type {MessageView} from '../lib/types';
import {formatFileSize} from './MediaAlbum';
import {UiIcon} from './UiIcon';
import {MusicMessage} from "./MusicMessage";
import {VoicePlayer} from './VoicePlayer';
type Category='image'|'video'|'file'|'voice'|'links'|'music';
type Result={counts:Record<Category,number>;messages:MessageView[];nextCursor:string|null};
const kinds:Category[]=['image','video','file','voice','links','music'];
const name=(kind:Category,fa:boolean)=>(fa?{image:'عکس‌ها',video:'ویدیوها',file:'فایل‌ها',voice:'ویس‌ها',links:'لینک‌ها',music:'آهنگ‌ها'}:{image:'Photos',video:'Videos',file:'Files',voice:'Voices',links:'Links',music:'Music'})[kind];
async function load(chatId:string,kind:Category|"all",before?:string,signal?:AbortSignal,q?:string):Promise<Result>{const response=await fetch(`/api/chats/${encodeURIComponent(chatId)}/shared-media?kind=${kind}${q===undefined?'':'&q='+encodeURIComponent(q)}${before?'&before='+encodeURIComponent(before):''}`,{credentials:'include',cache:'no-store',signal});if(!response.ok)throw Error('Media unavailable');return response.json();}
export function SharedMediaSummary({chatId,fa,onSelect}:{chatId:string;fa:boolean;onSelect:(kind:Category)=>void}){
 const [counts,setCounts]=useState<Result['counts']|null>(null);useEffect(()=>{let alive=true;void load(chatId,'image').then(data=>{if(alive)setCounts(data.counts);}).catch(()=>{});return()=>{alive=false;};},[chatId]);
 return <div className="sharedMediaSummary">{kinds.map(kind=><button type="button" key={kind} onClick={()=>onSelect(kind)}><span>{name(kind,fa)}</span><b>{counts?(counts[kind]??0).toLocaleString(fa?'fa-IR':'en-US'):'—'}</b></button>)}</div>;
}
export function SharedMediaGallery({chatId,initial,search=false,userId,fa,motion=true,quality="medium",onClose,onOpen,onJump,onDownload}:{chatId:string;initial:Category;search?:boolean;userId?:string;fa:boolean;motion?:boolean;quality?:string;onDownload?:(message:MessageView)=>void;onClose:()=>void;onOpen:(message:MessageView)=>void;onJump:(message:MessageView)=>void}){
 const [kind,setKind]=useState<Category|"all">(search?"all":initial),[data,setData]=useState<Result|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [query,setQuery]=useState("");
 const generation=useRef(0);
 useEffect(()=>{
  const id=++generation.current,controller=new AbortController();
  setData(null);setBusy(true);setError(false);
  const timer=setTimeout(()=>void load(chatId,kind,undefined,controller.signal,search?query:undefined)
   .then(value=>{if(id===generation.current)setData(value);})
   .catch(()=>{if(id===generation.current)setError(true);})
   .finally(()=>{if(id===generation.current)setBusy(false);}),search?180:0);
  return ()=>{++generation.current;clearTimeout(timer);controller.abort();};
 },[chatId,kind,query,search,retry]);
 async function more(){if(!data?.nextCursor||busy)return;const id=generation.current;setBusy(true);try{const next=await load(chatId,kind,data.nextCursor,undefined,search?query:undefined);if(id===generation.current)setData({...next,messages:[...data.messages,...next.messages]});}catch{if(id===generation.current)setError(true);}finally{if(id===generation.current)setBusy(false);}}
 const title=search?(fa?'جست‌وجو در گفتگو':'Search conversation'):(fa?'رسانه‌های گفتگو':'Shared media');
 return <div className="sharedMediaBackdrop" onClick={event=>{if(event.target===event.currentTarget)onClose();}}><section className="sharedMediaDialog" role="dialog" aria-modal="true" aria-label={title} dir={fa?'rtl':'ltr'}><header><h3>{title}</h3><button className="iconCircle" onClick={onClose} aria-label={fa?'بستن':'Close'}><UiIcon name="close"/></button></header>{search&&<input autoFocus type="search" maxLength={256} aria-label={title} placeholder={title} value={query} onChange={event=>setQuery(event.target.value)}/>}<nav>{search&&<button aria-pressed={kind==="all"} onClick={()=>setKind("all")}>{fa?"همه":"All"}</button>}{kinds.map(value=><button key={value} aria-pressed={kind===value} onClick={()=>setKind(value)}>{name(value,fa)}</button>)}</nav><div className={`sharedMediaItems kind-${kind}`}>
 {data?.messages.map(message=><article key={message.id}>{search?<button className='sharedMediaFile' onClick={()=>onJump(message)}>{message.text||message.fileName||name((message.kind==='text'?'file':message.kind) as Category,fa)}</button>:kind==='image'||kind==='video'?<button className="sharedMediaTile" onClick={()=>onOpen(message)}>{message.previewUrl?<img src={message.previewUrl} alt="" loading="lazy"/>:<UiIcon name="image"/>}{kind==='video'&&<span>▶</span>}<small>{formatFileSize(message.fileSize||0,fa)}</small></button>:kind==='music'?<MusicMessage userId={userId} message={message} fa={fa} quality={quality} onDownload={()=>onDownload?.(message)}/>:kind==='voice'?<div className="sharedVoice"><VoicePlayer src={message.fileUrl||''} dur={message.durationSec} waveform={message.waveform} mine={message.isMine} fa={fa} motion={motion}/><small>{formatFileSize(message.fileSize||0,fa)}</small></div>:<button className="sharedMediaFile" onClick={()=>kind==='links'?onJump(message):onOpen(message)}><UiIcon name={kind==='links'?'link':'folder'}/><span dir="auto">{kind==='links'?message.text:message.fileName}</span>{kind==='file'&&<small>{formatFileSize(message.fileSize||0,fa)}</small>}</button>}<time>{new Intl.DateTimeFormat(fa?'fa-IR':'en-US',{dateStyle:'medium'}).format(new Date(message.createdAt))}</time></article>)}
 </div>{busy&&<p role="status">{fa?'دارم میارمشون…':'Loading…'}</p>}{error&&<p role="alert">{fa?'رسانه‌ها باز نشدن؛ دوباره امتحان کن.':'Could not load media. Please retry.'}<button className="secondaryBtn" onClick={()=>setRetry(v=>v+1)}>{fa?'تلاش دوباره':'Retry'}</button></p>}{!busy&&data?.messages.length===0&&<p>{fa?'اینجا هنوز چیزی نیست.':'Nothing here yet.'}</p>}{data?.nextCursor&&<button className="secondaryBtn" disabled={busy} onClick={()=>void more()}>{fa?'نمایش بیشتر':'Show more'}</button>}</section></div>;
}
