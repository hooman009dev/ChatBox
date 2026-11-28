"use client";
import {useEffect,useRef,useState} from "react";
import type {UnsavedDecision} from "./unsaved-changes";

export function UnsavedChangesDialog({fa,busy,error,onDecision,onClose}:{fa:boolean;busy:boolean;error:string;onDecision:(decision:UnsavedDecision,remember:boolean)=>void;onClose:()=>void}) {
  const [remember,setRemember]=useState(false);
  const dialog=useRef<HTMLElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const busyRef=useRef(busy);busyRef.current=busy;
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    dialog.current?.querySelector<HTMLButtonElement>('button')?.focus();
    const key=(event:KeyboardEvent)=>{
      if(event.key==="Escape"){event.preventDefault();if(!busyRef.current)closeRef.current();}
      if(event.key!=="Tab")return;
      const controls=[...dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)')??[]];
      const index=controls.indexOf(document.activeElement as HTMLElement);
      if(!controls.length){event.preventDefault();return;}
      if(event.shiftKey&&index<=0){event.preventDefault();controls.at(-1)?.focus();}
      else if(!event.shiftKey&&(index<0||index===controls.length-1)){event.preventDefault();controls[0].focus();}
    };
    window.addEventListener('keydown',key,true);
    return()=>{window.removeEventListener('keydown',key,true);previous?.isConnected&&previous.focus({preventScroll:true});};
  },[]);
  return <div className="unsavedChangesBack" onClick={()=>{if(!busy)onClose();}}>
    <section ref={dialog} className="unsavedChangesDialog" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" aria-describedby="unsaved-description" dir={fa?"rtl":"ltr"} onClick={event=>event.stopPropagation()}>
      <button className="iconCircle unsavedClose" disabled={busy} aria-label={fa?"فعلاً همین‌جا بمان":"Stay here"} onClick={onClose}>×</button>
      <img className="unsavedMascot" src="/onboarding/save-reminder.webp" alt=""/>
      <h2 id="unsaved-title">{fa?"صبر کن! یادت رفت ذخیره کنی":"Wait! You haven’t saved yet"}</h2>
      <p id="unsaved-description">{fa?"تغییراتت هنوز ذخیره نشده. ذخیره‌شون کنم یا بی‌خیالشون بشیم؟":"Your changes haven’t been saved. Should I save them or leave them behind?"}</p>
      <label className="unsavedRemember"><input type="checkbox" checked={remember} disabled={busy} onChange={event=>setRemember(event.target.checked)}/><span>{fa?"انتخابم را برای دفعات بعد یادآوری کن":"Remember my choice next time"}</span></label>
      {error&&<p className="unsavedError" role="alert">{error}</p>}
      <footer><button className="secondaryBtn" disabled={busy} onClick={()=>onDecision("discard",remember)}>{fa?"بی‌خیال":"Discard"}</button><button className="primaryBtn" disabled={busy} onClick={()=>onDecision("save",remember)}>{busy?(fa?"در حال ذخیره…":"Saving…"):(fa?"ذخیره و ادامه":"Save and continue")}</button></footer>
    </section>
  </div>;
}
