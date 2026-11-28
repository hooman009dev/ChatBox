"use client";
import { useEffect, useRef, useState } from "react";
import { AvatarImage } from "./AvatarImage";
import { createPortal } from "react-dom";
import { suggestedThemeAvatars, fullAvatarUrl, themeAvatarUrl } from "@/lib/theme-avatars";

const SUGGESTION_KEY='chatbox:avatar-suggestions:v1';
function previousSuggestions():string[]{
  try{const value=JSON.parse(sessionStorage.getItem(SUGGESTION_KEY)||'[]');return Array.isArray(value)&&value.length===5&&value.every(id=>typeof id==='string')?value:[];}catch{return [];}
}

export type AvatarDraft = { kind: "preset"; id: string } | { kind: "remove" } | { kind: "file"; file: File } | null;

export function AvatarEditor({ current, fa, draft, busy, error, onChange, onUpload, onClose, onSave }: {
  current: string; fa: boolean; draft: AvatarDraft; busy: boolean; error: string;
  onChange: (draft: AvatarDraft) => void; onUpload: () => void; onClose: () => void; onSave: () => void;
}) {
  const [filePreview, setFilePreview] = useState("");
  const [suggestions]=useState(()=>suggestedThemeAvatars(Math.random,previousSuggestions()));
  const panel = useRef<HTMLElement>(null);
  useEffect(()=>{try{sessionStorage.setItem(SUGGESTION_KEY,JSON.stringify(suggestions.map(item=>item.id)));}catch{/* A private/restricted browser still gets five suggestions. */}},[suggestions]);
  useEffect(() => {
    if (draft?.kind !== "file") { setFilePreview(""); return; }
    const url = URL.createObjectURL(draft.file); setFilePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [draft]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => previous?.focus();
  }, []);
  const preview = draft?.kind === "preset" ? themeAvatarUrl(draft.id) : draft?.kind === "remove" ? "" : draft?.kind === "file" ? filePreview : current;
  return createPortal(<div className="avatarEditorBack" onClick={() => { if (!busy) onClose(); }}>
    <section ref={panel} tabIndex={-1} className="avatarEditor" role="dialog" aria-modal="true" aria-labelledby="avatar-editor-title" dir={fa ? "rtl" : "ltr"} onClick={e => e.stopPropagation()} onKeyDown={e => {
      if (e.key === "Escape" && !busy) onClose();
      if (e.key === "Tab") {
        const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { e.preventDefault(); last?.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus(); }
      }
    }}>
      <header><button className="iconCircle" aria-label={fa ? "بستن ویرایش عکس" : "Close avatar editor"} disabled={busy} onClick={onClose}>×</button><h3 id="avatar-editor-title">{fa ? "ویرایش عکس پروفایل" : "Edit profile picture"}</h3><button className="iconCircle avatarEditorConfirm" aria-label={fa ? "تأیید عکس پروفایل" : "Confirm profile picture"} disabled={busy || !draft} onClick={onSave}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6"><path d="m4 12 5 5L20 6" /></svg></button></header>
      <div className="avatarEditorPreview"><AvatarImage src={preview} identity={current || "avatar-editor"} alt={fa ? "پیش‌نمایش عکس" : "Avatar preview"} /></div>
      <p className="avatarEditorHint">{fa ? "یک آواتار انتخاب کن؛ تغییرات با تیک بالا ذخیره می‌شوند." : "Choose an avatar. Save your changes with the checkmark above."}</p>
      <h4>{fa ? "آواتارهای آماده" : "Ready-made avatars"}</h4>
      <div className="avatarPresetGrid" role="radiogroup" aria-label={fa ? "آواتارهای آماده" : "Ready-made avatars"}>{suggestions.map(item => {
        const selected = draft?.kind === "preset" ? draft.id === item.id : !draft && current === themeAvatarUrl(item.id);
        return <button key={item.id} data-avatar-family={item.family} type="button" role="radio" aria-checked={selected} disabled={busy} className={selected ? "selected" : ""} onClick={() => onChange({ kind: "preset", id: item.id })}><img src={themeAvatarUrl(item.id)} alt="" width="72" height="72" /><span>{fa ? item.fa : item.label}</span>{selected && <b aria-hidden="true">✓</b>}</button>;
      })}</div>
      <div className="avatarEditorActions"><button className="primaryBtn" disabled={busy} onClick={onUpload}><span aria-hidden="true">↑</span>{fa ? "آپلود عکس" : "Upload photo"}</button><button className="dangerBtn" disabled={busy || !preview} onClick={() => onChange({ kind: "remove" })}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" /></svg>{fa ? "حذف عکس" : "Remove photo"}</button></div>
      {error && <p className="avatarEditorError" role="alert">{error}</p>}
      {busy && <p role="status">{fa ? "در حال ذخیره…" : "Saving…"}</p>}
    </section>
  </div>, document.querySelector(".tgShell") ?? document.body);
}

export function AvatarPreview({ src, title, children, status = "offline" }: { src?: string; title: string; children: React.ReactNode; status?: "online" | "offline" | "busy" | "away" | "none" }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close);
  }, [open]);
  return <><button type="button" className="avatarPreviewTrigger" aria-label={`View profile picture: ${title}`} disabled={!src} onClick={() => setOpen(true)}>{children}</button>{open && src && createPortal(<div className="avatarFullBack" role="dialog" aria-modal="true" aria-label={title} onClick={() => setOpen(false)}><button autoFocus className="iconCircle" aria-label="Close profile picture" onClick={() => setOpen(false)}>×</button><div className="avatarFullCircle" data-status={status === "none" ? "offline" : status} onClick={e => e.stopPropagation()}><AvatarImage src={fullAvatarUrl(src)} identity={title} alt={title} /></div></div>, document.body)}</>;
}
