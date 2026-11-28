"use client";
import {useEffect,useState} from 'react';
import {GuideCharacter} from './OnboardingTour';
import {UiIcon} from './UiIcon';
import type {ChatListItem} from '../lib/types';
export function AdminSupportIntro({userId,chatId,active,fa}:{userId:string;chatId?:string;active:boolean;fa:boolean}){
 const [open,setOpen]=useState(false);const key='chatbox:admin-support-intro:v1:'+userId;
 useEffect(()=>{if(!active){setOpen(false);return;}try{setOpen(localStorage.getItem(key)!=='seen');}catch{setOpen(true);}},[active,chatId,key]);
 const close=()=>{try{localStorage.setItem(key,'seen');}catch{}setOpen(false);};
 if(!open)return null;
 return <div className="termsBackdrop adminSupportIntro"><section className="termsPanel" role="dialog" aria-modal="true" aria-label={fa?'گفت‌وگو با Admin':'Chat with Admin'} dir={fa?'rtl':'ltr'}><GuideCharacter pose="explain"/><h2>{fa?'کمکی از دستمون برمیاد؟':'How can we help?'}</h2><p>{fa?'اگر مشکلی پیش اومد یا باگی پیدا کردی، همین‌جا به Admin پیام بده. تیم پشتیبانی پیامت رو می‌بینه و توی همین گفت‌وگو جوابت رو می‌ده.':'If you run into a problem or find a bug, send Admin a message here. Our support team will reply in this conversation.'}</p><footer><button className="primaryBtn" autoFocus onClick={close}>{fa?'متوجه شدم':'Got it'}</button></footer></section></div>;
}
export function AdminSupportInbox({chats,fa,onOpen}:{chats:ChatListItem[];fa:boolean;onOpen:(id:string)=>void}){
 const [open,setOpen]=useState(false),threads=chats.filter(c=>c.isAdminSupport&&c.supportCustomerId&&c.hasMessages),unread=threads.reduce((n,c)=>n+(c.unreadCount||0),0);
 return <div className="adminSupportInbox"><button className="tgChatRow" aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span className="adminSupportBadge"><UiIcon name="users"/></span><span><strong>{fa?'پیام‌های کاربران':'User messages'}</strong><small>{fa?'صندوق پیام‌های Admin':'Admin inbox'}</small></span>{unread>0&&<b className="unreadBadge">{unread}</b>}<span aria-hidden="true">{open?'⌃':'⌄'}</span></button>{open&&<div className="adminSupportThreads">{threads.length?threads.map(thread=><button key={thread.id} className="tgChatRow" onClick={()=>onOpen(thread.id)}><span><strong dir="auto">{thread.title}</strong><small dir="auto">{thread.lastMessagePreview}</small></span>{Boolean(thread.unreadCount)&&<b className="unreadBadge">{thread.unreadCount}</b>}</button>):<p>{fa?'هنوز پیامی نرسیده.':'No messages yet.'}</p>}</div>}</div>;
}
