'use client';
import {useEffect,useRef,useState} from 'react';
import {RoomIcon} from './RoomIcon';

const SIZE=60,MARGIN=12;
export function FloatingCallButton({fa,theme,onExpand}:{fa:boolean;theme?:string;onExpand:()=>void}){
 const [position,setPosition]=useState<{x:number;y:number}|null>(()=>typeof window==='undefined'?null:{x:Math.max(MARGIN,innerWidth-SIZE-20),y:Math.max(MARGIN,innerHeight-SIZE-100)});
 const drag=useRef<{id:number;x:number;y:number;left:number;top:number;moved:boolean}|null>(null),suppressClick=useRef(false);
 const clamp=(x:number,y:number)=>({x:Math.max(MARGIN,Math.min(innerWidth-SIZE-MARGIN,x)),y:Math.max(MARGIN,Math.min(innerHeight-SIZE-MARGIN,y))});
 useEffect(()=>{const resize=()=>setPosition(old=>old?clamp(old.x,old.y):clamp(innerWidth-SIZE-20,innerHeight-SIZE-100));resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[]);
 return <button type="button" className="cbFloatingCall" data-color-theme={theme} aria-label={fa?'بازگشت به تماس':'Return to call'} style={position?{left:position.x,top:position.y}:undefined}
  onPointerDown={e=>{if(e.button!==0)return;const r=e.currentTarget.getBoundingClientRect();suppressClick.current=false;drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;const dx=e.clientX-d.x,dy=e.clientY-d.y;if(Math.hypot(dx,dy)>5)d.moved=true;if(d.moved)setPosition(clamp(d.left+dx,d.top+dy));}}
  onPointerUp={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;suppressClick.current=d.moved;drag.current=null;if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);}}
  onPointerCancel={()=>{drag.current=null;suppressClick.current=true;}}
  onClick={e=>{if(e.detail&&suppressClick.current){suppressClick.current=false;return;}onExpand();}}><RoomIcon name="phone"/></button>;
}
