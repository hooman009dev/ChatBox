"use client";
import {Children,isValidElement,useCallback,useEffect,useId,useRef,useState,type ReactNode} from 'react';
import {FloatingMenu} from './FloatingMenu';
import {Chevron} from './Chevron';
export function SiteSelect({value,onChange,name,children,disabled=false}:{value?:string;onChange?:(event:{target:{value:string}})=>void;name?:string;children:ReactNode;disabled?:boolean}){
 const options=Children.toArray(children).flatMap(child=>isValidElement<{value:string;children:ReactNode;disabled?:boolean}>(child)?[{value:String(child.props.value),label:child.props.children,disabled:child.props.disabled}]:[]);
 const [local,setLocal]=useState(options[0]?.value||''),[open,setOpen]=useState(false),[cursor,setCursor]=useState(0),host=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null),id=useId();
 const close=useCallback(()=>setOpen(false),[]);
 const selected=value??local;
 useEffect(()=>{if(open)document.getElementById(id)?.querySelectorAll<HTMLButtonElement>('[role=option]')[cursor]?.focus({preventScroll:true});},[open,cursor,id]);
 useEffect(()=>{if(disabled)setOpen(false);},[disabled]);
 function choose(v:string){if(disabled)return;setLocal(v);onChange?.({target:{value:v}});setOpen(false);button.current?.focus();}
 return <div ref={host} className="siteSelect" onKeyDown={e=>{if(disabled)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false);button.current?.focus({preventScroll:true});}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();setOpen(true);setCursor(i=>{let n=e.key==='Home'?0:e.key==='End'?options.length-1:(i+(e.key==='ArrowDown'?1:-1)+options.length)%options.length;for(let j=0;j<options.length&&options[n]?.disabled;j++)n=(n+(e.key==='ArrowUp'||e.key==='End'?-1:1)+options.length)%options.length;return n;});}else if(e.key==='Tab')setOpen(false);}}>{name&&<input type="hidden" name={name} value={selected}/>}<button ref={button} type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={open} aria-controls={id} onClick={()=>{setCursor(Math.max(0,options.findIndex(o=>o.value===selected)));setOpen(v=>!v);}}><span>{options.find(o=>o.value===selected)?.label}</span><Chevron open={open}/></button>{open&&<FloatingMenu anchor={button} id={id} role="listbox" className="siteSelectOptions" onOutside={close}>{options.map(o=><button key={o.value} type="button" role="option" disabled={o.disabled} aria-selected={o.value===selected} onClick={()=>choose(o.value)}>{o.label}{o.value===selected&&<svg className="cbMenuCheck" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>}</button>)}</FloatingMenu>}</div>;
}
