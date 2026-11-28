"use client";
import {useEffect,useState} from 'react';
import {editionStorageKey,prepareThemeSession,type LoginThemeSession} from './theme-session';
export type ThemeEdition='modern'|'classic';
export const themeEditionKey=editionStorageKey;
export function useThemeEdition(uid?:string,session?:LoginThemeSession){
 const sessionId=session?.id;
 const [state,setState]=useState<{uid?:string;sessionId?:string;edition:ThemeEdition}>({edition:'modern'});
 const edition=state.uid===uid&&state.sessionId===sessionId?state.edition:'modern';
 useEffect(()=>{
  if(uid)try{prepareThemeSession(localStorage,uid,session);}catch{}
  const read=()=>{let value:ThemeEdition='modern';if(uid)try{if(localStorage.getItem(themeEditionKey(uid))==='classic')value='classic';}catch{}setState({uid,sessionId,edition:value});};
  read();const changed=(e:StorageEvent)=>{if(uid&&e.key===themeEditionKey(uid))read();};window.addEventListener('storage',changed);return()=>window.removeEventListener('storage',changed);
 },[uid,sessionId]);
 useEffect(()=>{if(!uid||state.uid!==uid||state.sessionId!==sessionId)return;try{localStorage.setItem(themeEditionKey(uid),edition);}catch{}},[state,uid,sessionId,edition]);
 useEffect(()=>{
  const update=()=>{const shell=document.querySelector('.tgShell:not([data-onboarding-demo])'),active=shell?.getAttribute('data-color-theme')||'amethyst';document.documentElement.dataset.colorTheme=active;document.documentElement.dataset.themeEdition=!shell?'modern':active==='experimental'?'custom':active==='vice_sunset'?'modern':edition;};
  const observer=new MutationObserver(update);observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['data-color-theme']});update();return()=>observer.disconnect();
 },[edition]);
 return {edition,setEdition:(next:ThemeEdition)=>setState({uid,sessionId,edition:next})};
}
