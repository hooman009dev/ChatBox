"use client";
import {useEffect, useMemo, useRef, useState} from "react";
import { emojiCatalog } from "./emoji-text";
import { EmojiArtwork } from "./EmojiArtwork";
import {searchEmojis} from "./emoji-search";

const categories = [
  ["Smileys & Emotion","صورت‌ها و احساسات","Smileys","M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM8 14c2 3 6 3 8 0M8 9h.01M16 9h.01"],
  ["People & Body","آدم‌ها و دست‌ها","People","M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-3a8 6 0 0 1 16 0v3"],
  ["Animals & Nature","حیوانات و طبیعت","Nature","M12 21v-9M12 15C2 15 3 3 3 3s12 0 9 12ZM12 18c0-10 9-10 9-10s1 10-9 10"],
  ["Food & Drink","خوراکی‌ها","Food","M4 3v6a3 3 0 0 0 6 0V3M7 3v18M18 3c-4 3-4 10 0 10h2M20 3v18"],
  ["Travel & Places","سفر و وسایل نقلیه","Travel","M5 17H3v-6l2-6h14l2 6v6h-2M5 11h14M6 17h12M6 14h.01M18 14h.01M5 17v3M19 17v3"],
  ["Activities","بازی و ورزش","Activities","M6 7h12l3 10c1 4-4 4-6 0H9c-2 4-7 4-6 0ZM7 10v5M4.5 12.5h5M16 11h.01M18 14h.01"],
  ["Objects","وسایل و فناوری","Objects","M8 2h8a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1ZM10 18h4"],
  ["Symbols","نمادها","Symbols","m12 3 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z"],
  ["Flags","پرچم‌ها","Flags","M5 22V3c5-4 9 4 14 0v12c-5 4-9-4-14 0"],
] as const;
const recentKey="chatbox-recent-emojis-v1";
const catalogByEmoji=new Map(emojiCatalog.map(item=>[item.emoji,item]));
function readRecent():string[]{try{return JSON.parse(localStorage.getItem(recentKey)||"[]").filter((x:unknown)=>typeof x==="string"&&!/[\u{1f3fb}-\u{1f3ff}]/u.test(x)).slice(0,48);}catch{return [];}}
export function EmojiPicker({fa,onSelect,onClose,compact=false}:{fa:boolean;onSelect:(emoji:string)=>void;onClose:()=>void;compact?:boolean}) {
  const catalog=emojiCatalog;
  const [recent,setRecent]=useState<string[]>([]);
  const scroll=useRef<HTMLDivElement>(null);
  const [active,setActive]=useState("recent");
  const [query,setQuery]=useState("");
  const [recentMenu,setRecentMenu]=useState<string|null>(null);
  const searching=Boolean(query.trim());
  const matches=useMemo(()=>searchEmojis(query),[query]);
  const sections=useRef<Record<string,HTMLElement|null>>({});
  useEffect(()=>{setRecent(readRecent());},[]);
  function updateActive(){const container=scroll.current;if(!container||searching)return;const top=container.getBoundingClientRect().top;let current="recent";for(const id of ["recent",...categories.map(c=>c[0])]){const section=sections.current[id];if(section&&section.getBoundingClientRect().top<=top+44)current=id;}setActive(current);}
  useEffect(()=>{if(!searching)requestAnimationFrame(updateActive);},[searching,recent.length]);
  function removeRecent(emoji:string){const next=readRecent().filter(value=>value!==emoji);setRecent(next);setRecentMenu(null);try{localStorage.setItem(recentKey,JSON.stringify(next));}catch{}}
  function select(emoji:string){const next=[emoji,...readRecent().filter(x=>x!==emoji)].slice(0,48);setRecent(next);try{localStorage.setItem(recentKey,JSON.stringify(next));}catch{}onSelect(emoji);}
  function jump(group:string){setQuery("");setActive(group);requestAnimationFrame(()=>{const target=sections.current[group],container=scroll.current;if(!target||!container)return;container.scrollTo({top:container.scrollTop+target.getBoundingClientRect().top-container.getBoundingClientRect().top,behavior:document.querySelector('.tgShell')?.getAttribute('data-render-quality')==='low'||matchMedia('(prefers-reduced-motion: reduce)').matches?"auto":"smooth"});});}

  function glyph(value:string){const item=catalogByEmoji.get(value);return item?<EmojiArtwork file={item.file} text={value} lazy/>:null;}
  return <section className={`emojiLibrary ${compact?"compact":""}`} aria-label={fa?"انتخاب ایموجی":"Emoji picker"} dir={fa?"rtl":"ltr"} onKeyDown={event=>{if(event.key==='Escape'&&recentMenu){event.stopPropagation();setRecentMenu(null);}}}>
    <header><strong>{fa?"ایموجی‌ها":"Emoji"}</strong><button className="iconCircle emojiClose" onClick={onClose} aria-label={fa?"بستن ایموجی‌ها":"Close emoji picker"}>×</button>
    <div className="emojiSearchField"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg><input type="search" value={query} placeholder={fa?"جست‌وجوی ایموجی…":"Search emoji…"} aria-label={fa?"جست‌وجوی ایموجی":"Search emoji"} dir="auto" onChange={event=>{setQuery(event.target.value);if(scroll.current)scroll.current.scrollTop=0;}} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();if(query)setQuery("");else onClose();}}}/>{query&&<button type="button" aria-label={fa?"پاک کردن جست‌وجوی ایموجی":"Clear emoji search"} onClick={()=>setQuery("")}>×</button>}</div></header>
    <nav aria-label={fa?"دسته‌بندی ایموجی":"Emoji categories"}><button className="emojiRecentTab" aria-label={fa?"اخیراً استفاده‌شده":"Recent"} aria-pressed={active==="recent"} onClick={()=>jump("recent")}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></svg></button>{categories.map(([id,faLabel,enLabel,path])=><button key={id} aria-pressed={active===id} aria-label={fa?faLabel:enLabel} onClick={()=>jump(id)}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg></button>)}</nav>
    <div ref={scroll} className="emojiLibraryScroll" onScroll={()=>{updateActive();setRecentMenu(null);}}>{searching?<section><h4 role="status">{fa?`${matches.length.toLocaleString('fa')} ایموجی پیدا شد`:`${matches.length} emoji found`}</h4>{matches.length?<div className="emojiLibraryGrid">{matches.map(item=><button key={item.emoji} aria-label={item.name} onClick={()=>select(item.emoji)}>{glyph(item.emoji)}</button>)}</div>:<p>{fa?"ایموجی‌ای پیدا نشد. یه اسم دیگه امتحان کن.":"No emoji found. Try another name."}</p>}</section>:<><section ref={el=>{sections.current.recent=el;}}><h4>{fa?"اخیراً استفاده‌شده":"Recently used"}</h4>{recent.length?<div className="emojiLibraryGrid">{recent.map(e=><button key={e} onClick={()=>select(e)} onContextMenu={event=>{event.preventDefault();event.stopPropagation();setRecentMenu(e);}} aria-label={e}>{glyph(e)}</button>)}</div>:<p>{fa?"ایموجی‌هایی که انتخاب کنی اینجا می‌مانند.":"Your chosen emoji will appear here."}</p>}</section>
      {categories.map(([id,faLabel,enLabel])=><section key={id} ref={el=>{sections.current[id]=el;}}><h4>{fa?faLabel:enLabel}</h4><div className="emojiLibraryGrid">{catalog.filter(item=>item.group===id || (id === "Symbols" && item.group === "Other") || (id === "People & Body" && item.group === "Component")).map(item=><button key={item.emoji} aria-label={item.name} onClick={()=>select(item.emoji)}>{glyph(item.emoji)}</button>)}</div></section>)}</>}
    </div>
    {recentMenu&&<div className="emojiRecentMenu" role="menu"><button role="menuitem" onClick={()=>removeRecent(recentMenu)}>{fa?"حذف از اخیراً استفاده‌شده":"Remove from recent"}</button><button aria-label={fa?"بستن":"Close"} onClick={()=>setRecentMenu(null)}>×</button></div>}
  </section>;
}
