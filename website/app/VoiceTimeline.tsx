'use client';
import {useEffect,useId,useRef,useState} from 'react';
type Props={readEnergy?:()=>number;levels:readonly number[];current:number;duration:number;playing:boolean;disabled?:boolean;motion?:boolean;fa?:boolean;readTime?:()=>number;onSeek:(seconds:number)=>void};
/** Smooth travelling ribbons, independent of the recording's loudness. */
export function voiceRibbonPath(seconds:number,layer:number,steps=40,progress=1,energy=0){
 const phase=seconds*(1.9+layer*.2)+layer*1.9,end=Math.max(0,Math.min(1,progress)),edge=Math.min(.12,end);
 const points=Array.from({length:steps+1},(_,i)=>{const u=i/steps*end,z=edge?Math.max(0,Math.min(1,(end-u)/edge)):0,taper=Math.sin(Math.PI*u)**.65*z*z*(3-2*z),amplitude=(1+energy*.9)*(10+layer*1.5+6*Math.sin(u*13-phase)+3*Math.sin(u*24+phase*.8))*taper;return {x:8+u*304,y:35-amplitude,bottom:35+amplitude*(.55+.12*Math.sin(u*10+phase))};});
 let d='M8 35';for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];d+=`Q${a.x.toFixed(2)} ${a.y.toFixed(2)} ${((a.x+b.x)/2).toFixed(2)} ${((a.y+b.y)/2).toFixed(2)}`;}d+=`L${8+end*304} 35`;for(let i=points.length-1;i>0;i--){const a=points[i],b=points[i-1];d+=`Q${a.x.toFixed(2)} ${a.bottom.toFixed(2)} ${((a.x+b.x)/2).toFixed(2)} ${((a.bottom+b.bottom)/2).toFixed(2)}`;}return d+'L8 35Z';
}
export function VoiceTimeline({readEnergy,levels,current,duration,playing,disabled=false,motion=true,fa=false,readTime,onSeek}:Props){
 const id='voice-'+useId().replace(/:/g,''),pointer=useRef<number|null>(null),[seeking,setSeeking]=useState(false),host=useRef<HTMLDivElement>(null),marker=useRef<HTMLSpanElement>(null),clip=useRef<SVGRectElement>(null),paths=useRef<(SVGPathElement|null)[]>([]),bars=useRef<(SVGPathElement|null)[]>([]);
 const length=Number.isFinite(duration)&&duration>0?duration:0,position=length?Math.min(1,Math.max(0,current/length)):0;
 const unavailable=disabled||!length;
 const latest=useRef({current,length,playing,motion,readTime,readEnergy});latest.current={current,length,playing,motion,readTime,readEnergy};
 const clock=useRef({phase:0,last:0}),paint=useRef<(now:number)=>void>(()=>{});
 useEffect(()=>{
  let frame=0,visible=true,drawnPhase=-1,drawnRatio=-1;const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(now:number){const p=latest.current,live=p.readTime?.(),time=Number.isFinite(live)?live!:p.current,ratio=p.length?Math.max(0,Math.min(1,time/p.length)):0;
   // Paint from the media clock every display frame. React timeupdate is only
   // for the text clock, so it cannot limit marker/ribbon refresh to a few Hz.
   if(marker.current)marker.current.style.left=`${2.5+ratio*95}%`;clip.current?.setAttribute('width',String(8+ratio*304+(p.readEnergy&&ratio>0?5:0)));
   host.current?.setAttribute('aria-valuenow',String(Math.max(0,Math.min(p.length,time))));
   if(p.playing&&visible&&!document.hidden&&!reduced.matches&&clock.current.last)clock.current.phase+=Math.min(40,now-clock.current.last)/1000*(1+(p.readEnergy?.()??0)*2);
   clock.current.last=p.playing?now:0;
   if(drawnPhase!==clock.current.phase||drawnRatio!==ratio){paths.current.forEach((path,i)=>{if(p.motion||i===0)path?.setAttribute('d',voiceRibbonPath(clock.current.phase,i,p.motion?64:32,p.readEnergy?1:ratio,p.readEnergy?.()??0));});drawnPhase=clock.current.phase;drawnRatio=ratio;}
   host.current?.style.setProperty('--cb-wave-glow',String(.45+.3*(1+Math.sin(clock.current.phase*1.6))/2));
  }
  paint.current=draw;
  function tick(now:number){frame=0;if(document.hidden||!visible)return;draw(now);if(latest.current.playing)frame=requestAnimationFrame(tick);}
  function wake(){cancelAnimationFrame(frame);clock.current.last=0;draw(performance.now());if(latest.current.playing&&!document.hidden&&visible)frame=requestAnimationFrame(tick);}
  const observer=typeof IntersectionObserver!=='undefined'?new IntersectionObserver(entries=>{visible=entries[0]?.isIntersecting??true;wake();}):null;if(host.current)observer?.observe(host.current);
  document.addEventListener('visibilitychange',wake);reduced.addEventListener('change',wake);wake();
  return()=>{cancelAnimationFrame(frame);observer?.disconnect();document.removeEventListener('visibilitychange',wake);reduced.removeEventListener('change',wake);clock.current.last=0;paint.current=()=>{};};
 },[playing]);
 useEffect(()=>{paint.current(performance.now());},[current,length,motion]);
 function seek(element:HTMLElement,x:number){const rect=element.getBoundingClientRect();if(rect.width&&!unavailable)onSeek(Math.max(0,Math.min(1,(x-rect.left)/rect.width))*length);}
 return <div ref={host} className="cbVoiceTimeline" role="slider" tabIndex={unavailable?-1:0} dir="ltr" data-playing={playing} data-motion={playing} data-wave-quality={motion?'full':'light'} data-seeking={seeking}
  aria-label={readEnergy?(fa?'موقعیت آهنگ':'Music position'):(fa?'موقعیت پخش ویس':'Voice playback position')} aria-valuemin={0} aria-valuemax={length} aria-valuenow={Math.min(length,Math.max(0,current))} aria-disabled={unavailable}
  onClick={e=>e.stopPropagation()} onPointerDown={e=>{if(e.button!==0||unavailable)return;e.preventDefault();e.stopPropagation();e.currentTarget.focus({preventScroll:true});pointer.current=e.pointerId;setSeeking(true);e.currentTarget.setPointerCapture(e.pointerId);seek(e.currentTarget,e.clientX);}}
  onPointerMove={e=>{if(pointer.current===e.pointerId){e.preventDefault();e.stopPropagation();seek(e.currentTarget,e.clientX);}}}
  onPointerUp={e=>{if(pointer.current!==e.pointerId)return;e.stopPropagation();seek(e.currentTarget,e.clientX);pointer.current=null;setSeeking(false);if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
  onPointerCancel={()=>{pointer.current=null;setSeeking(false);}} onLostPointerCapture={()=>{pointer.current=null;setSeeking(false);}}
  onKeyDown={e=>{if(unavailable)return;const steps:Record<string,number>={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5};const time=readTime?.()??current;if(e.key in steps){e.preventDefault();e.stopPropagation();onSeek(Math.min(length,Math.max(0,time+steps[e.key])));}else if(e.key==='Home'||e.key==='End'){e.preventDefault();e.stopPropagation();onSeek(e.key==='Home'?0:length);}}}>
  <svg viewBox="0 0 320 64" preserveAspectRatio="none" aria-hidden="true">
   <defs><linearGradient id={id+'-color'} gradientUnits="userSpaceOnUse" x1="8" y1="0" x2="312" y2="0"><stop stopColor="var(--accent-blue-400)"/><stop offset=".5" stopColor="var(--accent-amethyst-300)"/><stop offset="1" stopColor="var(--accent-amethyst-500)"/></linearGradient><clipPath id={id+'-clip'}><rect ref={clip} width={8} height="64"/></clipPath></defs>
   <path className="cbVoiceBase" d="M8 35H312"/>
   {readEnergy&&<g fill="white" opacity=".65">{[0,1,2].map(i=><use key={i} href={'#'+id+'-wave-'+i}/>)}</g>}
   <g clipPath={`url(#${id}-clip)`} fill={`url(#${id}-color)`}>
    {[0,1,2].map(i=><path id={id+"-wave-"+i} key={i} ref={node=>{paths.current[i]=node;}} className={`cbVoiceRibbon cbVoiceRibbonLayer${i}`} d={voiceRibbonPath(clock.current.phase,i)}/>)}
    <path className="cbVoiceProgressLine" clipPath={readEnergy?`url(#${id}-clip)`:undefined} d="M8 35H312" stroke={`url(#${id}-color)`}/>
   </g>
  </svg>
  <span ref={marker} className="cbVoiceMarker" aria-hidden="true" style={{left:'2.5%'}}/>
 </div>;
}
