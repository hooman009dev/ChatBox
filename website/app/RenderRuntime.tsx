"use client";
import { useEffect } from "react";
import { advanceQualityRamp, boundedQuality, frameTier, initialQualityRamp, deviceTier, parseQuality, QUALITY_KEY, type RenderTier } from "./quality-policy";

/** One owner for auth, intro and workspace. Never observe our own DOM effects. */
export function RenderRuntime() {
  useEffect(() => {
    const root = document.documentElement;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const hints = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    let ramp = initialQualityRamp(), raf = 0, timer = 0, disposed = false;
    let preference = parseQuality(null);
    const readPreference = () => { try { preference = parseQuality(localStorage.getItem(QUALITY_KEY)); } catch {} };
    let recommended=deviceTier({cores:navigator.hardwareConcurrency,memory:hints.deviceMemory,reducedMotion:motion.matches,saveData:hints.connection?.saveData}),measured=false;
    const publish = () => {
      root.dataset.renderRecommendation=recommended;root.dataset.renderMeasured=String(measured);
      // The short intro uses measured frame pacing without accelerating the workspace ramp.
      root.dataset.renderIntroTier=preference!=="auto"?preference:measured&&!memoryPressure()&&performance.now()>=ramp.cooldownUntil?recommended:"low";
      const effective = boundedQuality(preference, ramp.tier);
      if (root.dataset.renderQuality !== effective) root.dataset.renderQuality = effective;
      if (root.dataset.renderSafeTier !== ramp.tier || root.dataset.lastRecommendation!==recommended || root.dataset.lastMeasured!==String(measured)) {
        root.dataset.lastRecommendation=recommended;root.dataset.lastMeasured=String(measured);
        root.dataset.renderSafeTier = ramp.tier;
        window.dispatchEvent(new CustomEvent("chatbox:render-budget", { detail: ramp.tier }));
      }
    };
    const ceiling = (): RenderTier => deviceTier({cores:navigator.hardwareConcurrency,memory:hints.deviceMemory,reducedMotion:motion.matches,saveData:hints.connection?.saveData});
    const memoryPressure = () => {
      const memory = (performance as Performance & { memory?: { usedJSHeapSize: number; jsHeapSizeLimit: number } }).memory;
      return Boolean(memory && memory.jsHeapSizeLimit > 0 && memory.usedJSHeapSize / memory.jsHeapSizeLimit > .8);
    };
    function sample() {
      if (disposed || document.hidden || preference !== "auto") return;
      const samples: number[] = [];
      let previous = 0, started = 0;
      const frame = (now: number) => {
        if (disposed || document.hidden || preference !== "auto") return;
        if (!started) started = now;
        if (previous) {
          const gap = now - previous;
          samples.push(gap);
          if (gap > 180 || memoryPressure()) { ramp = advanceQualityRamp(ramp, "low", now, true); publish(); }
        }
        previous = now;
        if ((samples.length < 60 || now - started < 1000) && now - started < 2500) { raf = requestAnimationFrame(frame); return; }
        const observed = samples.length < 45 ? "low" : frameTier(samples, ceiling());
        recommended=memoryPressure()?"low":observed;measured=true;
        ramp = advanceQualityRamp(ramp, observed, now, memoryPressure());
        publish();
        timer = window.setTimeout(sample, ramp.tier === "ultra" ? 5000 : 1200);
      };
      raf = requestAnimationFrame(frame);
    }
    const restart = () => {
      cancelAnimationFrame(raf); clearTimeout(timer);
      const paused = String(document.hidden);
      if (root.dataset.effectsPaused !== paused) root.dataset.effectsPaused = paused;
      if (!document.hidden && preference === "auto") timer = window.setTimeout(sample, 350);
    };
    const preferenceChanged = () => {
      const previous = preference;
      readPreference();
      // Only automatic mode warms up through measured tiers. Manual choices
      // take effect immediately and never participate in pressure scaling.
      if (previous !== preference) { if (preference === "auto") ramp = initialQualityRamp(); restart(); }
      publish();
    };
    const motionChanged = () => { ramp = initialQualityRamp(); publish(); restart(); };
    readPreference(); publish(); restart();
    document.addEventListener("visibilitychange", restart);
    window.addEventListener("storage", preferenceChanged);
    window.addEventListener("chatbox:quality-preference", preferenceChanged);
    motion.addEventListener("change", motionChanged);
    return () => {
      disposed = true; cancelAnimationFrame(raf); clearTimeout(timer);
      document.removeEventListener("visibilitychange", restart);
      window.removeEventListener("storage", preferenceChanged);
      window.removeEventListener("chatbox:quality-preference", preferenceChanged);
      motion.removeEventListener("change", motionChanged);
    };
  }, []);
  return null;
}
