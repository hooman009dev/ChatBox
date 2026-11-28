"use client";
import {nativeConfig} from "../packages/chatbox-client/runtime";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { CUP_DOTS as INTRO_DOTS, CUP_OUTLINE as INTRO_OUTLINE } from "./cuptalk-geometry";
import { BRAND_INTRO_CLOSED } from "./FirstVisitIntro";
import { GuideCharacter, OnboardingTour } from "./OnboardingTour";
import { onboardingProgressKey, TOUR_STEPS } from "./onboarding-data";
import { tutorialMusic } from "./tutorial-music";
import { AccountWelcomeLoading } from "./AccountWelcomeLoading";
import { TutorialSetup } from "./TutorialSetup";

type Phase = "intro" | "language" | "offer" | "tour" | "loading";
type IntroRun = { id:number; slow:boolean; reduced:boolean; quality:string; fa:boolean; userId:string | null; phase:Phase; step:number; practice:boolean };
const progressKey = onboardingProgressKey;
function readProgress(userId:string): { phase:Phase; step:number; fa:boolean; practice:boolean } | null {
  try {
    if(localStorage.getItem("chatbox:onboarding:done:"+userId))return null;
    const value = JSON.parse(localStorage.getItem(progressKey(userId)) || "null");
    if (!value || !["intro", "language", "offer", "tour"].includes(value.phase) || typeof value.fa !== "boolean") return null;
    return { phase:value.phase, step:Math.min(TOUR_STEPS.length-1, Math.max(0, Number.isInteger(value.step) ? value.step : 0)), fa:value.fa, practice:value.practice !== false };
  } catch { return null; }
}

export const INTRO_TIMING = {traceStart:300,traceDuration:2800,dotsStart:3300,dotInterval:180,lightStart:3850,fillStart:4150,fillDuration:1100,wordStart:5050,wordDuration:1000,exitStart:7400,exitDuration:600} as const;
export const INTRO_DURATION_MS = INTRO_TIMING.exitStart + INTRO_TIMING.exitDuration;
export const INTRO_TILT_START_MS = INTRO_TIMING.wordStart + (INTRO_TIMING.exitStart - INTRO_TIMING.wordStart) * .3;
export const INTRO_NEUTRAL_ANGLE = -Math.atan2(INTRO_DOTS[2].y - INTRO_DOTS[0].y, INTRO_DOTS[2].x - INTRO_DOTS[0].x) * 180 / Math.PI;
export const isLocalIntroHost = (hostname: string) => !nativeConfig() && ["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname.toLowerCase());

export default function BrandIntro() {
  const native = nativeConfig();
  const timing = native ? {...INTRO_TIMING,exitStart:9700} : INTRO_TIMING;
  const artworkId = useId().replace(/:/g, "");
  const wordmark = useRef<HTMLDivElement>(null);
  const [local, setLocal] = useState(false);
  const [artReady,setArtReady]=useState(false);
  useEffect(()=>{let alive=true;const art=new Image();art.src="/icons/cuptalk-mark.png";void art.decode().catch(()=>{}).then(()=>{if(alive)setArtReady(true);});return()=>{alive=false;};},[]);
  const [menu, setMenu] = useState(false);
  const [run, setRun] = useState<IntroRun|null>(null);
  const runRef = useRef(run);
  runRef.current = run;
  useEffect(()=>{
    const node=wordmark.current,suffix=node?.querySelector<HTMLElement>('.introAppName');
    if(!node||!suffix)return;
    const measure=()=>node.style.setProperty('--intro-suffix-offset',`${(suffix.getBoundingClientRect().width+parseFloat(getComputedStyle(node).columnGap||'0'))/2}px`);
    const observer=new ResizeObserver(measure);observer.observe(suffix);measure();return()=>observer.disconnect();
  },[run?.id,run?.phase]);
  const account = useRef<string|null>(null);
  const dialog = useRef<HTMLElement>(null);
  const counter = useRef(0);
  const skip = useRef<HTMLButtonElement>(null);
  const replay = useRef<HTMLButtonElement>(null);
  const queued = useRef<(() => void) | null>(null);
  useEffect(() => {
    const resume = () => { const next = queued.current; queued.current = null; next?.(); };
    window.addEventListener(BRAND_INTRO_CLOSED, resume);
    return () => window.removeEventListener(BRAND_INTRO_CLOSED, resume);
  }, []);
  const start = useCallback((slow = false, userId?:string, progress?:{ phase:Phase; step:number; fa:boolean; practice:boolean }, practice=true, quality?:string) => {
    if (document.documentElement.dataset.cuptalkIntro === "active") {
      queued.current = () => start(slow, userId, progress, practice, quality);
      return;
    }
    const shell = document.querySelector<HTMLElement>(".tgShell:not([data-onboarding-demo])");
    let language = shell?.dataset.siteLanguage;
    if (!language) {try {language=localStorage.getItem("chatbox_site_language") ?? "en";} catch {language="en";}}
    setMenu(false);
    const identity = userId || shell?.dataset.userId || account.current;
    if (identity) account.current = identity;
    document.documentElement.dataset.chatboxWelcomePending = identity || "preview";
    setRun({id:++counter.current,slow,reduced:matchMedia("(prefers-reduced-motion: reduce)").matches,
      quality:quality ?? document.documentElement.dataset.renderIntroTier ?? document.documentElement.dataset.renderQuality ?? "low",fa:language === "fa",userId:identity ?? null,phase:"intro",step:0,practice,...progress});
  }, []);
  useEffect(() => {
    const observer = new MutationObserver(() => {
      const quality = runRef.current?.phase === "intro" ? document.documentElement.dataset.renderIntroTier : document.documentElement.dataset.renderQuality;
      if (quality) setRun(current => current && current.quality !== quality ? {...current, quality} : current);
    });
    observer.observe(document.documentElement, {attributes:true, attributeFilter:["data-render-quality","data-render-intro-tier"]});
    return () => observer.disconnect();
  }, []);
  const revealAccount = useCallback(() => {
    tutorialMusic.stop();
    delete document.documentElement.dataset.chatboxWelcomePending;
    setRun(null);
    window.dispatchEvent(new CustomEvent("chatbox:intro-finished"));
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.tgShell:not([data-onboarding-demo]) .tgRailPrimary button[aria-current="page"]')?.focus({ preventScroll:true }));
  }, []);
  const finish = useCallback((completed=false) => {
    const current = runRef.current;
    if (!current || current.phase === "loading") return;
    if(current.practice) {
      if(current.userId) {try{localStorage.removeItem(progressKey(current.userId));}catch{}}
      revealAccount();
      return;
    }
    if(current.userId){
      try{localStorage.setItem('chatbox:onboarding:done:'+current.userId,'1');localStorage.removeItem(progressKey(current.userId));}catch{}
      void fetch('/api/me/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'onboarding_done'}),keepalive:true}).catch(()=>{});
    }
    // start() reuses the current engine; the tutorial's beat is never restarted.
    void tutorialMusic.start();
    setRun({...current,phase:"loading"});
  }, [revealAccount]);
  useEffect(()=>{if(run)return tutorialMusic.attach();},[Boolean(run)]);

  useEffect(() => {
    setLocal(isLocalIntroHost(window.location.hostname));
    const registered = (event:Event) => start(false,(event as CustomEvent).detail?.userId,undefined,false,(event as CustomEvent).detail?.quality);
    const replayed = (event:Event) => start(false,(event as CustomEvent).detail?.userId);
    const resumed = (event:Event) => {
      const userId=(event as CustomEvent).detail?.userId;
      if(!userId || account.current!==userId)return;
      const saved=readProgress(userId);
      const fa=document.querySelector<HTMLElement>('.tgShell[data-user-id]')?.dataset.siteLanguage==='fa';
      void tutorialMusic.start();
      start(false,userId,{phase:'tour',step:saved&&!saved.practice?saved.step:TOUR_STEPS.findIndex(step=>step.id==='discovery'),fa,practice:false});
    };
    const ready = (event:Event) => {
      const userId = (event as CustomEvent).detail?.userId ?? null;
      if (account.current === userId) return;
      const previous = account.current;
      if(previous && previous!==userId) queued.current=null;
      account.current = userId;
      if(previous && previous!==userId && runRef.current?.practice) {try{localStorage.removeItem(progressKey(previous));}catch{}}
      if (runRef.current && runRef.current.userId !== userId) { tutorialMusic.stop(); delete document.documentElement.dataset.chatboxWelcomePending; setRun(null); }
      if (userId && !runRef.current) { const progress=readProgress(userId);if(progress)void fetch('/api/me/progress',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(value=>{if(account.current!==userId||runRef.current)return;if(value?.onboarding_done){try{localStorage.setItem('chatbox:onboarding:done:'+userId,'1');localStorage.removeItem(progressKey(userId));}catch{}delete document.documentElement.dataset.chatboxWelcomePending;}else start(false,userId,progress);}).catch(()=>{delete document.documentElement.dataset.chatboxWelcomePending;}); }
    };
    window.addEventListener("chatbox:registration-complete", registered);
    window.addEventListener("chatbox:onboarding-replay", replayed);
    window.addEventListener("chatbox:account-ready", ready);
    window.addEventListener('chatbox:onboarding-resume',resumed);
    const userId = document.querySelector<HTMLElement>(".tgShell:not([data-onboarding-demo])")?.dataset.userId;
    if (userId) ready(new CustomEvent("chatbox:account-ready", { detail:{ userId } }));
    return () => { window.removeEventListener("chatbox:registration-complete", registered); window.removeEventListener("chatbox:onboarding-replay", replayed); window.removeEventListener("chatbox:account-ready", ready); window.removeEventListener('chatbox:onboarding-resume',resumed); };
  }, [start]);
  const advanceAnimation = useCallback(() => setRun(current => current ? { ...current, phase:"language" } : null), []);
  useEffect(() => {
    if (!run) return;
    if (run.phase === "loading") return;
    if (run.userId) { try { localStorage.setItem(progressKey(run.userId),JSON.stringify({ phase:run.phase,step:run.step,fa:run.fa,practice:run.practice })); } catch { /* Optional storage. */ } }
  }, [run]);
  useEffect(() => {
    if (run?.phase !== "intro"||!artReady) return;
    let frame=0,elapsed=0,previous=0;const duration=run.reduced?(native?1500:900):(timing.exitStart+timing.exitDuration)*(run.slow?3:1);
    const tick=(now:number)=>{if(previous&&!document.hidden)elapsed+=now-previous;previous=now;if(elapsed>=duration)advanceAnimation();else frame=requestAnimationFrame(tick);};
    const visibility=()=>{previous=0;};document.addEventListener('visibilitychange',visibility);frame=requestAnimationFrame(tick);
    return()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};
  }, [run?.id, run?.phase, run?.reduced, run?.slow, advanceAnimation,artReady]);
  const [pageHidden,setPageHidden]=useState(false);
  useEffect(()=>{const changed=()=>setPageHidden(document.hidden);document.addEventListener('visibilitychange',changed);return()=>document.removeEventListener('visibilitychange',changed);},[]);
  useEffect(() => {
    if (!run) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // The real workspace remains mounted, but cannot receive pointer or keyboard actions.
    const inertElements = Array.from(document.body.children).filter(node => node instanceof HTMLElement && !node.contains(dialog.current)) as HTMLElement[];
    const inertValues = inertElements.map(node => node.inert);
    inertElements.forEach(node => node.inert = true);
    const key = (event:KeyboardEvent) => {
      const current = runRef.current;
      if (event.key === "Escape") {
        event.preventDefault();
        if (current?.phase === "intro") advanceAnimation();
        else if (current?.phase !== "language") finish();
      }
      if (event.key === "Tab") {
        const buttons = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? []);
        const first = buttons[0], last = buttons[buttons.length-1];
        if (!buttons.length) { event.preventDefault(); return; }
        if (event.shiftKey && (document.activeElement === first || !buttons.includes(document.activeElement as HTMLElement))) { event.preventDefault();last?.focus(); }
        else if (!event.shiftKey && (document.activeElement === last || !buttons.includes(document.activeElement as HTMLElement))) { event.preventDefault();first?.focus(); }
      }
    };
    window.addEventListener("keydown",key);
    return () => { delete document.documentElement.dataset.chatboxWelcomePending; window.removeEventListener("keydown",key); document.body.style.overflow=overflow; inertElements.forEach((node,i) => node.inert = inertValues[i]); previous?.isConnected && previous.focus({ preventScroll:true }); };
  }, [Boolean(run),finish,advanceAnimation]);
  useEffect(() => { dialog.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll:true }); }, [run?.phase,run?.id]);
  const chooseLanguage = (fa:boolean) => {
    try { localStorage.setItem("chatbox_site_language",fa ? "fa" : "en"); } catch { /* Optional preference. */ }
    window.dispatchEvent(new CustomEvent("chatbox:onboarding-language", { detail:{ language:fa ? "fa" : "en" } }));
    setRun(current => current ? { ...current, fa, phase:"offer" } : null);
  };
  return <>
    {local && !run && <aside className="introDebug" aria-label="Local animation debug">
      {menu && <div className="introDebugMenu"><strong>Intro · Local debug</strong>
        {!account.current&&<>
          <button onClick={()=>{setMenu(false);window.dispatchEvent(new Event('chatbox:first-visit-replay'));}}>پخش انیمیشن اولین بازدید</button>
          <button onClick={()=>{try{sessionStorage.setItem('chatbox:first-visit-debug-refresh','1');}catch{}window.location.reload();}}>اولین بازدید با رفرش صفحه</button>
        </>}
        <button onClick={()=>start()}>پخش انیمیشن ورود</button>
        <button onClick={()=>start(true)}>پخش آهسته ×⅓</button>
      </div>}
      <button ref={replay} className="introDebugTrigger" aria-expanded={menu} onClick={()=>setMenu(value=>!value)}><span aria-hidden="true">▷</span> Intro debug</button>
    </aside>}
    {run && <section ref={dialog} key={run.id} data-color-theme="amethyst" data-theme-scope="welcome" className={`brandIntro ${run.reduced ? "introReduced" : ""}`} data-quality={run.quality} data-phase={run.phase} data-paused={!artReady||pageHidden?"true":"false"}
      role="dialog" aria-modal="true" aria-label={run.phase === "tour" ? (run.fa ? "آموزش کپ‌تاک" : "CupTalk tutorial") : (run.fa ? "به کپ‌تاک خوش آمدی" : "Welcome to CupTalk")}
      style={{"--intro-scale":run.slow ? 3 : 1,...Object.fromEntries(Object.entries(timing).map(([name,ms])=>[`--intro-${name}`,`${ms/1000}s`])),"--intro-appStart":`${(INTRO_TIMING.wordStart+INTRO_TIMING.wordDuration+1000)/1000}s`,"--intro-lightApproachDuration":`${(INTRO_TIMING.wordStart-INTRO_TIMING.lightStart)/1000}s`,"--intro-lightSettleDuration":`${(INTRO_TIMING.exitStart-INTRO_TIMING.wordStart)/1000}s`,"--intro-tiltStart":`${INTRO_TILT_START_MS/1000}s`,"--intro-tiltDuration":`${(INTRO_TIMING.exitStart-INTRO_TILT_START_MS)/1000}s`,"--intro-neutral-angle":`${INTRO_NEUTRAL_ANGLE}deg`} as CSSProperties}>
      <div className="introAmbient" aria-hidden="true">
        <div className="introLight introLightPurple" />
        <div className="introLight introLightCyan" />
        <div className="introLightMeeting" />
        {INTRO_DOTS.map((_,index)=><div key={index} className={`introLightPulse introLightPulse${index}`} style={{"--pulse-delay":`${(INTRO_TIMING.dotsStart+index*INTRO_TIMING.dotInterval)/1000}s`} as CSSProperties}/>)}
      </div>
      <div className="introComposition">
        <div className="introLogoStage" aria-hidden="true">
        <div className="introLogoHalo" />
        <svg className="introLogo" viewBox="0 0 1080 1080" aria-hidden="true">
          <g transform="translate(5 -36)">
          <path className="introTrace" d={INTRO_OUTLINE} pathLength="1" />
          <path className="introTraceTip" d={INTRO_OUTLINE} pathLength="1" />
          {INTRO_DOTS.map((dot,index)=><g key={index} className="introDot" style={{"--dot-delay":`${(INTRO_TIMING.dotsStart+index*INTRO_TIMING.dotInterval)/1000}s`,transformOrigin:`${dot.x}px ${dot.y}px`} as CSSProperties}>
            <circle cx={dot.x} cy={dot.y} r={dot.r} fill="#c764ef" />
            <g className="introSpark">{Array.from({length:6},(_,ray)=>{
              const angle=ray*Math.PI/3;
              return <path key={ray} d={`M${dot.x+Math.cos(angle)*(dot.r+25)} ${dot.y+Math.sin(angle)*(dot.r+25)} L${dot.x+Math.cos(angle)*(dot.r+55)} ${dot.y+Math.sin(angle)*(dot.r+55)}`} />;
            })}</g>
          </g>)}
          </g>
          <image className="introOriginal" href="/icons/cuptalk-mark.png" width="1080" height="1080" />
          <defs>
            <mask id={`${artworkId}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="1080" height="1080" style={{maskType:"alpha"}}><image href="/icons/cuptalk-mark.png" width="1080" height="1080" /></mask>
            <linearGradient id={`${artworkId}-shine`} gradientUnits="userSpaceOnUse" x1="-300" y1="0" x2="-20" y2="0">
              <stop offset="0" stopColor="white" stopOpacity="0"/>
              <stop offset=".28" stopColor="#c9e8ff" stopOpacity="0"/>
              <stop offset=".42" stopColor="#d6edff" stopOpacity=".28"/>
              <stop offset=".49" stopColor="white" stopOpacity="1"/>
              <stop offset=".52" stopColor="white" stopOpacity="1"/>
              <stop offset=".59" stopColor="#e0d4ff" stopOpacity=".3"/>
              <stop offset=".68" stopColor="white" stopOpacity="0"/>
              <stop offset=".74" stopColor="white" stopOpacity=".35"/>
              <stop offset=".8" stopColor="white" stopOpacity="0"/>
              <stop offset="1" stopColor="white" stopOpacity="0"/>
            </linearGradient>
          </defs>
          <g className="introGloss" mask={`url(#${artworkId}-mask)`}><g transform="rotate(-22 540 540)"><rect className="introGlossSweep" x="-300" y="-600" width="280" height="2280" fill={`url(#${artworkId}-shine)`}/></g></g>
        </svg>
        </div>
        <div ref={wordmark} className={`introWordmark${native?' introNativeWordmark':''}`} aria-hidden="true">
          <span className="introWordmarkLetters">CupTalk</span>
          <span className="introWordmarkReflection">CupTalk</span>
          <span className="introWordmarkLightCatch">CupTalk</span>
          <span className="introWordmarkFlare"><span className="introWordmarkLightSource" /></span>
          {native && <span className="introAppName">{native.platform==='windows'?'Desktop':'App'}</span>}
        </div>
        {native && <div className="introAppIdentity" aria-label={`CupTalk ${native.platform==='android'?'App Android':'Desktop'} ${native.version}`}><small>{native.platform==='android'?'Android · ':''}<bdi>v{native.version}</bdi></small></div>}
      </div>
      {run.phase === "intro" && <button ref={skip} className="introSkip" onClick={advanceAnimation}>{run.fa ? "رد کردن انیمیشن" : "Skip animation"}<span aria-hidden="true"> ↗</span></button>}
      {run.phase === "language" && <div className="onboardingGlass languageCard">
        <header><span lang="en">Choose Your Language</span><i aria-hidden="true" /><span lang="fa" dir="rtl">زبان خود را انتخاب کنید</span></header>
        <div className="languageChoices"><button type="button" lang="en" onClick={() => chooseLanguage(false)}><span>En</span><strong>English</strong></button><button type="button" lang="fa" dir="rtl" onClick={() => chooseLanguage(true)}><span>فا</span><strong>فارسی</strong></button></div>
      </div>}
      {run.phase === "offer" && <div className="onboardingOffer" dir={run.fa ? "rtl" : "ltr"}>
        <GuideCharacter pose="question" question />
        <div className="onboardingGlass"><span className="tourProgress">{run.fa ? "با هم شروع کنیم" : "LET'S GET STARTED"}</span><h2>{run.fa ? "یه دور برنامه رو ببینیم؟" : "Want a look around?"}</h2><p>{run.fa ? "بیا توی محیط آموزشی با هم چت کنیم، دوست پیدا کنیم و تنظیمات مهم کپ‌تاک رو بشناسیم." : "Let's explore the practice space together: chatting, finding friends and the settings that matter."}</p>
          <div className="tourButtons"><button type="button" className="primaryBtn" onClick={() => { void tutorialMusic.start(); setRun(current => current ? { ...current,phase:"tour",step:0 } : null); }}>{run.fa ? "شروع آموزش" : "Start tutorial"}</button><button type="button" className="secondaryBtn" onClick={()=>finish(true)}>{run.fa ? "ورود به حساب" : "Open my account"}</button></div>
        </div>
      </div>}
      {run.phase === "loading" && <AccountWelcomeLoading userId={run.userId} fa={run.fa} onReady={revealAccount} />}
      {run.phase === "tour" && <TutorialSetup key={`${run.id}:${run.userId}`} userId={run.userId} practice={run.practice} fa={run.fa} quality={run.quality} stepIndex={run.step} onStep={step => setRun(current => current ? { ...current,step } : null)} onComplete={()=>finish(true)} onExit={()=>finish()} />}
    </section>}
  </>;
}
