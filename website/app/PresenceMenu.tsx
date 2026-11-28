"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {FloatingMenu} from './FloatingMenu';
import {Chevron} from './Chevron';
import type { PresenceMode } from "@/lib/types";

export function PresenceIcon({ mode }: { mode: PresenceMode }) {
  return <svg className={`presenceGlyph ${mode}`} viewBox="0 0 24 24" aria-hidden="true">
    {mode === "away" ? <path d="M19.8 15.6A8.4 8.4 0 0 1 8.4 4.2a8.6 8.6 0 1 0 11.4 11.4Z" /> : mode === "busy" ? <><circle cx="12" cy="12" r="9" /><path className="presenceCutout" d="M7 12h10" /></> : mode === "offline" ? <><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="3" /><circle cx="12" cy="12" r="3" /></> : <><circle cx="12" cy="12" r="8" /><circle className="presenceHighlight" cx="9" cy="8" r="2" /></>}
  </svg>;
}
export function PresenceMenu({ value, onChange, labels, fa }: { value: PresenceMode; onChange: (mode: PresenceMode) => Promise<void>; labels: Record<PresenceMode, string>; fa: boolean }) {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const button=useRef<HTMLButtonElement>(null),close=useCallback(()=>setOpen(false),[]);
  useEffect(() => {
    if (!open) return;
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus(); } };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); };
  }, [open]);
  return <div className="presenceDropdown" ref={root} onKeyDown={e=>{if(!open)return;const menu=document.querySelector('.presenceDropdownOptions'),items=Array.from(menu?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[]),index=items.indexOf(document.activeElement as HTMLButtonElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?items.length-1:(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next]?.focus({preventScroll:true});}else if(e.key==='Tab'){close();button.current?.focus({preventScroll:true});}}}>
    <button ref={button} type="button" className="presenceCurrent" aria-expanded={open} aria-haspopup="menu" disabled={busy} onClick={() => setOpen(!open)}><PresenceIcon mode={value} />{labels[value]}<Chevron open={open}/></button>
    {open && <FloatingMenu anchor={button} className="presenceDropdownOptions" role="menu" label={fa ? "وضعیت حضور" : "Presence status"} onOutside={close}>{(["online", "busy", "away", "offline"] as PresenceMode[]).filter(mode => mode !== value).map(mode => <button type="button" role="menuitem" disabled={busy} key={mode} onClick={async () => { setBusy(true); setError(""); try { await onChange(mode); setOpen(false); button.current?.focus({preventScroll:true}); } catch (error) { setError(error instanceof Error ? error.message : "Unable to update status"); } finally { setBusy(false); } }}><PresenceIcon mode={mode} />{labels[mode]}</button>)}</FloatingMenu>}
    {error && <small className="presenceMenuError" role="alert">{error}</small>}
  </div>;
}
