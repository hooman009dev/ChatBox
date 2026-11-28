"use client";
import {useEffect} from 'react';
/** Write viewport geometry without rerendering the whole conversation per IME frame. */
export function KeyboardViewport(){
 useEffect(()=>{const viewport=window.visualViewport,root=document.documentElement;if(window.__CHATBOX_NATIVE__?.platform==='android')root.dataset.nativeInsets='fitted';let baseline=innerHeight,frame=0;
 const update=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{const height=viewport?.height||innerHeight,editable=Boolean(document.activeElement?.matches('input,textarea,[contenteditable=true]'));if(!editable)baseline=Math.max(baseline,innerHeight,height);const open=editable&&baseline-height>120;root.dataset.keyboardOpen=String(open);root.style.setProperty('--chatbox-visible-height',height+'px');root.style.setProperty('--chatbox-visible-top',(viewport?.offsetTop||0)+'px');});};
 update();viewport?.addEventListener('resize',update);viewport?.addEventListener('scroll',update);window.addEventListener('resize',update);document.addEventListener('focusin',update);document.addEventListener('focusout',update);
 return()=>{cancelAnimationFrame(frame);viewport?.removeEventListener('resize',update);viewport?.removeEventListener('scroll',update);window.removeEventListener('resize',update);document.removeEventListener('focusin',update);document.removeEventListener('focusout',update);delete root.dataset.keyboardOpen;root.style.removeProperty('--chatbox-visible-height');root.style.removeProperty('--chatbox-visible-top');};},[]);return null;
}
