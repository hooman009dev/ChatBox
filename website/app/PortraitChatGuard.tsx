"use client";
import {useEffect} from 'react';

export function PortraitChatGuard({active,fa,onLeave}:{active:boolean;fa:boolean;onLeave:()=>void}){
  useEffect(()=>{
    if(!active||!matchMedia('(pointer: coarse)').matches||Math.min(screen.width,screen.height)>600)return;
    const orientation=screen.orientation as ScreenOrientation&{lock?:(value:string)=>Promise<void>};
    // Both orientations now have responsive layouts; release older portrait locks.
    orientation?.unlock?.();
    return()=>{orientation?.unlock?.();};
  },[active]);
  if(!active)return null;
  return <aside className="portraitChatGuard" role="dialog" aria-modal="true" aria-label={fa?'گوشی را عمودی بگیر':'Rotate your phone'}>
    <svg viewBox="0 0 64 64" aria-hidden="true"><rect x="22" y="9" width="22" height="45" rx="5"/><path d="M28 46h10M13 18a24 24 0 0 0 0 29M8 40l5 7 7-4M51 46a24 24 0 0 0 0-29M44 21l7-4 5 7"/></svg>
    <h2>{fa?'گوشی را عمودی بگیر':'Turn your phone upright'}</h2><p>{fa?'چت در حالت عمودی نمایش داده می‌شود.':'Chat is available in portrait orientation.'}</p>
    <button className="secondaryBtn" onClick={onLeave}>{fa?'بازگشت به فهرست چت‌ها':'Back to chats'}</button>
  </aside>;
}
