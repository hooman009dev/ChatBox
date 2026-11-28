"use client";
import {useEffect,useRef,useState} from "react";
import {decodedWaveform,resampleWaveform} from "../lib/audio-waveform";
import {VoiceTimeline} from "./VoiceTimeline";

export function VoicePlayer({ src, dur, mine, waveform, fa = false, motion=true }: { src: string; dur?: number; mine: boolean; waveform?: number[]; fa?: boolean; motion?:boolean }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const seekingPointer = useRef<number | null>(null);
  const queuedSeek = useRef<number | null>(null);
  const [seeking,setSeeking] = useState(false);
  const [play, setPlay] = useState(false);
  const [cur, setCur] = useState(0);
  const [len, setLen] = useState(dur ?? 0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const a = ref.current;
    if (!a) return;
    const tt = () => { if (seekingPointer.current === null) setCur(a.currentTime); };
    const ll = () => {
      const audioDuration = Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
      setLen(audioDuration || dur || 0);
      if (queuedSeek.current !== null && audioDuration > 0) {
        try { a.currentTime = queuedSeek.current * audioDuration; setCur(a.currentTime); queuedSeek.current = null; } catch { /* Retry on the next metadata event. */ }
      }
      setFailed(false);
    };
    const ee = () => {
      setPlay(false);
      setCur(0);
    };
    const er = () => {
      setPlay(false);
      const code = a.error?.code;
      if (code === MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED) {
        setFailed(true);
      }
    };
    a.addEventListener("timeupdate", tt);
    a.addEventListener("loadedmetadata", ll);
    a.addEventListener("ended", ee);
    a.addEventListener("error", er);
    return () => {
      a.removeEventListener("timeupdate", tt);
      a.removeEventListener("loadedmetadata", ll);
      a.removeEventListener("ended", ee);
      a.removeEventListener("error", er);
    };
  }, [dur]);

  const fallbackDur = Number.isFinite(dur) && (dur ?? 0) > 0 ? (dur as number) : 0;
  const safeLen = Number.isFinite(len) && len > 0 ? len : fallbackDur;
  const safeCur = Number.isFinite(cur) && cur >= 0 ? cur : 0;
  const pct = safeLen > 0 ? Math.min(100, (safeCur / safeLen) * 100) : 0;
  const s = Math.floor((safeLen || 0) % 60).toString().padStart(2, "0");
  const m = Math.floor((safeLen || 0) / 60).toString();
  const [derivedWaveform, setDerivedWaveform] = useState<number[] | null>(null);
  const waveformRequestRef = useRef<AbortController | null>(null);
  useEffect(() => { setDerivedWaveform(null); return () => { waveformRequestRef.current?.abort(); waveformRequestRef.current = null; }; }, [src]);
  async function loadActualWaveform() {
    if (waveform?.length || derivedWaveform || waveformRequestRef.current) return;
    const Ctx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const controller = new AbortController();
    waveformRequestRef.current = controller;
    let context: AudioContext | undefined;
    try {
      const response = await fetch(src, { credentials: "include", signal: controller.signal });
      if (!response.ok || Number(response.headers.get("Content-Length")) > 16 * 1024 * 1024) return;
      const bytes = await response.arrayBuffer();
      if (bytes.byteLength > 16 * 1024 * 1024 || controller.signal.aborted) return;
      context = new Ctx();
      const audio = await context.decodeAudioData(bytes);
      if (!controller.signal.aborted) setDerivedWaveform(decodedWaveform(audio));
    } catch { /* Keep a neutral line if this browser cannot decode the file. */ }
    finally { void context?.close().catch(() => undefined); if (waveformRequestRef.current === controller) waveformRequestRef.current = null; }
  }
  function seekTo(fraction:number) {
    const audio=ref.current;
    if (!audio || failed || safeLen<=0) return;
    const ratio=Math.max(0,Math.min(1,fraction));
    const duration=Number.isFinite(audio.duration)&&audio.duration>0?audio.duration:safeLen;
    queuedSeek.current=ratio;
    setCur(ratio*duration);
    if (audio.readyState===0) { audio.load(); return; }
    try { audio.currentTime=ratio*duration;queuedSeek.current=null; } catch { /* Apply when metadata becomes available. */ }
  }
  function seekAt(node:HTMLElement,clientX:number) {
    const rect=node.getBoundingClientRect();
    if (rect.width>0) seekTo((clientX-rect.left)/rect.width);
  }
  const levels = derivedWaveform ?? waveform ?? [];
  const bars = levels.length ? resampleWaveform(levels, 48) : Array.from({ length: 48 }, () => 0);

  return (
    <div className={`voicePlayer ${mine ? "mine" : ""}`}>
      <audio ref={ref} src={src} preload="metadata" playsInline controlsList="nodownload" onContextMenu={event=>event.preventDefault()} />
      <button
        className="voiceBtn"
        aria-label={fa ? (play ? "توقف ویس" : "پخش ویس") : (play ? "Pause voice message" : "Play voice message")}
        disabled={failed}
        onClick={async () => {
          const a = ref.current;
          if (!a || failed) return;
          if (play) {
            a.pause();
            setPlay(false);
            return;
          }
          try {
            setFailed(false);
            if (a.readyState === 0) {
              a.load();
            }
            await a.play();
            setPlay(true);
            void loadActualWaveform();
          } catch (err) {
            const msg = err instanceof Error ? err.message.toLowerCase() : "";
            if (msg.includes("notsupported") || msg.includes("decode")) {
              setFailed(true);
            }
            setPlay(false);
          }
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d={play ? "M8 5h3v14H8zM13 5h3v14h-3z" : "M8 5l10 7-10 7V5z"}/></svg>
      </button>
      <VoiceTimeline readTime={()=>ref.current?.ended?0:ref.current?.readyState?ref.current.currentTime:safeCur} levels={levels} current={safeCur} duration={safeLen} playing={play} disabled={failed} motion={motion} fa={fa} onSeek={seconds=>seekTo(seconds/safeLen)}/>
      <span className="voiceTime">{m}:{s}</span>
    </div>
  );
}

