"use client";
import {useEffect,useRef,useState,type CSSProperties,type MouseEvent,type ReactNode} from 'react';

/** Only the tiny preview is mounted until an explicit download supplies the full image. */
export function PhotoSurface({label,preview,src,ready,fresh=false,motion=false,width,height,alt,onOpen,onMissing,onRevealed,children}:{label?:string;preview?:string;src?:string;ready:boolean;fresh?:boolean;motion?:boolean;width?:number;height?:number;alt:string;onOpen:(event:MouseEvent<HTMLButtonElement>)=>void;onMissing:()=>void;onRevealed?:()=>void;children?:ReactNode}) {
  const [ratio,setRatio]=useState(width&&height?width/height:4/3);
  const [phase,setPhase]=useState<'pending'|'hold'|'reveal'|'done'>('pending');
  const [previewFailed,setPreviewFailed]=useState(false);
  const [smallImage,setSmallImage]=useState(false);
  const timer=useRef<ReturnType<typeof setTimeout>>();
  const decoded=useRef('');
  const image=useRef<HTMLImageElement>(null);
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  useEffect(()=>{setPreviewFailed(false);},[preview]);
  useEffect(()=>{if(!ready){clearTimeout(timer.current);decoded.current='';setPhase('pending');}},[ready]);
  function fullLoaded() {
    if(!src||decoded.current===src)return;
    decoded.current=src;
    if(image.current)setSmallImage(image.current.naturalWidth<image.current.clientWidth&&image.current.naturalHeight<image.current.clientHeight);
    if((!preview||previewFailed)&&image.current?.naturalWidth)setRatio(image.current.naturalWidth/image.current.naturalHeight);
    if(fresh&&motion&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      setPhase('hold');timer.current=setTimeout(()=>setPhase('reveal'),1600);
    }else {setPhase('done');onRevealed?.();}
  }
  useEffect(()=>{if(!motion&&(phase==='hold'||phase==='reveal')){clearTimeout(timer.current);setPhase('done');onRevealed?.();}},[motion,phase]);
  const frameRatio=Math.max(.55,Math.min(2.4,Number.isFinite(ratio)&&ratio>0?ratio:4/3));
  const backdrop=preview&&!previewFailed?preview:ready?src:undefined;
  const style={'--photo-ratio':frameRatio,width:`min(${Math.max(12,Math.min(18,24*frameRatio))}rem, 62vw)`} as CSSProperties;
  return <div className={`photoSurface ${ratio!==frameRatio||smallImage?'photoPadded':''} ${ready?'photoReady':'mediaDownloadCard image'} photoPhase-${phase}`} style={style}>
    {label&&<span className="mediaKindBadge">{label}</span>}
    <div className="photoPreviewFallback" aria-hidden="true"><svg viewBox="0 0 48 48"><rect x="7" y="9" width="34" height="30" rx="5"/><circle cx="18" cy="19" r="3"/><path d="m8 34 10-10 7 7 7-10 9 13"/></svg></div>
    {backdrop?<img className="photoTinyPreview" src={backdrop} alt="" aria-hidden="true" draggable={false} decoding="async" onLoad={event=>{const el=event.currentTarget;if(el.naturalWidth&&el.naturalHeight)setRatio(el.naturalWidth/el.naturalHeight);}} onError={()=>{if(backdrop===preview)setPreviewFailed(true);}}/>:null}
    {ready&&src?<button type="button" className="imgBox photoOpen" onClick={onOpen} onDragStart={event=>event.preventDefault()} aria-label={alt}>
      <img ref={image} className="photoFullImage" src={src} alt={alt} draggable={false} decoding="async" onLoad={fullLoaded} onError={onMissing} onAnimationEnd={event=>{if(event.animationName==='photoCircularReveal'){setPhase('done');onRevealed?.();}}}/>
    </button>:null}
    {!ready?<div className="photoTransferControls">{children}</div>:null}
  </div>;
}
