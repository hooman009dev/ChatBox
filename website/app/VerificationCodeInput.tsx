"use client";
import {useId,useRef,useState} from 'react';
import './verification-code.css';
export function normalizeVerificationCode(value:string){return value.replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\D/g,'').slice(0,6);}
/** One semantic input keeps paste, password-manager autofill and screen readers reliable. */
export function VerificationCodeInput({value,onChange,fa=false,disabled=false,invalid=false,label}:{value:string;onChange:(value:string)=>void;fa?:boolean;disabled?:boolean;invalid?:boolean;label?:string}){
 const ref=useRef<HTMLInputElement>(null),id=useId();const [focused,setFocused]=useState(false),[cursor,setCursor]=useState(0);
 const active=Math.min(5,cursor);const update=(raw:string)=>{const next=normalizeVerificationCode(raw);onChange(next);setCursor(next.length);};
 return <div className="verificationCode" dir="ltr" data-focused={focused} data-invalid={invalid} data-disabled={disabled}>
 <div className="verificationCodeCells" aria-hidden="true">{Array.from({length:6},(_,index)=><span key={index} className="verificationCodeCell" data-active={focused&&index===active} data-filled={Boolean(value[index])}>{value[index]?(fa?'۰۱۲۳۴۵۶۷۸۹'[Number(value[index])]:value[index]):''}</span>)}</div>
 <input ref={ref} className="verificationCodeInput" id={id} aria-label={label||(fa?'کد تأیید شش‌رقمی':'Six-digit verification code')} aria-invalid={invalid||undefined} type="text" dir="ltr" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required disabled={disabled} value={value} onChange={e=>update(e.target.value)} onFocus={()=>{setFocused(true);setCursor(ref.current?.selectionStart??value.length);}} onBlur={()=>setFocused(false)} onSelect={()=>setCursor(ref.current?.selectionStart??value.length)} onClick={e=>{const box=e.currentTarget.getBoundingClientRect();const index=Math.min(value.length,Math.max(0,Math.floor((e.clientX-box.left)/box.width*6)));e.currentTarget.setSelectionRange(index,index);setCursor(index);}} onPaste={e=>{const next=normalizeVerificationCode(e.clipboardData.getData('text'));if(next){e.preventDefault();update(next);requestAnimationFrame(()=>ref.current?.setSelectionRange(next.length,next.length));}}}/>
 </div>;
}
