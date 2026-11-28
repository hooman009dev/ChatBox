'use client';
import {memo,useEffect,useRef,useState} from 'react';
import {emojiArtwork} from './emoji-artwork';

// One observer for the entire picker, rather than thousands of observers or
// network requests competing with chat rendering when the picker opens.
const visible=new Map<Element,()=>void>();
let observer:IntersectionObserver|undefined;
function observe(element:Element,load:()=>void){
 if(!('IntersectionObserver' in window)){load();return()=>{};}
 observer??=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){const callback=visible.get(entry.target);visible.delete(entry.target);observer!.unobserve(entry.target);callback?.();}},{rootMargin:'120px'});
 visible.set(element,load);observer.observe(element);
 return()=>{visible.delete(element);observer?.unobserve(element);};
}
export const EmojiArtwork=memo(function EmojiArtwork({file,text,lazy=false}:{file:string;text:string;lazy?:boolean}){
 const ref=useRef<HTMLImageElement>(null),[src,setSrc]=useState<string>();
 useEffect(()=>{
  let alive=true,started=false;setSrc(undefined);
  const load=()=>{started=true;void emojiArtwork(file).then(url=>{if(alive)setSrc(url);}).catch(()=>{});};
  const stop=lazy&&ref.current?observe(ref.current,load):(load(),()=>{});
  const retry=()=>{if(started)load();};window.addEventListener('online',retry);
  return()=>{alive=false;stop();window.removeEventListener('online',retry);};
 },[file,lazy]);
 return <img ref={ref} className="inlineEmoji" data-emoji={text} src={src} alt="" role="img" aria-label={text} draggable={false} decoding="async" style={{visibility:src?'visible':'hidden'}} onError={event=>{event.currentTarget.style.visibility='hidden';}}/>;
});
