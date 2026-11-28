"use client";
import {useEffect,useState,type CSSProperties} from 'react';
/** Keep the composer inside the visible viewport, including mobile keyboards. */
type ViewportStyle=CSSProperties & {"--visible-height"?:string;"--visible-top"?:string};
export function useVisualViewport(){
 const [style,setStyle]=useState<ViewportStyle>({});
 useEffect(()=>{const viewport=window.visualViewport;let frame=0;const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>setStyle({'--visible-height':`${viewport?.height||window.innerHeight}px`,'--visible-top':`${viewport?.offsetTop||0}px`} as ViewportStyle));};update();viewport?.addEventListener('resize',update);viewport?.addEventListener('scroll',update);window.addEventListener('resize',update);return()=>{cancelAnimationFrame(frame);viewport?.removeEventListener('resize',update);viewport?.removeEventListener('scroll',update);window.removeEventListener('resize',update);};},[]);
 return style;
}
