"use client";
import {useEffect,useState,type HTMLAttributes} from 'react';
import type {CallHistoryItem} from '../lib/types';
import {callOutcome,callOutcomeLabel,callDuration} from '../lib/call-history';
import {CallIcon} from './CallIcon';
export function CallHistoryCard({call,mine,fa,selected=false,selecting=false,onSelect,rowProps}:{call:CallHistoryItem;mine:boolean;fa:boolean;selected?:boolean;selecting?:boolean;onSelect:()=>void;rowProps:HTMLAttributes<HTMLDivElement>}){
 const [now,setNow]=useState(Date.now());useEffect(()=>{if(call.status!=='active'||!call.connectedAt)return;setNow(Date.now());const timer=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[call.status,call.connectedAt]);
 const connected=Boolean(call.connectedAt),seconds=call.connectedAt?Math.max(0,Math.floor(((call.status==='ended'?Date.parse(call.updatedAt):now)-Date.parse(call.connectedAt))/1000)):0;
 const outcome=call.outcome||callOutcome(call),duration=callDuration(seconds,fa);
 const missed=call.status==='ended'&&!connected;
 const label=callOutcomeLabel(outcome,fa);
 const direction=fa?(mine?'تماس خروجی':'تماس ورودی'):(mine?'Outgoing call':'Incoming call');
 return <div className={`msgRow ${mine?'out':'in'} callHistoryRow ${selecting?'selectMode':''} ${selected?'selected':''}`} data-call-id={call.id} data-message-id={'call:'+call.id} data-chat-id={call.chatId} {...rowProps}>
  <article dir={fa?'rtl':'ltr'} className={`msgBubble ${mine?'out':'in'} callHistoryCard ${missed?'missed':''} ${selected?'selected':''}`} aria-label={`${direction} · ${label}${connected?' · '+duration:''}`} title={label} onContextMenu={e=>e.preventDefault()}>
   <span className="callHistoryBadge"><CallIcon name={missed?'phoneOff':call.mediaIntent==='video'?'video':'phone'}/></span>
   <span className="callHistoryCopy"><strong>{label}{call.status==='active'&&<i className="callHistoryLive" aria-label={label}/>}</strong><span className="callHistoryDetails">{connected&&<span className="callHistoryDuration" aria-label={fa?'مدت تماس':'Call duration'}>{duration}</span>}<span className="callHistoryTime"><svg className={`callDirection ${mine?'':'incoming'}`} viewBox="0 0 24 24" aria-label={direction}><path d="M5 19 19 5M7 5h12v12" fill="none" stroke="currentColor" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/></svg><time dateTime={call.createdAt} aria-label={fa?'ساعت تماس':'Call time'}>{new Date(call.createdAt).toLocaleTimeString(fa?'fa-IR':'en-GB',{hour:'2-digit',minute:'2-digit',hour12:false})}</time></span></span></span>
  </article>
  {selecting&&<button type="button" className={`msgSelectSlot ${selected?'selected':''}`} aria-label={selected?'Deselect message':'Select message'} aria-pressed={selected} onClick={e=>{e.preventDefault();e.stopPropagation();onSelect();}}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4 4L19 7.5" fill="none" stroke="currentColor" strokeWidth="2"/></svg></button>}
 </div>;
}
