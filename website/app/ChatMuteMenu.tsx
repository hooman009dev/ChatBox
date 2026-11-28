"use client";
import {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {UiIcon} from './UiIcon';
export function ChatMuteMenu({muted,fa,onChoose}:{muted:boolean;fa:boolean;onChoose:(minutes:number|null)=>Promise<void>}) {
  const button=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null);
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[position,setPosition]=useState({left:0,top:0});
  const t=(en:string,ps:string)=>fa?ps:en;
  useLayoutEffect(()=>{if(!open)return;const rect=button.current!.getBoundingClientRect(),width=185;setPosition({left:Math.max(8,Math.min(innerWidth-width-8,rect.right+width+8<innerWidth?rect.right+6:rect.left-width-6)),top:Math.max(8,Math.min(rect.top,innerHeight-270))});menu.current?.querySelector('button')?.focus();},[open]);
  async function choose(minutes:number|null){if(busy)return;setBusy(true);try{await onChoose(minutes);}finally{setBusy(false);}}
  return <><button ref={button} type="button" className="chatMuteAction" aria-haspopup={muted?undefined:'menu'} aria-expanded={open} disabled={busy} onClick={()=>muted?void choose(0):setOpen(v=>!v)}><span className="ctxMenuIcon"><UiIcon name={muted?'bell':'bellOff'}/></span><span>{muted?t('Unmute','لغو بی‌صدا'):t('Mute','بی‌صدا')}</span>{!muted&&<span aria-hidden="true">›</span>}</button>
    {open&&typeof document!=='undefined'&&createPortal(<div ref={menu} className="muteDurationMenu" style={position} role="menu" aria-label={t('Mute duration','مدت بی‌صدا')} dir={fa?'rtl':'ltr'} onClick={e=>e.stopPropagation()}>{[1,30,60,90,180,null].map((minutes,i)=><button role="menuitem" type="button" key={String(minutes)} className={minutes===null?"muteForever":""} disabled={busy} onClick={()=>void choose(minutes)}><svg className="muteDurationClock" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">{minutes===null?<><path d="M16 8a4 4 0 1 1 0 8c-3 0-5-8-8-8a4 4 0 1 0 0 8c3 0 5-8 8-8"/></>:<><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2" transform={`rotate(${[0,90,150,210,270][i]} 12 12)`}/></>}</svg><span>{(fa?['۱ دقیقه','۳۰ دقیقه','۱ ساعت','۱ ساعت و نیم','۳ ساعت','برای همیشه']:['1 minute','30 minutes','1 hour','1½ hours','3 hours','Forever'])[i]}</span></button>)}</div>,document.querySelector('.tgShell[data-user-id]')||document.body)}
  </>;
}
