"use client";
import { useEffect, useSyncExternalStore } from "react";
import { tutorialMusic } from "./tutorial-music";

export function TutorialMusicControls({fa,disabled=false}:{fa:boolean;disabled?:boolean}) {
  const state=useSyncExternalStore(tutorialMusic.subscribe,tutorialMusic.snapshot,tutorialMusic.serverSnapshot);
  useEffect(()=>tutorialMusic.attach(),[]);
  const playing=state.status==="playing";
  const label=playing?(fa?"قطع موسیقی":"Mute music"):(fa?"پخش موسیقی":"Play music");
  return <div className="tutorialMusicControls" data-music-state={state.status}>
    <button type="button" onClick={()=>tutorialMusic.toggle()} disabled={disabled||state.status==="unavailable"} aria-label={label} aria-pressed={playing}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4V9Z" />{playing?<path d="M16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"/>:<path d="m17 9 5 6m0-6-5 6"/>}</svg>
      <span>{state.status==="unavailable"?(fa?"صدا در دسترس نیست":"Audio unavailable"):(fa?"موسیقی":"Music")}</span>
    </button>
    <input disabled={disabled} type="range" min="0" max="100" step="1" value={Math.round(state.volume*100)} aria-label={fa?"بلندی موسیقی":"Music volume"} onChange={event=>tutorialMusic.setVolume(Number(event.target.value)/100)} />
  </div>;
}
