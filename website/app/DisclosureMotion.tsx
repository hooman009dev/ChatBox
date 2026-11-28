"use client";
import {useEffect} from 'react';
/** Preserve native details semantics, including keyboard activation, while animating both directions. */
export function DisclosureMotion(){useEffect(()=>{
 const running=new Map<HTMLDetailsElement,{animation:Animation;open:boolean}>();
 const animate=(el:HTMLDetailsElement,open:boolean)=>{const summary=el.querySelector('summary');if(!summary)return;const start=el.getBoundingClientRect().height;running.get(el)?.animation.cancel();running.delete(el);
  if(matchMedia('(prefers-reduced-motion:reduce)').matches||document.documentElement.dataset.renderQuality==='low'){el.open=open;el.style.height='';el.style.overflow='';delete el.dataset.disclosureTarget;return;}
  el.dataset.disclosureTarget=open?'open':'closed';el.style.height='';el.open=true;const end=open?el.getBoundingClientRect().height:summary.getBoundingClientRect().height+parseFloat(getComputedStyle(el).paddingTop)+parseFloat(getComputedStyle(el).paddingBottom)+2;
  el.style.overflow='clip';const animation=el.animate([{height:start+'px'},{height:end+'px'}],{duration:260,easing:'cubic-bezier(.2,.8,.2,1)'});running.set(el,{animation,open});
  animation.onfinish=()=>{running.delete(el);el.open=open;el.style.overflow='';delete el.dataset.disclosureTarget;el.style.height='';};
 };
 const click=(e:MouseEvent)=>{const target=e.target instanceof Element?e.target:null,summary=target?.closest('summary'),el=summary?.parentElement;if(!(el instanceof HTMLDetailsElement)||target?.closest('a,button,input,select,textarea'))return;e.preventDefault();animate(el,!(running.get(el)?.open??el.open));};
 const nativeToggle=(e:Event)=>{const el=e.target;if(!(el instanceof HTMLDetailsElement)||el.open)return;const job=running.get(el);if(job?.open){job.animation.cancel();running.delete(el);el.style.overflow='';delete el.dataset.disclosureTarget;el.style.height='';}};
 document.addEventListener('click',click);document.addEventListener('toggle',nativeToggle,true);return()=>{document.removeEventListener('click',click);document.removeEventListener('toggle',nativeToggle,true);for(const [el,{animation}] of running){animation.cancel();el.style.overflow='';delete el.dataset.disclosureTarget;el.style.height='';}};
 },[]);return null;}
