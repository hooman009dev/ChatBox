'use client';
import {forwardRef,useEffect,useId,useImperativeHandle,useRef} from 'react';
import {RecordingHistory} from './recording-ribbon';
export type RecordingWaveformHandle={sample:(level:number,at:number)=>void;reset:()=>void};
export const RecordingWaveform=forwardRef<RecordingWaveformHandle,{fa:boolean;light?:boolean}>(function RecordingWaveform({fa,light=false},ref){
 const history=useRef(new RecordingHistory()),host=useRef<HTMLDivElement>(null),paths=useRef<(SVGPathElement|null)[]>([]),id='record-'+useId().replace(/:/g,'');
 useImperativeHandle(ref,()=>({sample:(level,at)=>{history.current.add(level,at);host.current?.setAttribute('aria-valuenow',String(Math.round(level*100)));},reset:()=>history.current.reset()}),[]);
 useEffect(()=>{
   let frame=0,last=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
   function draw(now:number){if(!document.hidden&&(!last||now-last>=(light||reduced.matches?50:0))){paths.current.forEach((path,i)=>path?.setAttribute('d',history.current.path(now,i,light?48:96)));last=now;}frame=requestAnimationFrame(draw);}
   frame=requestAnimationFrame(draw);return()=>cancelAnimationFrame(frame);
 },[light]);
 return <div ref={host} className="voiceComposerLive recordingRibbon" role="meter" dir="ltr" aria-label={fa?'شدت صدای میکروفون':'Microphone volume'} aria-valuemin={0} aria-valuemax={100} aria-valuenow={0}>
   <svg width="320" height="60" viewBox="0 0 320 60" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id={id}><stop stopColor="var(--accent-amethyst-300)"/><stop offset="1" stopColor="var(--accent-blue-400)"/></linearGradient></defs><path className="recordingRibbonBase" d="M0 30H320"/>{[0,1,2].map(i=><path key={i} ref={el=>{paths.current[i]=el;}} fill={`url(#${id})`} opacity={[.24,.4,.65][i]}/>)}</svg>
 </div>;
});
