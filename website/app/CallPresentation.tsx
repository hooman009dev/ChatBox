"use client";
import {useEffect,useRef,useState} from 'react';
import {CallIcon} from './CallIcon';
type Props={active:boolean;ringing:boolean;incoming:boolean;startedAt:number;muted:boolean;quality:string;readStream:()=>MediaStream|null;readStage:()=>Element|null;fa:boolean};
export function CallPresentation(p:Props){
 const latest=useRef(p);latest.current=p;const [seconds,setSeconds]=useState(0);
 useEffect(()=>{if(!p.active){setSeconds(0);return;}const tick=()=>setSeconds(Math.max(0,Math.floor((Date.now()-latest.current.startedAt)/1000)));tick();const t=setInterval(tick,1000);return()=>clearInterval(t);},[p.active,p.startedAt]);
 useEffect(()=>{
  if(!p.ringing||p.active)return;
  const audio=new Audio(p.incoming?'/audio/calls/call_incoming.mp3':'/audio/calls/call_outgoing.mp3');audio.loop=true;audio.volume=.6;let stopped=false;
  const play=()=>{if(!stopped&&audio.paused)void audio.play().catch(()=>{});};play();window.addEventListener('pointerdown',play);window.addEventListener('keydown',play);
  return()=>{stopped=true;audio.pause();audio.removeAttribute('src');audio.load();window.removeEventListener('pointerdown',play);window.removeEventListener('keydown',play);};
 },[p.ringing,p.incoming,p.active]);
 useEffect(()=>{
  if(!p.active)return;let ctx:AudioContext|null=null,source:MediaStreamAudioSourceNode|null=null,analyser:AnalyserNode|null=null,stream:MediaStream|null=null;const samples=new Float32Array(256);
  const timer=setInterval(()=>{const stage=latest.current.readStage() as HTMLElement|null;if(!stage)return;try{
   const next=latest.current.readStream();if(next&&next!==stream&&next.getAudioTracks().length){source?.disconnect();ctx??=new AudioContext();void ctx.resume().catch(()=>{});analyser=ctx.createAnalyser();analyser.fftSize=256;source=ctx.createMediaStreamSource(next);source.connect(analyser);stream=next;}
   let volume=0;if(analyser){analyser.getFloatTimeDomainData(samples);volume=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length);}
   const speaking=volume>.012;stage.dataset.speaking=String(speaking);stage.style.setProperty('--call-voice',speaking?String(Math.min(1,volume*7)):'0');
  }catch{stage.dataset.speaking='false';}},p.quality==='low'?140:65);
  return()=>{clearInterval(timer);source?.disconnect();analyser?.disconnect();if(ctx)void ctx.close().catch(()=>{});const stage=latest.current.readStage() as HTMLElement|null;if(stage){stage.dataset.speaking='false';stage.style.setProperty('--call-voice','0');}};
 },[p.active,p.quality]);
 return <div className="callClock" aria-label={p.fa?'زمان تماس':'Call duration'}><time>{p.active?`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:'00:00'}</time>{p.muted&&<span title={p.fa?'میکروفون خاموش':'Microphone muted'}><CallIcon name="micOff"/></span>}</div>;
}
