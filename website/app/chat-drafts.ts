"use client";
import {useLayoutEffect,useRef,useState} from 'react';
export const draftKey=(userId:string)=>`chatbox:chat-drafts:v1:${userId}`;
export function readChatDrafts(userId?:string):Record<string,string> {
  try{const saved=JSON.parse(localStorage.getItem(draftKey(userId||''))||'{}');return saved&&typeof saved==='object'&&!Array.isArray(saved)?Object.fromEntries(Object.entries(saved).filter(([,v])=>typeof v==='string'&&v.length>0)) as Record<string,string>:{};}catch{return {};}
}
export function useChatDrafts(userId:string|undefined,chatId:string,setText:(v:string)=>void,editing:boolean,onSwitch:()=>void) {
  const [stored,setStored]=useState<{userId?:string;values:Record<string,string>}>({values:{}});
  const callbacks=useRef({setText,onSwitch});callbacks.current={setText,onSwitch};
  useLayoutEffect(()=>{
    const values=readChatDrafts(userId);setStored({userId,values});callbacks.current.onSwitch();callbacks.current.setText(values[chatId]||'');
  },[userId,chatId]);
  const values=stored.userId===userId?stored.values:{};
  function save(id:string,value:string) {
    if(!userId||!id)return;
    const latest=readChatDrafts(userId);if(value)latest[id]=value;else delete latest[id];
    try{localStorage.setItem(draftKey(userId),JSON.stringify(latest));}catch{}
    setStored({userId,values:latest});
  }
  return {drafts:values,change:(value:string)=>{setText(value);if(!editing)save(chatId,value);},clear:(id=chatId)=>save(id,''),restore:()=>setText(readChatDrafts(userId)[chatId]||'')};
}
