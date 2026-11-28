"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { AppNotification, SecurityNotification } from '@/lib/types';
import { AvatarImage } from './AvatarImage';
import { EmojiText } from './EmojiText';
import {reportCopy} from "./report-copy";
import {deliverBrowserNotifications,trackVisibleConversation} from './browser-notifications';

export function NotificationBell({ unread=0, open=false, onClick, fa=false }: {unread?:number;open?:boolean;onClick?:()=>void;fa?:boolean}) {
  const [visible,setVisible]=useState(true);
  useEffect(()=>{const update=()=>setVisible(!document.hidden);update();document.addEventListener('visibilitychange',update);return()=>document.removeEventListener('visibilitychange',update);},[]);
  return <button className="notificationBell" data-ringing={unread>0&&!open&&visible} aria-label={fa?'اعلان‌ها':'Notifications'} aria-expanded={open} onClick={onClick} type="button">
    <svg viewBox="0 0 32 32" fill="currentColor" aria-hidden="true"><g className="bellBody"><g className="bellClapper"><circle cx="16" cy="26" r="2.25"/></g><path d="M14.5 7V5.5a1.5 1.5 0 0 1 3 0V7a6.8 6.8 0 0 1 5.4 6.8v3.6c0 1.2.4 2.2 1.2 3.1l.8.9a.8.8 0 0 1-.6 1.3H7.7a.8.8 0 0 1-.6-1.3l.8-.9a4.6 4.6 0 0 0 1.2-3.1v-3.6A6.8 6.8 0 0 1 14.5 7Z"/></g></svg>
    {unread>0&&<span className="bellBadge">{unread>99?'99+':unread}</span>}
  </button>;
}
export function Toast({ message, onClose }: {message:string;onClose?:()=>void}) {
  const success=/success|accepted|updated|saved|copied|removed|لغو شد|ذخیره شد|پذیرفته شد|کپی شد/i.test(message),error=/error|failed|failure|unable|unavailable|must|invalid|خطا|نشد|نامعتبر/i.test(message);
  return <div className="appToast" data-kind={success?'success':error?'error':'info'} role="alert" aria-live="assertive"><span className="toastSymbol" aria-hidden="true"><svg viewBox="0 0 24 24">{success?<><path d="m7 12 3 3 7-7"/><circle cx="12" cy="12" r="9"/></>:error?<><path d="M12 8v5m0 3h.01"/><path d="m10 4-8 14a2 2 0 0 0 2 3h16a2 2 0 0 0 2-3L14 4a2.3 2.3 0 0 0-4 0Z"/></>:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/></>}</svg></span><span>{message}</span>{onClose&&<button type="button" onClick={onClose} aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button>}</div>;
}
function SecurityCard({alert,fa,onRespond,onIgnore,onError,compact=false}:{alert:SecurityNotification;fa:boolean;onRespond:(id:string,action:'approve'|'deny')=>Promise<void>;onIgnore?:()=>void;onError:(s:string)=>void;compact?:boolean}) {
  const [busy,setBusy]=useState(false),[revealed,setRevealed]=useState(false),[now,setNow]=useState(Date.now());
  const t=(en:string,ps:string)=>fa?ps:en;
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[]);
  const codeMode=Boolean(alert.codeExpiresAt), valid=Boolean(alert.code&&alert.codeExpiresAt&&Date.parse(alert.codeExpiresAt)>now);
  const pending=alert.status==='pending';
  async function copyCode() {
    if(!alert.code || !alert.codeExpiresAt || Date.parse(alert.codeExpiresAt)<=Date.now()) {setNow(Date.now());onError(t('This code has expired.','این کد منقضی شده.'));return;}
    try{await navigator.clipboard.writeText(alert.code);}catch{onError(t('Copy failed.','کپی انجام نشد.'));}
  }
  async function respond(action:'approve'|'deny') {if(action==='approve'&&codeMode){setRevealed(true);return;}setBusy(true);try{await onRespond(alert.id,action);}catch(e){onError(e instanceof Error?e.message:t('Unable to respond. Please retry.','پاسخ ثبت نشد؛ دوباره امتحان کن.'));}finally{setBusy(false);}}
  return <section className={`securityNotice ${compact?'compact':''}`} dir={fa?'rtl':'ltr'} aria-label={t('Login security','امنیت ورود')}>
    {!compact&&<img className="policeAmethyst" src="/onboarding/police.png" alt="Amethyst"/>}
    <div className="securityNoticeGlass"><strong>{alert.informationOnly?t('A new device signed in','یه دستگاه تازه وارد حسابت شد'):pending?(codeMode?t('Someone is trying to sign in. Was that you?','یه دستگاه می‌خواد وارد حسابت بشه؛ خودتی؟'):t('Approve this sign-in request?','این درخواست ورود را تأیید می‌کنید؟')):t(`Login ${alert.status}`,alert.status==='approved'?'ورود تأیید شد':alert.status==='denied'?'ورود رد شد':'درخواست منقضی شد')}</strong>
      <p><bdi>{alert.device_name} · {alert.browser}</bdi><small><bdi>{alert.ip_address} · {alert.approx_location}</bdi></small></p>
      {pending&&codeMode&&revealed&&<div className="securityCode">{valid?<><code dir="ltr">{alert.code}</code><button type="button" onClick={()=>void copyCode()}>{t('Copy code','کپی کد')}</button><small>{t('Enter this code on the new device to finish signing in.','این کد رو توی دستگاه تازه وارد کن تا ورودش کامل بشه.')}</small></>:<small>{t('Code expired. Request a fresh code on the sign-in screen.','کد منقضی شده؛ از صفحهٔ ورود کد تازه بگیر.')}</small>}</div>}
      {pending&&<div className="notificationActions"><button type="button" disabled={busy} onClick={()=>void respond('approve')}>{t('Yes, that’s me','آره، خودمم')}</button><button type="button" className="danger" disabled={busy} onClick={()=>void respond('deny')}>{t('No, wasn’t me','نه، من نبودم')}</button>{onIgnore&&<button type="button" disabled={busy} onClick={onIgnore}>{t('Ignore','فعلاً بی‌خیال')}</button>}</div>}
    </div>
  </section>;
}
export function NotificationCenter({userId,fa,activeChatId,mutedChatIds=[],onMessage,onFriend,onError}:{userId:string;fa:boolean;activeChatId?:string;mutedChatIds?:string[];onMessage:(chatId:string,messageId:string)=>void;onFriend:(id:string,action:'accept'|'deny')=>Promise<void>;onError:(s:string)=>void}) {
  const [items,setItems]=useState<AppNotification[]>([]),[unread,setUnread]=useState(0),[open,setOpen]=useState(false),[slot,setSlot]=useState<HTMLElement|null>(null),[ignored,setIgnored]=useState<string[]>([]),[busy,setBusy]=useState<string|null>(null);
  const state=useRef({open,activeChatId,mutedChatIds,onFriend,onError,onMessage,fa});state.current={open,activeChatId,mutedChatIds,onFriend,onError,onMessage,fa};
  const startedAt=useRef(Date.now());
  useEffect(()=>trackVisibleConversation(userId,()=>state.current.activeChatId),[userId,activeChatId]);
  useEffect(()=>{if(!navigator.serviceWorker)return;void navigator.serviceWorker.getRegistration('/chatbox-notifications-sw.js').then(async registration=>{if(!registration)return;for(const n of await registration.getNotifications()){if(n.data?.userId===userId&&mutedChatIds.includes(n.data.chatId))n.close();}}).catch(()=>undefined);},[userId,mutedChatIds.join('|')]);
  const [permission,setPermission]=useState<NotificationPermission|'unsupported'>('default');
  const panel=useRef<HTMLDivElement>(null),toggle=useRef<HTMLSpanElement>(null);
  const refreshGeneration=useRef(0);
  const [inboxLimit,setInboxLimit]=useState(4);
  useEffect(()=>{const media=matchMedia('(max-width:650px)');const update=()=>setInboxLimit(media.matches?3:4);update();media.addEventListener('change',update);return()=>media.removeEventListener('change',update);},[]);
  const t=(en:string,ps:string)=>fa?ps:en;
  // Message events feed browser delivery, but do not belong in the bell inbox.
  const inboxItems=items.filter(n=>n.kind!=='message'&&n.kind!=='mention').slice(0,inboxLimit);
  useEffect(()=>{
    if(!('Notification' in window)||!window.isSecureContext)return;
    let disposed=false,busy=false;
    const request=async()=>{
      if(busy||Notification.permission!=='default')return;
      busy=true;
      try{const result=await Notification.requestPermission();if(!disposed)setPermission(result);}catch{}finally{busy=false;}
    };
    const gesture=()=>{if(Notification.permission==='default')void request();};
    // Some browsers require a gesture; retain an explicit button as a fallback.
    const key='chatbox:notification-permission-attempt';
    try{if(!sessionStorage.getItem(key)){sessionStorage.setItem(key,'1');void request();}}catch{void request();}
    window.addEventListener('pointerdown',gesture,{once:true});
    window.addEventListener('keydown',gesture,{once:true});
    return()=>{disposed=true;window.removeEventListener('pointerdown',gesture);window.removeEventListener('keydown',gesture);};
  },[userId]);
  const refresh=useCallback(async()=>{
    const generation=++refreshGeneration.current;
    const r=await fetch(`/api/notifications?inboxLimit=${matchMedia('(max-width:650px)').matches?3:4}`,{cache:'no-store'});if(!r.ok)return;
    const data=await r.json();if(!Array.isArray(data.notifications))return;
    if(generation!==refreshGeneration.current)return;
    const notifications=[...new Map<string,AppNotification>(([...data.notifications,...(Array.isArray(data.inboxNotifications)?data.inboxNotifications:[])] as AppNotification[]).map(n=>[n.id,n])).values()];
    void deliverBrowserNotifications(userId,notifications,state.current.fa,()=>state.current.activeChatId,startedAt.current,n=>{if(n.chatId&&n.messageId)state.current.onMessage(n.chatId,n.messageId);else setOpen(true);},chatId=>state.current.mutedChatIds.includes(chatId)).catch(()=>undefined);
    const shown=notifications.filter(n=>{
      if(n.is_read||n.kind==='report')return false;if(state.current.open&&n.kind!=='message'&&n.kind!=='mention')return true;
      if(document.hidden||document.querySelector('.brandIntro')||n.chatId!==state.current.activeChatId||!n.messageId)return false;
      const node=document.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(n.messageId)}"]`),rect=node?.getBoundingClientRect();
      return Boolean(rect&&rect.height>0&&rect.top>=0&&rect.bottom<=innerHeight);
    });
    if(shown.length){const read=await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({notificationIds:shown.map(n=>n.id)})});if(read.ok)shown.forEach(n=>n.is_read=1);}
    if(generation!==refreshGeneration.current)return;
    const inbox=Array.isArray(data.inboxNotifications)?data.inboxNotifications:notifications.filter(n=>n.kind!=='message'&&n.kind!=='mention').slice(0,4);
    setItems(inbox);setUnread(Math.max(0,inbox.slice(0,matchMedia('(max-width:650px)').matches?3:4).filter((n:AppNotification)=>!n.is_read&&!n.muted).length));
  },[userId]);
  useEffect(()=>{try{const saved=JSON.parse(sessionStorage.getItem(`chatbox:ignored-login-alerts:${userId}`)||'[]');setIgnored(Array.isArray(saved)?saved:[]);}catch{}},[userId]);
  useEffect(()=>{
    let active=true;const run=()=>{if(active)void refresh().catch(()=>undefined);};run();
    const timer=setInterval(run,5000);window.addEventListener('focus',run);document.addEventListener('visibilitychange',run);window.addEventListener('chatbox:notifications-refresh',run);
    return()=>{active=false;clearInterval(timer);window.removeEventListener('focus',run);document.removeEventListener('visibilitychange',run);window.removeEventListener('chatbox:notifications-refresh',run);};
  },[refresh]);
  useEffect(()=>{
    const update=()=>setPermission('Notification' in window?Notification.permission:'unsupported');update();window.addEventListener('focus',update);
    const clicked=(event:MessageEvent)=>{const n=event.data;if(n?.type!=='chatbox:notification-click'||n.userId!==userId)return;if(n.chatId&&n.messageId)state.current.onMessage(n.chatId,n.messageId);else setOpen(true);};
    navigator.serviceWorker?.addEventListener('message',clicked);
    const url=new URL(location.href);if(url.searchParams.get('notificationUser')===userId){const chat=url.searchParams.get('notificationChat'),message=url.searchParams.get('notificationMessage');if(chat&&message)state.current.onMessage(chat,message);else setOpen(true);['notificationUser','notificationChat','notificationMessage'].forEach(k=>url.searchParams.delete(k));history.replaceState(null,'',url);}
    return()=>{window.removeEventListener('focus',update);navigator.serviceWorker?.removeEventListener('message',clicked);};
  },[userId]);
  useEffect(()=>{const find=()=>setSlot(document.getElementById('notification-bell-slot'));find();const observer=new MutationObserver(find);observer.observe(document.body,{childList:true,subtree:true});return()=>observer.disconnect();},[]);
  useEffect(()=>{if(open)void refresh().catch(()=>undefined);},[open,refresh]);
  useEffect(()=>{if(!open)return;const close=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!toggle.current?.contains(e.target as Node))setOpen(false);};const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){setOpen(false);toggle.current?.querySelector('button')?.focus();}};document.addEventListener('pointerdown',close);document.addEventListener('keydown',key);panel.current?.querySelector('button')?.focus();return()=>{document.removeEventListener('pointerdown',close);document.removeEventListener('keydown',key);};},[open]);
  async function respond(id:string,action:'approve'|'deny') {const response=await fetch(`/api/security/login-alerts/${encodeURIComponent(id)}/respond`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});const data=await response.json();if(!response.ok)throw new Error(data.error||'Unable to respond.');onError('');setItems(old=>old.filter(n=>n.alert?.id!==id));window.dispatchEvent(new Event('chatbox:notifications-refresh'));await refresh();}
  const pending=items.find(n=>n.alert?.status==='pending'&&!ignored.includes(n.id));
  return <>
    {slot&&createPortal(<span ref={toggle}><NotificationBell unread={inboxItems.filter(n=>!n.is_read&&!n.muted).length} open={open} fa={fa} onClick={()=>setOpen(v=>!v)}/></span>,slot)}
    {open&&<div className="notificationPanel" ref={panel} role="dialog" aria-label={t('Notifications','اعلان‌ها')} dir={fa?'rtl':'ltr'}><header><h2>{t('Notifications','اعلان‌ها')}</h2><button type="button" aria-label={t('Close','بستن')} onClick={()=>setOpen(false)}>×</button></header>
      {permission==='default'&&<button type="button" className="enableBrowserNotifications" onClick={()=>{void Notification.requestPermission().then(setPermission).catch(()=>onError(t('Unable to request notification permission.','درخواست مجوز اعلان انجام نشد.')));}}>{t('Enable browser notifications','فعال‌کردن اعلان مرورگر')}</button>}
      {permission==='denied'&&<p className="notificationPermissionNote">{t('Notifications are blocked. You can enable them in your browser’s site settings.','اعلان مرورگر بسته است؛ از تنظیمات همین سایت در مرورگر می‌تونی فعالش کنی.')}</p>}
      <div className="notificationList">
      {!inboxItems.length&&<p>{t('You’re all caught up.','فعلاً اعلان تازه‌ای نداری.')}</p>}
      {inboxItems.map(n=><article key={n.id} className={`notificationItem ${n.kind}`} data-report-state={n.reportState} data-unread={!n.is_read}>
        {n.alert?<SecurityCard compact alert={n.alert} fa={fa} onRespond={respond} onError={onError}/>:<>
          {n.kind==='report'&&<span className="notificationAvatar reportMascot"><img src="/onboarding/police.png" alt="Amethyst"/></span>}
          {n.actor&&<span className="notificationAvatar"><AvatarImage src={n.actor.avatarUrl} identity={n.actor.id} alt=""/></span>}
          <div className="notificationCopy"><strong>{n.actor?.displayName||reportCopy(n,fa).title||t('CupTalk','کپ‌تاک')}</strong><p>{n.kind==='group-invite'?t('Invited you to ','به این گروه دعوتت کرده: ')+n.groupTitle:n.kind==='friend'?t('Sent you a friend request','برات درخواست دوستی فرستاده'):n.kind==='mention'?t('Mentioned you in a message','توی یه پیام بهت اشاره کرده'):n.kind==='message'?t('Sent you a message','برات پیام فرستاده'):reportCopy(n,fa).message}</p><small>{new Date(n.created_at).toLocaleString(fa?'fa-IR':'en')}</small>
          {n.preview&&<p className="notificationPreview"><EmojiText text={n.preview}/></p>}
          {n.chatId&&n.messageId&&<button type="button" onClick={()=>{onMessage(n.chatId!,n.messageId!);setOpen(false);}}>{t('Open message','بازکردن پیام')}</button>}
          {n.requestId&&<div className="notificationActions">{(['accept','deny'] as const).map(action=><button type="button" key={action} disabled={busy===n.id} onClick={async()=>{setBusy(n.id);try{await onFriend(n.requestId!,action);await refresh();}catch(e){onError(e instanceof Error?e.message:'Unable to respond.');}finally{setBusy(null);}}}>{action==='accept'?t('Accept','پذیرش'):t('Decline','رد')}</button>)}</div>}
          {n.groupInviteId&&<div className="notificationActions">{(['accept','deny'] as const).map(action=><button type="button" key={action} disabled={busy===n.id} onClick={async()=>{setBusy(n.id);try{const response=await fetch('/api/chats/group/invitations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:n.groupInviteId,action})});const result=await response.json();if(!response.ok)throw Error(result.error);await refresh();if(action==='accept'){onMessage(result.chatId,'');setOpen(false);}}catch(e){onError(e instanceof Error?e.message:'Unable to respond.');}finally{setBusy(null);}}}>{action==='accept'?t('Join group','پیوستن به گروه'):t('Decline','رد دعوت')}</button>)}</div>}
          {n.kind==='report'&&['accepted','rejected'].includes(n.reportState||'')&&<div className="notificationActions"><button type="button" disabled={busy===n.id} onClick={async()=>{setBusy(n.id);try{const r=await fetch('/api/notifications',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'dismiss',notificationId:n.id})});if(!r.ok)throw Error('ثبت نشد');setItems(old=>old.filter(item=>item.id!==n.id));await refresh();}catch(e){onError(e instanceof Error?e.message:t('Unable to acknowledge.','ثبت پاسخ انجام نشد.'));}finally{setBusy(null);}}}>{t('Done','باشه')}</button></div>}
          </div></>}
      </article>)}
    </div></div>}
    {pending?.alert&&<div className="securityNoticeDock" key={pending.id}><SecurityCard alert={pending.alert} fa={fa} onRespond={respond} onError={onError} onIgnore={()=>setIgnored(old=>{const next=[...old,pending.id];try{sessionStorage.setItem(`chatbox:ignored-login-alerts:${userId}`,JSON.stringify(next));}catch{}return next;})}/></div>}
  </>;
}
