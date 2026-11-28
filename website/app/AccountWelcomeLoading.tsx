"use client";
import {useEffect, useState, type CSSProperties} from "react";
import {BrandMark} from "./VisualEffects";
import {TutorialMusicControls} from "./TutorialMusicControls";
import {tutorialMusic} from "./tutorial-music";
import {prepareAccount, welcomeDuration, welcomeProgress, WELCOME_FADE_MS} from "./welcome-policy";

const messages = [
  ["Getting your chats ready…", "چت‌هات رو مرتب می‌کنم…"],
  ["Finding your account a guardian…", "نگهبان حسابت داره آماده می‌شه…"],
  ["Setting out your colors…", "تم مخصوصتو می‌چینم…"],
  ["Getting your avatar ready…", "آواتارت رو آماده می‌کنم…"],
  ["Making room for new conversations…", "جا برای گفت‌وگوهای تازه باز می‌کنم…"],
] as const;

export function AccountWelcomeLoading({userId,fa,onReady}:{userId:string|null;fa:boolean;onReady:()=>void}) {
  const [duration]=useState(()=>welcomeDuration());
  const [order]=useState(()=>{
    const items=messages.map((_,i)=>i);
    for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
    return items;
  });
  const [elapsed,setElapsed]=useState(0),[attempt,setAttempt]=useState(0),[error,setError]=useState(false),[fading,setFading]=useState(false);
  const [prepared,setPrepared]=useState(.04);
  useEffect(()=>{
    let active=true;
    const started=Date.now();setElapsed(0);setError(false);setFading(false);setPrepared(.04);
    const clock=setInterval(()=>{if(active)setElapsed(Date.now()-started);},160);
    let minimumTimer:ReturnType<typeof setTimeout>;
    const minimum=new Promise<void>(resolve=>{minimumTimer=setTimeout(resolve,duration);});
    void Promise.all([minimum,prepareAccount(userId,value=>{if(active)setPrepared(value);}).then(()=>{if(active)setPrepared(1);})]).then(async()=>{
      if(!active)return;setFading(true);
      await tutorialMusic.fadeOut(WELCOME_FADE_MS);
      if(active)onReady();
    }).catch(()=>{if(active)setError(true);});
    return()=>{active=false;clearInterval(clock);clearTimeout(minimumTimer);};
  },[userId,attempt,duration,onReady]);
  const progress=fading?1:welcomeProgress(elapsed,duration,prepared);
  const message=fading?(fa?"آماده‌ای؟ بریم توی کپ‌تاک!":"Ready? Welcome to CupTalk!"):
    elapsed>20000?(fa?"یه لحظهٔ دیگه؛ داریم حسابت رو آماده می‌کنیم…":"Just a little longer while your account gets ready…"):
    messages[order[Math.min(order.length-1,Math.floor(elapsed/4800))]][fa?1:0];
  return <div className="accountWelcomeLoading" data-fading={fading} dir={fa?"rtl":"ltr"}>
    <div className="accountArrivalStage" aria-hidden="true"><div className="accountArrivalHalo"/><div className="accountArrivalOrbit"><i/><i/></div><BrandMark original colors={["#20d6f4","#d84cf0"]}/><div className="accountArrivalDots"><i/><i/><i/></div></div>
    <h1>CupTalk</h1><p className="accountArrivalMessage" data-steady={error||fading||elapsed>=19200} role="status" aria-live="polite" key={message}>{error?(fa?"حسابت هنوز آماده نشده؛ دوباره تلاش کن.":"Your account isn’t ready yet. Please try again."):message}</p>
    <div className="accountArrivalProgress" aria-hidden="true"><span style={{"--arrival-progress":progress} as CSSProperties}/></div>
    <TutorialMusicControls fa={fa} disabled={fading}/>
    {error&&<button className="primaryBtn accountArrivalRetry" onClick={()=>setAttempt(n=>n+1)}>{fa?"تلاش دوباره":"Try again"}</button>}
  </div>;
}
