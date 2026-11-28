"use client";
import {useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {EmojiPicker} from './EmojiPicker';

export function CaptionEmojiPopover({fa,anchor,onClose,onSelect}:{fa:boolean;anchor:HTMLElement|null;onClose:()=>void;onSelect:(value:string)=>void}){
  const panel=useRef<HTMLDivElement>(null);
  const closeRef=useRef(onClose);closeRef.current=onClose;
  const [position,setPosition]=useState({left:12,top:12,width:360,height:420});
  const [host,setHost]=useState<HTMLElement|null>(null);
  useEffect(()=>{
    setHost(anchor?.closest<HTMLElement>('.tgShell')??document.body);
    const place=()=>{
      const viewport=window.visualViewport;
      const width=viewport?.width??innerWidth,height=viewport?.height??innerHeight;
      const x=viewport?.offsetLeft??0,y=viewport?.offsetTop??0;
      const w=Math.min(380,width-24),h=Math.min(440,height-24),r=anchor?.getBoundingClientRect();
      setPosition({left:Math.max(x+12,Math.min(x+width-w-12,(r?.right??width)-w)),top:Math.max(y+12,Math.min(y+height-h-12,(r?.top??height)-h-10)),width:w,height:h});
    };
    place();window.addEventListener('resize',place);window.visualViewport?.addEventListener('resize',place);
    const outside=(event:PointerEvent)=>{if(!panel.current?.contains(event.target as Node)&&!anchor?.contains(event.target as Node))closeRef.current();};
    document.addEventListener('pointerdown',outside,true);
    const timer=setTimeout(()=>panel.current?.querySelector<HTMLInputElement>('input')?.focus(),0);
    return()=>{clearTimeout(timer);window.removeEventListener('resize',place);window.visualViewport?.removeEventListener('resize',place);document.removeEventListener('pointerdown',outside,true);};
  },[anchor]);
  if(!host)return null;
  return createPortal(<div ref={panel} className="captionEmojiPopover" style={position} role="dialog" aria-label={fa?'ایموجی کپشن':'Caption emoji picker'} onClick={event=>event.stopPropagation()} onKeyDown={event=>{
    event.stopPropagation();
    if(event.key==='Escape'){event.preventDefault();onClose();anchor?.focus();}
    if(event.key==='Tab'){
      const nodes=[...event.currentTarget.querySelectorAll<HTMLElement>('button,input')],first=nodes[0],last=nodes[nodes.length-1];
      if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
    }
  }}><EmojiPicker fa={fa} onClose={onClose} onSelect={onSelect}/></div>,host);
}
