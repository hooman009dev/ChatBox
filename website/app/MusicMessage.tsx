"use client";
import {useEffect,useRef,useState,useId} from "react";
import type {MessageView} from "@/lib/types";
import {UiIcon} from "./UiIcon";

import {VoiceTimeline} from "./VoiceTimeline";
import {readVideoCache} from "./video-download";
import {createPortal} from "react-dom";
const rates=[.5,.75,1,1.25,1.5,2];

export function MusicMessage({message,userId,fa,quality="medium",onDownload}:{message:MessageView;userId?:string;fa:boolean;quality?:string;onDownload?:()=>void}){
 const audio=useRef<HTMLAudioElement>(null), card=useRef<HTMLDivElement>(null);
 const graph=useRef<{context:AudioContext;analyser:AnalyserNode}|null>(null);
 const id=useId(), [playing,setPlaying]=useState(false),[position,setPosition]=useState(0),[duration,setDuration]=useState(message.durationSec||0);
 const [speed,setSpeed]=useState(1),[coverFailed,setCoverFailed]=useState(false),[revealTime,setRevealTime]=useState(false),[error,setError]=useState(false);
 const energy=useRef(0);
 const [cached,setCached]=useState(""),[meta,setMeta]=useState<Element|null>(null);
 useEffect(()=>{
  setMeta(card.current?.closest("article.msgBubble")?.querySelector(".msgMeta")??null);
  let live=true,local="";
  setCached("");
  if(userId&&message.fileUrl)void readVideoCache(userId,message.fileUrl).then(blob=>{
   if(live&&blob&&audio.current?.paused){local=URL.createObjectURL(blob);setCached(local);}
  });
  return ()=>{live=false;if(local)URL.revokeObjectURL(local);};
 },[userId,message.id,message.fileUrl]);
 const motion=quality==="high"||quality==="ultra";

 useEffect(()=>{
  const hide=()=>{if(document.hidden)audio.current?.pause();};
  const exclusive=(event:Event)=>{if((event as CustomEvent).detail!==id)audio.current?.pause();};
  document.addEventListener("visibilitychange",hide);
  window.addEventListener("cuptalk:music-playing",exclusive);
  return ()=>{
   document.removeEventListener("visibilitychange",hide);
   window.removeEventListener("cuptalk:music-playing",exclusive);
   void graph.current?.context.close().catch(()=>{});
  };
 },[id]);

 useEffect(()=>{
  const el=card.current,shell=el?.closest<HTMLElement>(".tgShell"),analyser=graph.current?.analyser;
  if(!el||!playing||!motion||!analyser||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const samples=new Uint8Array(analyser.fftSize);
  let frame=0,level=0,last=0,peak=.04;
  const bubble=el.closest<HTMLElement>(".msgBubble");
  shell?.setAttribute("data-music-playing",id);
  function update(now:number){
   if(now-last>=33){
    last=now;
    analyser!.getByteTimeDomainData(samples);
    let squares=0;
    for(const byte of samples)squares+=((byte-128)/128)**2;
    const rms=Math.sqrt(squares/samples.length);
    peak=Math.max(.025,peak*.99,rms);
    level=level*.57+Math.min(1,Math.max(0,rms-.002)/peak)*.43;
    energy.current=level;
    bubble?.style.setProperty("--music-energy",String(level));
    el!.style.setProperty("--music-level",String(level));
    if(shell?.getAttribute("data-music-playing")===id)shell.style.setProperty("--music-level",String(level));
   }
   frame=requestAnimationFrame(update);
  }
  frame=requestAnimationFrame(update);
  return ()=>{
   cancelAnimationFrame(frame);energy.current=0;el.closest<HTMLElement>(".msgBubble")?.style.removeProperty("--music-energy");
   el.style.removeProperty("--music-level");
   if(shell?.getAttribute("data-music-playing")===id){
    shell.removeAttribute("data-music-playing");
    shell.style.removeProperty("--music-level");
   }
  };
 },[id,motion,playing,quality]);

 async function toggle(){
  const el=audio.current;if(!el)return;
  if(!el.paused){el.pause();return;}
  setError(false);
  if(motion&&!graph.current&&typeof AudioContext!=="undefined"){
   try {
    const url=new URL(el.src);
    if(url.origin===location.origin || url.protocol==="blob:"){
     const context=new AudioContext(),analyser=context.createAnalyser();
     const source=context.createMediaElementSource(el);
     source.connect(analyser);analyser.connect(context.destination);
     graph.current={context,analyser};
    }
   } catch {}
  }
  try {void graph.current?.context.resume().catch(()=>{});await el.play();}
  catch {setError(true);}
 }

 const remaining=Math.max(0,Math.ceil(duration-position));
 const time=`${Math.floor(remaining/60)}:${String(remaining%60).padStart(2,"0")}`;
 const label=message.fileName||(fa?"آهنگ":"Music");
 const actions=(  <div className="musicActions">
   <details className="musicSpeed"><summary aria-label={fa?"سرعت پخش":"Playback speed"}>{speed}×</summary><div>{rates.map(rate=><button type="button" key={rate} aria-pressed={speed===rate} onClick={e=>{if(audio.current){audio.current.preservesPitch=true;audio.current.playbackRate=rate;}setSpeed(rate);e.currentTarget.closest("details")?.removeAttribute("open");}}>{rate}×</button>)}</div></details>
   {onDownload&&<button type="button" aria-label={fa?"دانلود آهنگ":"Download music"} onClick={onDownload}><UiIcon name="download"/></button>}
  </div>);
 return <div className="musicMessage" ref={card}>
  <audio ref={audio} src={cached||message.fileUrl||undefined} preload="metadata" onLoadedMetadata={e=>{const d=e.currentTarget.duration;if(Number.isFinite(d))setDuration(d);}} onTimeUpdate={e=>setPosition(e.currentTarget.currentTime)} onPlay={()=>{setPlaying(true);window.dispatchEvent(new CustomEvent("cuptalk:music-playing",{detail:id}));}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>setError(true)}/>
  <div className="musicBody">
   <button type="button" className="voiceBtn" aria-label={playing?(fa?"مکث":"Pause"):(fa?"پخش آهنگ":"Play music")} onClick={()=>void toggle()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={playing?"M8 5h3v14H8zM13 5h3v14h-3z":"M8 5l10 7-10 7V5z"}/></svg></button>
   <div className="musicTrack"><strong dir="auto" title={label}>{label}</strong>
    <VoiceTimeline levels={[]} current={position} duration={duration} playing={playing} motion={quality!=="low"} fa={fa} readEnergy={()=>energy.current} readTime={()=>audio.current?.currentTime??0} onSeek={seconds=>{if(audio.current&&Number.isFinite(audio.current.duration)){audio.current.currentTime=seconds;setPosition(seconds);}}}/>
   </div>
   <button type="button" className={`musicCover ${revealTime?"showTime":""}`} aria-label={`${fa?"زمان باقی‌مانده":"Remaining"} ${time}`} onClick={()=>setRevealTime(old=>!old)}>
    {coverFailed?<span aria-hidden="true">♪</span>:<img alt="" loading="lazy" src={`/api/chats/${encodeURIComponent(message.chatId)}/messages/${encodeURIComponent(message.id)}/file?cover=1`} onError={()=>setCoverFailed(true)}/>}
    <time dir="ltr">{time}</time>
   </button>
  </div>
  {meta?createPortal(actions,meta):actions}
   {error&&<small role="status">{fa?"آهنگ پخش نشد.":"Could not play music."}</small>}
 </div>;
}
