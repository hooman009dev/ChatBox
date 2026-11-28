"use client";
import {useLayoutEffect,useRef,type RefObject,type MutableRefObject} from 'react';
type Position={anchor:string;around:string;offset:number;top:number;bottom:boolean};
const key=(user:string,chat:string)=>'chatbox-scroll-v1:'+user+':'+chat;
// Account-scoped anchors survive navigation, refresh and a new app process.
const positions=new Map<string,Position>();
export function readChatScroll(user:string,chat:string):Position|null {
 const saved=positions.get(key(user,chat));if(saved)return saved;
 try{const value=JSON.parse(localStorage.getItem(key(user,chat))||'null');
  if(value&&typeof value.anchor==='string'&&typeof value.around==='string'&&Number.isFinite(value.offset)&&Number.isFinite(value.top)&&typeof value.bottom==='boolean'){positions.set(key(user,chat),value);return value;}
 }catch{}return null;
}
export function forgetChatScroll(user:string,chat:string){positions.delete(key(user,chat));try{localStorage.removeItem(key(user,chat));}catch{}}
export function useChatScroll(user:string,chat:string,wrap:RefObject<HTMLDivElement>,stick:MutableRefObject<boolean>,revision:unknown,visible=true){
 const pending=useRef<Position|null>(null),ready=useRef(false),restoring=useRef(false);
 useLayoutEffect(()=>{
  if(!visible)return;
  pending.current=user&&chat?(readChatScroll(user,chat)||{anchor:'',around:'',offset:0,top:0,bottom:true}):null;ready.current=false;
  stick.current=!pending.current||pending.current.bottom;
 },[user,chat,stick,visible]);
 useLayoutEffect(()=>{
  const node=wrap.current;if(!visible||!node||!user||!chat)return;
  let frame=0,settle=0;
  const rows=()=>Array.from(node.querySelectorAll<HTMLElement>('[data-message-id]')).filter(row=>row.dataset.chatId===chat);
  const restore=()=>{
   const saved=pending.current;if(!saved)return;
   const entries=rows();if(!entries.length)return;
   const anchor=entries.find(row=>row.dataset.messageId===saved.anchor)||entries.find(row=>row.dataset.messageId===saved.around);
   if(!anchor&&!saved.bottom)return;
   restoring.current=true;
   if(saved.bottom)node.scrollTop=node.scrollHeight;
   else node.scrollTop+=anchor!.getBoundingClientRect().top-node.getBoundingClientRect().top-saved.offset;
   ready.current=true;stick.current=saved.bottom;
   cancelAnimationFrame(settle);settle=requestAnimationFrame(()=>{restoring.current=false;});
  };
  const save=()=>{
   if(restoring.current||(!ready.current&&pending.current))return;
   const entries=rows(),top=node.getBoundingClientRect().top;
   const anchor=entries.find(row=>row.getBoundingClientRect().bottom>top);if(!anchor)return;
   const around=anchor.dataset.messageId!.startsWith('call:')?entries.find(row=>!row.dataset.messageId!.startsWith('call:')&&row.getBoundingClientRect().bottom>top)||entries.filter(row=>!row.dataset.messageId!.startsWith('call:')).pop():anchor;
   const position:Position={anchor:anchor.dataset.messageId!,around:around?.dataset.messageId||'',offset:anchor.getBoundingClientRect().top-top,top:node.scrollTop,bottom:node.scrollHeight-node.scrollTop-node.clientHeight<12};
   positions.set(key(user,chat),position);try{localStorage.setItem(key(user,chat),JSON.stringify(position));}catch{}
  };
  const scroll=()=>{if(restoring.current)return;cancelAnimationFrame(frame);frame=requestAnimationFrame(save);};
  const interact=()=>{pending.current=null;restoring.current=false;ready.current=true;};
  restore();if(!pending.current)ready.current=true;
  const observer=new ResizeObserver(restore);if(node.firstElementChild)observer.observe(node.firstElementChild);
  node.addEventListener('scroll',scroll);for(const event of ['wheel','touchstart','pointerdown','keydown'])node.addEventListener(event,interact);
  const hide=()=>{if(!document.hidden)return;save();};document.addEventListener('visibilitychange',hide);window.addEventListener('pagehide',save);
  return()=>{save();cancelAnimationFrame(frame);cancelAnimationFrame(settle);observer.disconnect();node.removeEventListener('scroll',scroll);for(const event of ['wheel','touchstart','pointerdown','keydown'])node.removeEventListener(event,interact);document.removeEventListener('visibilitychange',hide);window.removeEventListener('pagehide',save);};
 },[user,chat,wrap,stick,revision,visible]);
 return {pending,restoring};
}
