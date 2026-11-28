"use client";
import { qualityLabel } from "./ui-labels";
import { CUP_DOTS, CUP_OUTLINE } from "./cuptalk-geometry";

import { useCallback, useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { QualityPreference } from "./quality-policy";

type Quality = import("./quality-policy").RenderTier;
const POINTER_SURFACES = ".settingsPageItem, .settingsTiltBtn, .settingsQualityCard, .settingsThemeOption, .settingsProfile, .settingsBlock, .workspaceEmpty, .appSettingsList > button, .myAccountCard, .privacySessionCard, .privacyAlertCard";

export function useWorkspacePointerEffects(quality: Quality, page: string) {
  const active = useRef(new Set<HTMLElement>());
  const frame = useRef(0);
  const pending = useRef<{ x:number; y:number; target:Element|null; host:HTMLElement } | null>(null);
  const lastFrame = useRef(0);
  const clear = useCallback(() => {
    active.current.forEach(node => { delete node.dataset.cursorActive; });
    active.current.clear();
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    pending.current = null;
  }, []);
  useEffect(() => { clear(); return clear; }, [quality, page, clear]);
  function move(event: MouseEvent<HTMLElement>) {
    if (quality !== "high" && quality !== "ultra" || window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) { clear(); return; }
    pending.current = { x:event.clientX,y:event.clientY,target:event.target instanceof Element ? event.target : null,host:event.currentTarget };
    if (frame.current) return;
    const paint = (now:number) => {
      if (quality !== "ultra" && now - lastFrame.current < 32) { frame.current = requestAnimationFrame(paint); return; }
      frame.current = 0; lastFrame.current = now;
      const point = pending.current;
      if (!point || document.hidden) return;
      const clientX = point.x, clientY = point.y;
    const next = new Set<HTMLElement>();
    const target = point.target;
    const node = target?.closest<HTMLElement>(".floatingSettingsPanel") ?? target?.closest<HTMLElement>(".settingsProfile, .profileEditor > .settingsBlock, .myAccountCard") ?? target?.closest<HTMLElement>(POINTER_SURFACES);
    if (node && point.host.contains(node)) {
      const bounds = node.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (clientX - bounds.left) / bounds.width));
      const y = Math.max(0, Math.min(1, (clientY - bounds.top) / bounds.height));
      node.dataset.cursorSurface = "true";
      node.dataset.cursorActive = "true";
      if (quality === "ultra") node.style.setProperty("--cursor-radius", getComputedStyle(node).borderTopLeftRadius);
      node.style.setProperty("--cursor-x", `${clientX - bounds.left}px`);
      node.style.setProperty("--cursor-y", `${clientY - bounds.top}px`);
      node.style.setProperty("--cursor-rx", `${(.5 - y) * 3}deg`);
      node.style.setProperty("--cursor-ry", `${(x - .5) * 4}deg`);
      next.add(node);
    }
    active.current.forEach(previous => { if (!next.has(previous)) delete previous.dataset.cursorActive; });
    active.current = next;
    };
    frame.current = requestAnimationFrame(paint);
  }
  return { onMouseMoveCapture: move, onMouseLeave: clear };
}

/** The same source artwork and alpha silhouette as the favicon, recolored only. */
export function BrandMark({ colors, original = false,crisp=false }: { colors: [string, string]; original?: boolean;crisp?:boolean }) {
  const id = useId().replace(/:/g, "");
  const rgb = (hex: string) => [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
  const first = rgb(colors[0]).map(value => Math.min(1, value * .65 + .35));
  const second = rgb(colors[1]).map(value => Math.min(1, value * .65 + .35));
  if(crisp){const hex=(values:number[])=>'#'+values.map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');return <svg className="chatboxMark" viewBox="0 0 1080 1080" aria-hidden="true"><defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop stopColor={hex(first)}/><stop offset="1" stopColor={hex(second)}/></linearGradient></defs><g fill={`url(#${id})`}><path d={CUP_OUTLINE} fill="none" stroke={`url(#${id})`} strokeWidth="61" strokeLinecap="round" strokeLinejoin="round"/>{CUP_DOTS.map(dot=><circle key={dot.x} cx={dot.x} cy={dot.y} r={dot.r}/>)}</g></svg>;}
  return <svg className="chatboxMark" viewBox="0 0 1080 1080" aria-hidden="true">
    <defs><filter id={id} colorInterpolationFilters="sRGB">
      {/* Original blue/cyan vs magenta channels select the two target colors.
          Luminous target colors retain the original geometry and alpha. */}
      <feColorMatrix type="matrix" values={`${first[0] - second[0]} 0 ${second[0]} 0 0 ${first[1] - second[1]} 0 ${second[1]} 0 0 ${first[2] - second[2]} 0 ${second[2]} 0 0 0 0 0 1 0`} />
    </filter></defs>
    <image href="/icons/cuptalk-mark.png" width="1080" height="1080" filter={original ? undefined : `url(#${id})`} />
  </svg>;
}

export function QualitySelector({ value, onChange, fa = false }: { value: QualityPreference; onChange: (quality: QualityPreference) => void; fa?: boolean }) {
  const [preview, setPreview] = useState<QualityPreference | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const options: QualityPreference[] = ["auto", "low", "medium", "high", "ultra"];
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  function show(quality: QualityPreference) {
    if (timer.current) clearTimeout(timer.current);
    setPreview(quality);
    timer.current = setTimeout(() => setPreview(null), 4500);
  }
  return <div className="settingsQualityRail" role="radiogroup" aria-label="Render quality">
    <div className="settingsQualityLine" aria-hidden="true" />
    <span className={`qualityGlass ${preview ? "visible" : ""}`} data-preview={preview ?? "idle"}
      style={{ "--quality-slot": options.indexOf(preview ?? value) } as CSSProperties} aria-hidden="true" />
    {options.map(quality => <button key={quality} type="button" role="radio" aria-checked={value === quality}
      className={`settingsQualityStep ${value === quality ? "active" : ""}`}
      onMouseEnter={() => show(quality)} onFocus={() => show(quality)}
      onClick={() => { onChange(quality); show(quality); }}>
      <span className="settingsQualityDot" /><span className="settingsQualityLabel">{quality === "auto" ? (fa ? "خودکار" : "Automatic") : qualityLabel(quality,fa)}</span>
    </button>)}
  </div>;
}
