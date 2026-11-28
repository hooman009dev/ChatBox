"use client";
import {createPortal} from 'react-dom';
import {useEffect} from 'react';
export type EndedCall={id:string;chatId:string;name:string;avatar?:string;seconds:number;outcome?:'busy'|'no-answer'|'connection-timeout'|'declined'|'cancelled';endPending?:boolean};
export function CallEnded({call,fa,theme,onClose}:{call:EndedCall;fa:boolean;theme:string;onClose:()=>void}){
 useEffect(()=>{const close=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[onClose]);
 const label=call.outcome==='busy'?(fa?'کاربر مشغول تماس است':'User is busy'):call.outcome==='no-answer'?(fa?'پاسخی دریافت نشد':'No answer'):call.outcome==='declined'?(fa?'تماس رد شد':'Call declined'):call.outcome==='cancelled'?(fa?'تماس لغو شد':'Call cancelled'):call.outcome==='connection-timeout'?(fa?'اتصال تماس برقرار نشد':'Call connection failed'):(fa?'تماس قطع شد':'Call ended');
 return createPortal(<div className="callEndedBack" data-color-theme={theme}><section className="callEnded callEndedSimple" role="dialog" aria-modal="true" aria-label={fa?'تماس پایان یافت':'Call ended'}><button className="callEndedClose" autoFocus onClick={onClose}>{label}</button></section></div>,document.body);
}
