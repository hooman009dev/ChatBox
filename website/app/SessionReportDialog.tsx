"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Props = {
  fa: boolean;
  theme: string;
  quality: string;
  busy: boolean;
  canReport: boolean;
  mode: "signout" | "report";
  rememberChoice: boolean;
  onRememberChange: (remember: boolean) => void;
  onChoose: (choice: "signout" | "report") => void;
  onClose: () => void;
};

export function SessionReportDialog({ fa, theme, quality, busy, canReport, mode, rememberChoice, onRememberChange, onChoose, onClose }: Props) {
  const [mounted, setMounted] = useState(false);
  const panel = useRef<HTMLElement>(null);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); previous?.focus(); };
  }, [mounted, busy, onClose]);

  function moveGlow(event: React.MouseEvent<HTMLElement>) {
    const node = event.currentTarget;
    if (quality !== "ultra" || window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches) {
      node.style.setProperty("--mx", "0.5"); node.style.setProperty("--my", "0.5");
      node.style.setProperty("--rx", "0deg"); node.style.setProperty("--ry", "0deg");
      return;
    }
    const rect = node.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
    node.style.setProperty("--mx", String(x)); node.style.setProperty("--my", String(y));
    node.style.setProperty("--rx", `${(0.5 - y) * 3}deg`); node.style.setProperty("--ry", `${(x - 0.5) * 4}deg`);
  }
  function resetGlow(event: React.MouseEvent<HTMLElement>) {
    const node = event.currentTarget;
    node.style.setProperty("--mx", "0.5"); node.style.setProperty("--my", "0.5");
    node.style.setProperty("--rx", "0deg"); node.style.setProperty("--ry", "0deg");
  }

  if (!mounted) return null;
  return createPortal(
    <div className="sessionReportBack" data-color-theme={theme} data-render-quality={quality} role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose(); }}>
      <div className="sessionReportStage">
        <section ref={panel} tabIndex={-1} className="actionModal sessionReportDialog" data-render-quality={quality} role="alertdialog" aria-modal="true" aria-labelledby="sessionReportTitle" aria-describedby="sessionReportDescription" dir={fa ? "rtl" : "ltr"} onMouseMove={moveGlow} onMouseLeave={resetGlow} onClick={event => event.stopPropagation()} onKeyDown={event => {
          if (event.key !== "Tab") return;
          const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled),input:not(:disabled)")];
          const first = items[0], last = items[items.length - 1];
          if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last?.focus(); }
          else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
        }}>
          <button type="button" className="iconCircle sessionReportClose" aria-label={fa ? "بستن پنجره" : "Close dialog"} disabled={busy} onClick={onClose}>×</button>
          <div className="sessionReportEyebrow">{fa ? (mode === "report" ? "گزارش دستگاه" : "خروج از نشست") : (mode === "report" ? "REPORT DEVICE" : "SIGN OUT")}</div>
          <h2 id="sessionReportTitle">{fa ? (mode === "report" ? "این دستگاه را گزارش می‌کنی؟" : "با این نشست چه کار کنیم؟") : (mode === "report" ? "Report this device?" : "What would you like to do?")}</h2>
          <p id="sessionReportDescription">{fa ? (mode === "report" ? "این نشست بسته می‌شه و ورود این دستگاه فقط به همین حساب مسدود می‌شه. از «دستگاه‌های گزارش‌شده» می‌تونی دوباره بهش اجازهٔ ورود بدی." : "اگه این دستگاه مال تو نیست، می‌تونی گزارشش کنی تا دوباره وارد حسابت نشه؛ یا فقط همین نشست رو ببندی.") : (mode === "report" ? "This session will close and this device will be blocked only from your account. You can restore access in Reported devices." : "Sign out this session only, or sign out and report its device so it can’t sign in again.")}</p>
          {mode === "signout"&&<label className="sessionReportRemember"><input type="checkbox" checked={rememberChoice} onChange={event => onRememberChange(event.target.checked)} disabled={busy}/><span>{fa ? "این انتخاب را به خاطر بسپار و دوباره نپرس" : "Remember my choice and don’t ask again"}</span></label>}
          <footer>
            {mode === "signout"&&<button type="button" className="secondaryBtn" disabled={busy} onClick={() => onChoose("signout")}>{busy ? (fa ? "در حال انجام…" : "Working…") : (fa ? "فقط خروج" : "Sign out only")}</button>}
            <button type="button" className="primaryBtn dangerBtn" disabled={busy||!canReport} onClick={() => onChoose("report")}>{busy ? (fa ? "در حال انجام…" : "Working…") : (fa ? (mode === "report" ? "گزارش دستگاه و خروج" : "خروج و گزارش دستگاه") : (mode === "report" ? "Report device and sign out" : "Sign out and report"))}</button>
          </footer>
        </section>
        <img className="sessionReportMascot" src="/onboarding/police.png" alt="" />
      </div>
    </div>,
    document.body,
  );
}
