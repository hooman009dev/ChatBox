"use client";
import {useLayoutEffect,useRef,useState,type ReactNode,type RefObject,type CSSProperties} from 'react';
import {createPortal} from 'react-dom';
/** Menus escape card stacking contexts and remain inside the visual viewport. */
export function FloatingMenu({anchor,children,className,role,id,label,onOutside}:{anchor:RefObject<HTMLElement>;children:ReactNode;className:string;role:string;id?:string;label?:string;onOutside:()=>void}) {
 const menu=useRef<HTMLDivElement>(null),[style,setStyle]=useState<CSSProperties>({visibility:'hidden'});
 useLayoutEffect(()=>{
  const place=()=>{const a=anchor.current,m=menu.current;if(!a||!m)return;const r=a.getBoundingClientRect(),v=window.visualViewport,left=v?.offsetLeft??0,top=v?.offsetTop??0,width=v?.width??innerWidth,height=v?.height??innerHeight,pad=10,gap=8;
   const source=getComputedStyle(a),tokens:Record<string,string>={};for(let i=0;i<source.length;i++){const key=source[i];if(key.startsWith('--'))tokens[key]=source.getPropertyValue(key);}
   const w=Math.min(Math.max(r.width,170),width-2*pad),below=top+height-r.bottom-gap-pad,above=r.top-top-gap-pad,up=below<Math.min(m.scrollHeight,220)&&above>below,max=Math.max(80,Math.min(300,up?above:below));
   setStyle({...tokens,position:'fixed',inset:'auto',width:w,maxHeight:max,left:Math.max(left+pad,Math.min(r.left,left+width-w-pad)),top:up?Math.max(top+pad,r.top-gap-Math.min(m.scrollHeight,max)):r.bottom+gap,visibility:'visible',direction:source.direction as 'rtl'|'ltr'});
  };
  const outside=(e:PointerEvent)=>{if(!menu.current?.contains(e.target as Node)&&!anchor.current?.contains(e.target as Node))onOutside();};
  const scroll=(e:Event)=>{if(!menu.current?.contains(e.target as Node))place();};place();document.addEventListener('pointerdown',outside);window.addEventListener('resize',place);window.addEventListener('scroll',scroll,true);window.visualViewport?.addEventListener('resize',place);
  return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',place);window.removeEventListener('scroll',scroll,true);window.visualViewport?.removeEventListener('resize',place);};
 },[anchor,onOutside]);
 return createPortal(<div ref={menu} id={id} role={role} aria-label={label} className={`cbFloatingMenu ${className}`} style={style}>{children}</div>,document.fullscreenElement??document.body);
}
