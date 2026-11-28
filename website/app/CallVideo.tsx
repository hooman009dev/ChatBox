"use client";
import {useEffect,useRef,useState} from 'react';
const emptyPoster='data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/%3E';
/** Call streams never expose the WebView's built-in play-poster. */
export function CallVideo({stream,muted=false}:{stream:MediaStream;muted?:boolean}){
 const ref=useRef<HTMLVideoElement>(null),[painted,setPainted]=useState<MediaStream|null>(null);
 function fitPreview(){const v=ref.current,article=v?.closest<HTMLElement>('.cbRoomPerson[data-self=true]');if(!v||!article||v.closest('.cbSelfCamera')||!v.videoWidth||!v.videoHeight)return;const ratio=v.videoWidth/v.videoHeight,compact=window.innerHeight<=520,width=Math.min(compact?104:120,(compact?112:150)*ratio);article.style.setProperty('--cb-preview-width',width+'px');article.style.setProperty('--cb-preview-height',width/ratio+'px');}
 useEffect(()=>{
  const v=ref.current;if(!v)return;let active=true,frame=0,raf=0,nextRaf=0;
  const show=()=>{if(active&&v.readyState>=2&&v.videoWidth>0){fitPreview();setPainted(stream);}};
  const decoded=()=>{if('requestVideoFrameCallback'in v){if(!frame)frame=v.requestVideoFrameCallback(show);}else raf=requestAnimationFrame(()=>{nextRaf=requestAnimationFrame(show);});};
  v.addEventListener('loadeddata',decoded);v.srcObject=stream;void v.play().catch(()=>{});decoded();window.addEventListener('resize',fitPreview);
  return()=>{active=false;v.removeEventListener('loadeddata',decoded);window.removeEventListener('resize',fitPreview);if(frame)v.cancelVideoFrameCallback?.(frame);cancelAnimationFrame(raf);cancelAnimationFrame(nextRaf);v.srcObject=null;};
 },[stream]);
 const ready=painted===stream;
 return <span className="cbCallVideoLayer" data-frame-ready={ready}><video ref={ref} poster={emptyPoster} autoPlay playsInline muted={muted} controls={false} disablePictureInPicture onLoadedMetadata={fitPreview} onResize={fitPreview} style={{opacity:ready?1:0}}/>{!ready&&<span className="cbCallVideoLoading" role="status">CupTalk<span aria-hidden="true">···</span></span>}</span>;
}
