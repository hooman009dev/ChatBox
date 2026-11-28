"use client";
import { qualityLabel } from "./ui-labels";

import { useCallback, useEffect, useRef, useState } from "react";
import { boundedQuality, needsQualityWarning, parseQuality, QUALITY_KEY, TIERS, type QualityPreference, type RenderTier } from "./quality-policy";
import { UiIcon } from "./UiIcon";

const WELCOME_KEY = "chatbox_quality_guidance_v1";
export function useAdaptiveQuality(page: string) {
  const [preference, setPreference] = useState<QualityPreference>("auto");
  const [safeTier,setSafeTier]=useState<RenderTier>("low");
  const [recommended, setRecommended] = useState<RenderTier>("low");
  const [measuring,setMeasuring]=useState(true);
  const [ready, setReady] = useState(false);
  const [needsWelcome, setNeedsWelcome] = useState(false);
  const [dialog, setDialog] = useState<"welcome" | "warning" | null>(null);
  const [pending, setPending] = useState<RenderTier>("high");
  useEffect(() => {
    try {
      const saved = localStorage.getItem(QUALITY_KEY);
      setPreference(parseQuality(saved));
      setNeedsWelcome((!saved || saved === "auto") && localStorage.getItem(WELCOME_KEY) !== "seen");
    } catch { setNeedsWelcome(true); }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) { try { localStorage.setItem(QUALITY_KEY, preference); window.dispatchEvent(new Event("chatbox:quality-preference")); } catch { /* Optional storage. */ } }
  }, [preference, ready]);
  useEffect(() => {
    if (ready && needsWelcome && page === "appearance") setDialog("welcome");
    if (page !== "appearance") setDialog(null);
  }, [ready, needsWelcome, page]);
  useEffect(() => {
    const update = () => {
      const safe=document.documentElement.dataset.renderSafeTier;setSafeTier(TIERS.includes(safe as RenderTier)?safe as RenderTier:'low');
      setMeasuring(document.documentElement.dataset.renderMeasured!=='true');
      const tier = document.documentElement.dataset.renderRecommendation;
      setRecommended(TIERS.includes(tier as RenderTier) ? tier as RenderTier : "low");
    };
    update();
    window.addEventListener("chatbox:render-budget", update);
    return () => window.removeEventListener("chatbox:render-budget", update);
  }, []);
  const acknowledge = useCallback(() => {
    setNeedsWelcome(false); setDialog(null);
    try { localStorage.setItem(WELCOME_KEY, "seen"); } catch { /* Optional storage. */ }
  }, []);
  function choose(next: QualityPreference) {
    if (next !== "auto" && needsQualityWarning(next, recommended)) { setPending(next); setDialog("warning"); return; }
    apply(next);
  }
  function apply(next: QualityPreference) {
    setPreference(next); setNeedsWelcome(false);
    if (dialog) setDialog("welcome");
    try { localStorage.setItem(WELCOME_KEY, "seen"); } catch { /* Optional storage. */ }
  }
  return { preference, recommended, measuring, effective: boundedQuality(preference, safeTier),
    choose, dialog, pending, dismiss: acknowledge, open: () => setDialog("welcome"),
    accept: () => apply(pending),
    useRecommended: () => apply("auto") };
}

export function QualityGuidance({ model, fa }: { model: ReturnType<typeof useAdaptiveQuality>; fa: boolean }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!model.dialog) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => { previous?.focus(); };
  }, [model.dialog]);
  if (!model.dialog) return null;
  const warning = model.dialog === "warning";
  return <div className="qualityGuidanceBack" onClick={model.dismiss}>
    <section ref={panel} className="qualityGuidance" data-tier={model.effective} role="dialog" aria-modal="true" aria-labelledby="quality-guidance-title" onClick={event => event.stopPropagation()} onMouseMove={event => {
      if (model.effective !== "ultra" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width, y = (event.clientY - rect.top) / rect.height;
      event.currentTarget.style.setProperty("--guide-x", `${x * 100}%`); event.currentTarget.style.setProperty("--guide-y", `${y * 100}%`);
      event.currentTarget.style.setProperty("--guide-rx", `${(0.5 - y) * 5}deg`); event.currentTarget.style.setProperty("--guide-ry", `${(x - 0.5) * 5}deg`);
    }} onMouseLeave={event => { event.currentTarget.style.setProperty("--guide-rx", "0deg"); event.currentTarget.style.setProperty("--guide-ry", "0deg"); }} onKeyDown={event => {
      if (event.key === "Escape") model.dismiss();
      if (event.key === "Tab") {
        const buttons = panel.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
        if (!buttons?.length) return;
        const first = buttons[0], last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    }}>
      <header><UiIcon name="quality" /><h3 id="quality-guidance-title">{warning ? (fa ? "این کیفیت ممکن است سنگین باشد" : "This quality may be demanding") : (fa ? "چه کیفیت بصری‌ای می‌خواهی؟" : "Choose your visual quality")}</h3><button autoFocus className="iconCircle" aria-label={fa ? "بستن راهنمای کیفیت" : "Close quality guidance"} onClick={model.dismiss}><UiIcon name="close" /></button></header>
      <p className="qualityLiveDescription" aria-live="polite">{model.preference === "auto" ? (fa ? `خودکار: افکت‌ها با توان دستگاه هماهنگ می‌شوند. کیفیت فعلی: ${qualityLabel(model.effective,fa)}.` : `Automatic adapts effects to your device. Current quality: ${model.effective}.`) : model.preference === "low" ? (fa ? "کم: رابط سبک و ثابت، بدون نور موس یا حرکت‌های اضافی." : "Low: a light, steady interface without cursor light or extra motion.") : model.preference === "medium" ? (fa ? "متوسط: نور ملایم‌تر و حرکت‌های کوتاه برای تعادل سرعت و ظاهر." : "Medium: soft light and short transitions balance appearance and performance.") : model.preference === "ultra" ? (fa ? "اولترا: جلوه‌های کامل قبلی با شیشه، نور موس و حرکت‌های سنگین؛ مناسب دستگاه‌های قوی." : "Ultra: the original full glass, cursor lighting and demanding motion, for powerful devices.") : (fa ? "زیاد: نورهای آماده و حرکت‌های روان با پردازش سبک‌تر." : "High: pre-rendered lighting and smooth motion with lighter rendering.")}</p>
      <div className="qualityGuidanceOptions">{(["auto", ...TIERS] as QualityPreference[]).map(choice => <button key={choice} aria-pressed={model.preference === choice} onClick={() => model.choose(choice)}><UiIcon name={choice === "auto" ? "settings" : "quality"} /><strong>{choice === "auto" ? (fa ? "خودکار" : "Automatic") : qualityLabel(choice,fa)}</strong><small>{choice === "auto" ? (fa ? `پیشنهاد: ${qualityLabel(model.recommended,fa)}` : `Recommended: ${qualityLabel(model.recommended,fa)}`) : choice === "low" ? (fa ? "ساده و سبک" : "Essential effects") : choice === "medium" ? (fa ? "حرکت‌های کوتاه و نور ثابت" : "Short transitions, static light") : choice === "ultra" ? (fa ? "جلوه‌های کامل و سنگین قبلی" : "Original full effects") : (fa ? "نور و حرکت بهینه" : "Optimized light and motion")}</small></button>)}</div>
      {warning && <div className="qualityInlineWarning" role="alert"><p>{fa ? `انتخاب ${qualityLabel(model.pending??"",fa)} بالاتر از پیشنهاد دستگاه (${qualityLabel(model.recommended,fa)}) است و ممکن است کندتر باشد.` : `${qualityLabel(model.pending??"",fa)} is above your device recommendation (${qualityLabel(model.recommended,fa)}) and may be less smooth.`}</p><footer><button className="secondaryBtn" onClick={model.useRecommended}>{fa ? "کیفیت پیشنهادی" : "Use recommended quality"}</button><button className="primaryBtn warningBtn" onClick={model.accept}>{fa ? "همین کیفیت" : "Keep my choice"}</button></footer></div>}
      <small className="qualityEstimateNote">{fa ? "فقط حالت خودکار کیفیت رو کم‌کم بالا می‌بره و با عملکرد دستگاه تنظیم می‌کنه. انتخاب دستی مستقیم فعال می‌شه و ثابت می‌مونه." : "Only Automatic ramps up gradually and adapts to performance. Manual quality applies immediately and stays at your chosen level."}</small>
    </section>
  </div>;
}
