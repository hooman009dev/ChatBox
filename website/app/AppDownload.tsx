"use client";
import {useCallback,useEffect,useRef,useState} from 'react';
import {nativeConfig} from '../packages/chatbox-client/runtime';
import {onboardingProgressKey} from './onboarding-data';
import {UiIcon} from './UiIcon';

type Release={enabled:boolean;version:string;campaign:string;files:Record<'windows'|'android',{url:string;size:number;sha256:string}>};
export function openAppDownload(){window.dispatchEvent(new Event('chatbox:download-app'));}
export function AppDownload({userId,fa}:{userId:string;fa:boolean}){
  const [release,setRelease]=useState<Release|null>(null),[open,setOpen]=useState(false),[unavailable,setUnavailable]=useState(false);
  const [hint,setHint]=useState(false);
  const dialog=useRef<HTMLDivElement>(null),trigger=useRef<HTMLElement|null>(null),campaignShown=useRef(''),busy=useRef(false);
  const show=useCallback((value:Release|null)=>{trigger.current=document.activeElement as HTMLElement;setRelease(value);setUnavailable(!value?.enabled);setOpen(true);},[]);
  const close=useCallback(()=>{setOpen(false);trigger.current?.focus();if(!nativeConfig())void fetch('/api/me/progress',{cache:'no-store'}).then(r=>r.json()).then(p=>{if(!p.download_started&&!p.download_hint_seen){setHint(true);void fetch('/api/me/progress',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'download_hint_seen'})});}}).catch(()=>{});if(release?.enabled)void fetch('/api/apps/announcement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({campaign:release.campaign,action:'dismiss'})}).catch(()=>undefined);},[release]);
  useEffect(()=>{
    if(nativeConfig())return;
    let active=true;
    const load=async()=>{const response=await fetch('/api/apps/release?metadata=2',{cache:'no-store'});if(!response.ok)throw Error('Unavailable');return await response.json() as Release;};
    const manual=()=>{void load().then(value=>{if(active)show(value);}).catch(()=>{if(active)show(null);});};
    const check=async()=>{
      if(busy.current||document.hidden||document.querySelector('.brandIntro,.firstVisitIntro,.onboardingTour'))return;
      try{const progress=JSON.parse(localStorage.getItem(onboardingProgressKey(userId))||'null');if(progress&&progress.phase!=='done')return;}catch{return;}
      busy.current=true;
      try{
        const value=await load();if(!active||!value.enabled||campaignShown.current===value.campaign)return;
        const response=await fetch('/api/apps/announcement',{cache:'no-store'});if(!response.ok)return;const state=await response.json();
        if(!active||!state.eligible||state.campaign!==value.campaign)return;
        campaignShown.current=value.campaign;show(value);
        await fetch('/api/apps/announcement',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({campaign:value.campaign,action:'seen'})});
      }catch{/* An unavailable release never interrupts the workspace. */}finally{busy.current=false;}
    };
    window.addEventListener('chatbox:download-app',manual);const start=setTimeout(()=>void check(),2500),timer=setInterval(()=>void check(),20000);
    return()=>{active=false;clearTimeout(start);clearInterval(timer);window.removeEventListener('chatbox:download-app',manual);};
  },[userId,show]);
  useEffect(()=>{
    if(!open)return;const previous=document.body.style.overflow;document.body.style.overflow='hidden';dialog.current?.querySelector<HTMLElement>('button')?.focus();
    const key=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.preventDefault();close();}if(event.key==='Tab'){const items=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button,a[href]')||[]);if(!items.length)return;const first=items[0],last=items[items.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}};
    document.addEventListener('keydown',key);return()=>{document.body.style.overflow=previous;document.removeEventListener('keydown',key);};
  },[open,close]);
  if(nativeConfig())return null;
  if(!open)return hint?<aside className="appDownloadHint" role="status" dir={fa?'rtl':'ltr'}><img src="/onboarding/app-download.png" alt=""/><p>{fa?'راستی، اگه نظرت عوض شد، می‌تونی اپ رو دوباره از آیکون کپ‌تاک دانلود کنی!':'Changed your mind? Download the app any time from the CupTalk icon.'}</p><button type="button" className="iconCircle" onClick={()=>setHint(false)} aria-label={fa?'بستن':'Close'}>×</button></aside>:null;
  const android=/Android/i.test(navigator.userAgent),windows=/Windows/i.test(navigator.userAgent);
  return <div className="appDownloadBack" onPointerDown={event=>{if(event.target===event.currentTarget)close();}}>
    <div ref={dialog} className="appDownloadDialog" role="dialog" aria-modal="true" aria-labelledby="appDownloadTitle" dir={fa?'rtl':'ltr'}>
      <button type="button" className="appDownloadClose" aria-label={fa?'بستن':'Close'} onClick={close}><UiIcon name="close"/></button>
      <img className="appDownloadMascot" src="/onboarding/app-download.png" alt=""/>
      <h2 id="appDownloadTitle">{fa?'کپ‌تاک، این بار توی اپ!':'CupTalk has an app, too!'}</h2>
      <p>{unavailable?(fa?'داریم نسخه‌های جدید رو آماده می‌کنیم. کمی بعد دوباره سر بزن.':'The new releases are being prepared. Please check back soon.'):(fa?'همون کپ‌تاکی که دوستش داری، روی گوشی اندرویدی و ویندوزت.':'The CupTalk you know, on your Android phone and Windows PC.')}</p>
      {!unavailable&&release?.enabled&&<div className="appDownloadChoices">{(['windows','android'] as const).map(platform=><a key={platform} href={release.files[platform].url} onClick={()=>setHint(false)} className="appDownloadChoice" data-recommended={platform==='android'?android:windows} download>
        {platform==='windows'?<UiIcon name="desktop"/>:<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 18h4"/></svg>}
        <strong>{fa?(platform==='windows'?'دانلود نسخهٔ ویندوز':'دانلود نسخهٔ اندروید'):(platform==='windows'?'Download for Windows':'Download for Android')}</strong><small dir="ltr">{platform==='windows'?'Windows · x64':'Android'} · {release.version}</small>
        {(platform==='android'?android:windows)&&<span>{fa?'پیشنهاد برای دستگاهت':'For your device'}</span>}
      </a>)}</div>}
      <button type="button" className="secondaryBtn appDownloadLater" onClick={close}>{fa?'فعلاً نه':'Not now'}</button>
    </div>
  </div>;
}
