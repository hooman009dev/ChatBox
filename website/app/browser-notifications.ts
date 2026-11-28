import {reportCopy} from "./report-copy";
import type {AppNotification} from '@/lib/types';
export const deliveredKey=(userId:string)=>`chatbox:browser-notices:v1:${userId}`;
const memoryDelivered=new Map<string,string[]>();
const messageNotice=(n:AppNotification)=>n.kind==='message'||n.kind==='mention';
const cooldowns=new Map<string,number>();
const messageCutoffs=new Map<string,number>();
// Publish only a short-lived visible-conversation lease, shared with other tabs.
export function trackVisibleConversation(userId:string,getChat:()=>string|undefined){
  const prefix=`chatbox:visible-chat:${userId}:`,key=prefix+crypto.randomUUID();
  const update=()=>{try{if(document.hidden||!getChat())localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify({chatId:getChat(),until:Date.now()+10000}));}catch{}};
  const remove=()=>{try{localStorage.removeItem(key);}catch{}};
  update();const timer=setInterval(update,3000);document.addEventListener('visibilitychange',update);window.addEventListener('pagehide',remove);
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update);window.removeEventListener('pagehide',remove);remove();};
}
function viewedInAnotherTab(userId:string,chatId:string){
  try{const prefix=`chatbox:visible-chat:${userId}:`;for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;const view=JSON.parse(localStorage.getItem(key)||'null');if(view?.chatId===chatId&&view.until>Date.now())return true;}}catch{}return false;
}
export async function showBrowserNotification(n:AppNotification,fa:boolean,userId:string,onClick:()=>void,allowed=()=>true) {
  if(!('Notification' in window)||Notification.permission!=='granted'||!allowed())return;
  const title=n.actor?.displayName||reportCopy(n,fa).title||(fa?'کپ‌تاک':'CupTalk');
  const body=n.alert?(fa?'ورود تازه به حساب؛ برای بررسی اعلان‌ها رو باز کن.':'New sign-in. Open Notifications to review it.'):n.preview||reportCopy(n,fa).message||(n.kind==='friend'?(fa?'درخواست دوستی تازه':'New friend request'):fa?'پیام تازه':'New message');
  const options:NotificationOptions={body,tag:`chatbox:${userId}:${messageNotice(n)&&n.chatId?'chat:'+n.chatId:n.id}`,icon:'/icons/cuptalk-mark.png',data:{userId,chatId:n.chatId,messageId:n.messageId},lang:fa?'fa':'en',dir:fa?'rtl':'ltr'};
  if('serviceWorker' in navigator) {
    try{
      let registration=await navigator.serviceWorker.register('/chatbox-notifications-sw.js');
      if(!registration.active) {
        let timer:ReturnType<typeof setTimeout>|undefined;
        try{registration=await Promise.race([navigator.serviceWorker.ready,new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Notification worker not ready')),5000);})]);}finally{clearTimeout(timer);}
      }
      if(!allowed())return;
      if(registration.active){await registration.showNotification(title,options);return;}
    }catch{}
  }
  if(!allowed())return;
  const notification=new Notification(title,options);
  notification.onclick=()=>{window.focus();onClick();notification.close();};
}
export async function deliverBrowserNotifications(userId:string,items:AppNotification[],fa:boolean,activeChatId:string|undefined|(()=>string|undefined),startedAt:number,onClick:(n:AppNotification)=>void,isMuted:(chatId:string)=>boolean=()=>false) {
  const allowed=(n:AppNotification)=>!n.muted&&!document.querySelector('.brandIntro')&&!(messageNotice(n)&&n.chatId&&(isMuted(n.chatId)||(!document.hidden&&n.chatId===(typeof activeChatId==='function'?activeChatId():activeChatId))||viewedInAnotherTab(userId,n.chatId)));
  const deliver=async()=>{
    let stored:string[]=[];try{const value=JSON.parse(localStorage.getItem(deliveredKey(userId))||'[]');if(Array.isArray(value))stored=value.filter(v=>typeof v==='string');}catch{}
    const seen=new Set([...stored,...(memoryDelivered.get(userId)||[])]);
    const grouped=new Set<string>();
    for(const n of [...items].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at))) {
      const deliveryId=n.kind==='report'?`${n.id}:${n.reportState||n.type}:${n.created_at}`:n.id;
      if(seen.has(deliveryId))continue;seen.add(deliveryId);
      if(messageNotice(n)&&n.chatId){
        const key=`chatbox:notice-cutoff:${userId}:${n.chatId}`,time=Date.parse(n.created_at);let cutoff=messageCutoffs.get(key)||0;try{cutoff=Math.max(cutoff,Number(localStorage.getItem(key))||0);}catch{}
        if(time<=cutoff)continue;messageCutoffs.set(key,time);try{localStorage.setItem(key,String(time));}catch{}
      }
      if(n.is_read||Date.parse(n.created_at)<startedAt||!allowed(n))continue;
      if(messageNotice(n)&&n.chatId){
        if(grouped.has(n.chatId))continue;grouped.add(n.chatId);
        const key=`chatbox:notice-cooldown:${userId}:${n.chatId}`;let last=cooldowns.get(key)||0;try{last=Math.max(last,Number(localStorage.getItem(key))||0);}catch{}
        if(Date.now()-last<15000)continue;
        cooldowns.set(key,Date.now());try{localStorage.setItem(key,String(Date.now()));}catch{}
      }
      try{await showBrowserNotification(n,fa,userId,()=>onClick(n),()=>allowed(n));}catch{}
    }
    const recent=[...seen].slice(-500);memoryDelivered.set(userId,recent);
    try{localStorage.setItem(deliveredKey(userId),JSON.stringify(recent));}catch{}
  };
  if(navigator.locks)await navigator.locks.request(`chatbox-notify:${userId}`,deliver);else await deliver();
}
