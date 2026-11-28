"use client";
import {useEffect,useRef,useState} from "react";
import {uiLabel} from "./ui-labels";
import {BrandedVideo} from "./BrandedVideo";
import {CaptionEmojiPopover} from "./CaptionEmojiPopover";
import { MessageEditor, type MessageEditorHandle } from "./MessageEditor";
export type UploadOptions={forceFile:boolean;originalQuality:boolean;caption:string};
export function UploadComposer({files,asDocument,fa,onClose,onSend}:{files:File[];asDocument:boolean;fa:boolean;onClose:()=>void;onSend:(files:File[],options:UploadOptions)=>Promise<void>}){
  const documentMode=asDocument||files.every(file=>!file.type.startsWith('image/')&&!file.type.startsWith('video/'));
  const [original,setOriginal]=useState(false),[caption,setCaption]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[emoji,setEmoji]=useState(false);
  const [previewFailed,setPreviewFailed]=useState<Record<number,boolean>>({});
  const submitted=useRef(false);
  const panel=useRef<HTMLElement>(null);
  const captionEditor=useRef<MessageEditorHandle>(null);
  const emojiAnchor=useRef<HTMLButtonElement>(null);
  useEffect(()=>{const previous=document.activeElement as HTMLElement|null;panel.current?.focus();return()=>previous?.focus();},[]);
  const [urls,setUrls]=useState<string[]>([]);
  useEffect(()=>{const next=files.map(f=>URL.createObjectURL(f));setUrls(next);return()=>next.forEach(URL.revokeObjectURL);},[files]);
  const keep=original||documentMode;
  const originalBytes=files.reduce((sum,file)=>sum+file.size,0);
  const size=(n:number)=>n>=1024*1024?`${(n/1024/1024).toFixed(2)} MB`:`${Math.max(1,Math.round(n/1024))} KB`;
  async function send(){
    if(submitted.current)return;
    submitted.current=true;
    setBusy(true);
    try{await onSend(files,{forceFile:documentMode,originalQuality:keep,caption:caption.trim()});}
    catch(error){
      submitted.current=false;
      setError(error instanceof Error?uiLabel(error.message,fa):"Cannot send");
      setBusy(false);
    }
  }
  return <div className="uploadComposeBack" onClick={()=>{if(!busy)onClose();}}><section ref={panel} tabIndex={-1} className="uploadComposeModal upgradedUpload" role="dialog" aria-modal="true" aria-label={fa?"آماده‌سازی ارسال":"Prepare upload"} dir={fa?"rtl":"ltr"} onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'&&!busy)onClose();if(e.key==='Tab'){const nodes=[...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),[contenteditable=true]')];const first=nodes[0],last=nodes[nodes.length-1];if(e.shiftKey&&(document.activeElement===first||document.activeElement===panel.current)){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}}}>
    <header><h3>{fa?"آماده‌سازی ارسال":"Prepare upload"}{files.length>1?` · ${files.length}`:""}</h3><button className="iconCircle" aria-label={fa?"بستن آماده‌سازی":"Close upload prompt"} onClick={onClose} disabled={busy}>×</button></header>
    <div className={`uploadPreviewGrid ${files.length===1?"single":""}`}>{files.map((file,i)=><div key={i} className="uploadPreviewItem">{!documentMode&&file.type.startsWith('image/')&&!previewFailed[i]&&urls[i]?<img src={urls[i]} alt="" onError={()=>setPreviewFailed(old=>({...old,[i]:true}))}/>:!documentMode&&file.type.startsWith('video/')?<BrandedVideo src={urls[i]} controls playsInline preload="metadata"/>:<div className="uploadDocumentPreview"><span>↥</span><strong dir="auto">{file.name}</strong>{previewFailed[i]&&<small>{fa?'پیش‌نمایش آماده نیست؛ فایل اصلی قابل ارساله.':'Preview unavailable; the original file can be sent.'}</small>}</div>}</div>)}</div>
    {!documentMode&&<div className="uploadQualityOptions"><label><input type="checkbox" checked={original} disabled={busy} onChange={e=>setOriginal(e.target.checked)}/><span>{fa?"ارسال با کیفیت اصلی (بدون فشرده‌سازی)":"Send original quality (no compression)"}</span></label></div>}

    <div className="uploadCompressionSummary">
      <div><span>{fa?"حجم اصلی":"Original size"}</span><strong dir="ltr">{size(originalBytes)}</strong></div>
    </div>
    <div className="uploadComposeField"><span>{fa?"کپشن":"Caption"}</span><MessageEditor ref={captionEditor} value={caption} onChange={setCaption} onSend={send} onFocus={()=>setEmoji(false)} placeholder={fa?"کپشن":"Caption"} disabled={busy} maxLength={1200}/></div><button ref={emojiAnchor} className="uploadCaptionEmoji iconCircle" aria-label={fa?"ایموجی کپشن":"Caption emoji"} aria-expanded={emoji} onClick={()=>setEmoji(v=>!v)}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M8 14c2 3 6 3 8 0M8 9h.01M16 9h.01"/></svg></button>
    {emoji&&<CaptionEmojiPopover fa={fa} anchor={emojiAnchor.current} onClose={()=>setEmoji(false)} onSelect={e=>{captionEditor.current?.insert(e);setEmoji(false);}}/>}
    {error&&<p role="alert">{error}</p>}<footer><button className="secondaryBtn" disabled={busy} onClick={onClose}>{fa?"لغو":"Cancel"}</button><button className="uploadComposeSendBtn" onClick={send} disabled={busy}>{busy?(fa?"در حال ارسال…":"Sending…"):fa?"ارسال":"Send"}</button></footer>
  </section></div>;
}
