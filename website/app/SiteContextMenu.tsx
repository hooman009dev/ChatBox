"use client";
import {useEffect} from 'react';
export function SiteContextMenu() {
  useEffect(()=>{const prevent=(event:MouseEvent)=>{const target=event.target;if(target instanceof Element&&target.closest('input,textarea,[contenteditable=true]'))return;event.preventDefault();};document.addEventListener('contextmenu',prevent);return()=>document.removeEventListener('contextmenu',prevent);},[]);
  return null;
}
