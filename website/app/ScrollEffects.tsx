"use client";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

type Geometry = { left: number; top: number; height: number; thumb: number; offset: number; max: number; value: number; high: boolean; low: boolean; primary: string; secondary: string; layer: number };
/** Enhance only already-visible vertical scrollbars. Native wheel/touch scrolling stays intact. */
export function ScrollEffects() {
  const [targets, setTargets] = useState<HTMLElement[]>([]);
  const identities = useRef(new WeakMap<HTMLElement, number>());
  const nextIdentity = useRef(0);
  useEffect(() => {
    let timer = 0;
    const scan = () => {
      timer = 0;
      if (document.hidden) return;
      if(innerWidth<=920||matchMedia("(pointer: coarse)").matches){setTargets([]);return;}
      const next = Array.from(document.body.querySelectorAll<HTMLElement>("*" )).filter(node => {
        if (node.matches(".tgMessages") || node.closest(".enhancedScroll,.brandIntro") || node.clientHeight === 0 || node.scrollHeight <= node.clientHeight + 2) return false;
        const css = getComputedStyle(node);
        if (!/(auto|scroll)/.test(css.overflowY) || css.scrollbarWidth === "none" || getComputedStyle(node, "::-webkit-scrollbar").width === "0px") return false;
        return node.getClientRects().length > 0;
      });
      next.forEach(node => { if (!identities.current.has(node)) identities.current.set(node, ++nextIdentity.current); });
      setTargets(previous => previous.length === next.length && previous.every((node, index) => node === next[index]) ? previous : next);
    };
    const schedule = () => { if (!timer) timer = window.setTimeout(scan, 250); };
    const observer = new MutationObserver(records => {
      if (records.some(record => !(record.target instanceof Element && record.target.closest(".enhancedScroll")))) schedule();
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["class", "data-render-quality", "data-color-theme", "dir"] });
    window.addEventListener("resize", schedule);
    document.addEventListener("visibilitychange", schedule);
    scan();
    return () => { observer.disconnect(); window.removeEventListener("resize", schedule); document.removeEventListener("visibilitychange", schedule); clearTimeout(timer); };
  }, []);
  return <>{targets.map(target => <ScrollbarEffect key={identities.current.get(target)} target={target} />)}</>;
}

function ScrollbarEffect({ target }: { target: HTMLElement }) {
  const [geometry, setGeometry] = useState<Geometry | null>(null);
  const [trails, setTrails] = useState<{ id: number; offset: number; height: number }[]>([]);
  const dragging = useRef<{ y: number; scroll: number } | null>(null);
  const scrollbarId = useId().replace(/:/g, "");
  const previous = useRef({ offset: 0, time: 0 }), sequence = useRef(0);
  useEffect(() => {
    let frame = 0;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    previous.current = { offset: 0, time: 0 }; setTrails([]);
    const generatedId = target.id ? "" : `enhanced-scroll-region-${scrollbarId}`;
    if (generatedId) target.id = generatedId;
    target.dataset.enhancedScrollbar = "true";
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!target.isConnected||innerWidth<=920||getComputedStyle(target).visibility!=="visible") { setGeometry(null); return; }
        const rect = target.getBoundingClientRect(), css = getComputedStyle(target);
        const height = Math.min(rect.height, target.clientHeight), max = target.scrollHeight - target.clientHeight;
        if (max <= 0 || height <= 0 || rect.bottom <= 0 || rect.top >= window.innerHeight || rect.right <= 0 || rect.left >= window.innerWidth) { setGeometry(null); return; }
        const thumb = Math.min(height, Math.max(28, height * target.clientHeight / target.scrollHeight));
        const offset = (height - thumb) * target.scrollTop / max;
        // A page scrollbar must stay behind modal backdrops; a modal's own bar stays above it.
        let layer = 20;
        for (let parent: HTMLElement | null = target; parent; parent = parent.parentElement) {
          const index = Number.parseInt(getComputedStyle(parent).zIndex, 10);
          if (Number.isFinite(index)) layer = Math.max(layer, index + 1);
        }
        const high = target.closest(".tgShell")?.getAttribute("data-render-quality") === "ultra" && !matchMedia("(prefers-reduced-motion: reduce)").matches;
        const now = performance.now();
        if (high && previous.current.time && now - previous.current.time < 180 && Math.abs(offset - previous.current.offset) > 3) {
          const id = ++sequence.current;
          setTrails(list => [...list.slice(-7), { id, offset: previous.current.offset, height: thumb }]);
          const timer = setTimeout(() => { setTrails(list => list.filter(item => item.id !== id)); timers.delete(timer); }, 400); timers.add(timer);
        }
        previous.current = { offset, time: now };
        setGeometry({ left: css.direction === "rtl" ? rect.left + (Number.parseFloat(css.borderLeftWidth) || 0) : rect.right - 10, top: rect.top + target.clientTop, height, thumb, offset, max, value: target.scrollTop, high,
          low: target.closest(".tgShell")?.getAttribute("data-render-quality") === "low",
          primary: css.getPropertyValue("--accent-amethyst-300").trim() || "#c39aff", secondary: css.getPropertyValue("--accent-blue-400").trim() || "#65c9ff", layer });
      });
    };
    measure();
    const resize = new ResizeObserver(measure); resize.observe(target);
    const mutations = new MutationObserver(measure); mutations.observe(target, { childList: true, subtree: true, characterData: true });
    const appearance = new MutationObserver(measure);
    const shell = target.closest(".tgShell");
    if (shell) appearance.observe(shell, { attributes: true, attributeFilter: ["data-render-quality", "data-color-theme", "dir"] });
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener("change", measure);
    document.addEventListener("scroll", measure, true); window.addEventListener("resize", measure);
    return () => { delete target.dataset.enhancedScrollbar; if (generatedId && target.id === generatedId) target.removeAttribute("id"); resize.disconnect(); mutations.disconnect(); appearance.disconnect(); motion.removeEventListener("change", measure); cancelAnimationFrame(frame); timers.forEach(clearTimeout); document.removeEventListener("scroll", measure, true); window.removeEventListener("resize", measure); };
  }, [target]);
  if (!geometry) return null;
  const g = geometry;
  return createPortal(<div className={`enhancedScroll ${g.high ? "high" : g.low ? "low" : "medium"}`} style={{ left: g.left, top: g.top, height: g.height, zIndex: g.layer, "--scroll-a": g.primary, "--scroll-b": g.secondary } as CSSProperties} onPointerDown={event => {
    if ((event.target as Element).closest(".enhancedScrollThumb")) return;
    target.scrollTop = Math.max(0, Math.min(g.max, (event.clientY - g.top - g.thumb / 2) / Math.max(1, g.height - g.thumb) * g.max));
  }}>
    {g.high && trails.map(trail => <span key={trail.id} className="scrollLightTrail" style={{ top: trail.offset, height: trail.height }} />)}
    <div className="enhancedScrollThumb" role="scrollbar" aria-label="Scroll content" aria-controls={target.id} aria-orientation="vertical" aria-valuemin={0} aria-valuemax={Math.round(g.max)} aria-valuenow={Math.round(g.value)} tabIndex={0} style={{ height: g.thumb, top: g.offset }}
      onPointerDown={event => { event.preventDefault(); event.stopPropagation(); dragging.current = { y: event.clientY, scroll: target.scrollTop }; event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={event => { if (dragging.current) target.scrollTop = dragging.current.scroll + (event.clientY - dragging.current.y) / Math.max(1, g.height - g.thumb) * g.max; }}
      onPointerUp={event => { dragging.current = null; event.currentTarget.releasePointerCapture(event.pointerId); }}
      onPointerCancel={() => { dragging.current = null; }}
      onKeyDown={event => { const steps: Record<string, number> = { ArrowDown: 40, ArrowUp: -40, PageDown: target.clientHeight * .9, PageUp: -target.clientHeight * .9 }; if (event.key in steps) { event.preventDefault(); target.scrollTop += steps[event.key]; } else if (event.key === "Home" || event.key === "End") { event.preventDefault(); target.scrollTop = event.key === "Home" ? 0 : g.max; } }} />
  </div>, document.body);
}
