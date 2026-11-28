"use client";
import {useEffect,useState} from "react";

const startKey="cuptalk:vice-sunset:133:published";
const duration=5*24*60*60*1000;
const active=(start:number)=>start>0 && Date.now()>=start && Date.now()<start+duration;

export function useSunsetEvent(uid?:string) {
  const [available,setAvailable]=useState(false);
  const [selection,setSelection]=useState<string|null>(null);
  const key=uid ? "cuptalk:vice-sunset:selected:"+uid : null;
  useEffect(()=>{
    if(!key){setAvailable(false);setSelection(null);return;}
    let start=0,stopped=false;
    const controller=new AbortController();
    try {start=Number(localStorage.getItem(startKey));} catch {}
    function refresh(){
      if(stopped)return;
      setAvailable(active(start));
      try {setSelection(localStorage.getItem(key!)==="1" ? key : null);} catch {}
    }
    refresh();
    async function readRelease(){
      try {
        const response=await fetch("/api/apps/release?metadata=2",{cache:"no-store",signal:controller.signal});
        if(!response.ok||stopped)return;
        const release=await response.json();
        if(stopped||release.version!=="1.1.5"||Number(release.files?.android?.buildNumber)!==133)return;
        const published=Date.parse(release.publishedAt);
        if(Number.isFinite(published)){
          start=start>0?Math.min(start,published):published;
          try {localStorage.setItem(startKey,String(start));} catch {}
          refresh();
        }
      } catch {}
    }
    if(!start)void readRelease();
    const timer=setInterval(()=>{refresh();if(!start)void readRelease();},60000);
    window.addEventListener("focus",refresh);
    window.addEventListener("storage",refresh);
    return ()=>{stopped=true;controller.abort();clearInterval(timer);window.removeEventListener("focus",refresh);window.removeEventListener("storage",refresh);};
  },[key]);
  function select(on:boolean){
    if(!key)return;
    try {if(on&&available)localStorage.setItem(key,"1");else localStorage.removeItem(key);} catch {}
    setSelection(on&&available?key:null);
  }
  return {available,selected:!!key&&available&&selection===key,select};
}
