'use client';
import {useEffect,useRef,useState} from 'react';
import {nativeConfig} from '../packages/chatbox-client/runtime';
import {SiteSelect} from './SiteSelect';
import {UiIcon} from './UiIcon';
type Mode='direct'|'system';
export function NetworkSettings({fa}:{fa:boolean}){const[mode,setMode]=useState<Mode>('direct'),[busy,setBusy]=useState(false),[error,setError]=useState('');useEffect(()=>{void window.chatboxNative?.request('getNetworkSettings').then(v=>setMode((v as {mode:Mode}).mode)).catch(()=>setError(fa?'تنظیم شبکه دریافت نشد.':'Could not load network settings.'));},[]);return <section className="settingsQualityCard networkSettings"><h4><UiIcon name="signal"/>{fa?'اتصال کپ‌تاک':'CupTalk connection'}</h4><p>{fa?'روش اتصال همین برنامه را انتخاب کنید. تنظیم VPN سیستم تغییر نمی‌کند.':'Choose how this app connects. This does not change your system VPN.'}</p><SiteSelect aria-label={fa?'روش اتصال':'Connection mode'} value={mode} disabled={busy} onChange={async e=>{const value=e.target.value as Mode;setBusy(true);setError('');try{await window.chatboxNative?.request('setNetworkSettings',{mode:value});setMode(value);window.dispatchEvent(new Event('chatbox:network-settings'));}catch{setError(fa?'تغییر اتصال انجام نشد.':'Could not change the connection.');}finally{setBusy(false);}}}><option value="direct">{fa?'مستقیم (پیش‌فرض)':'Direct (default)'}</option><option value="system">{fa?'پروکسی سیستم':'System proxy'}</option></SiteSelect>{error&&<p role="alert">{error}</p>}</section>;}
// A notice is offered at most once per browser/app visit, even if React remounts
// the workspace. A permanent opt-out remains a separate device preference.
const offeredThisDocument=new Set<string>();
const visibleThisDocument=new Set<string>();
function offered(key:string){
 if(offeredThisDocument.has(key))return true;
 try{if(localStorage.getItem('chatbox:network-notice-disabled')==='1')return true;}catch{}
 try{return sessionStorage.getItem(key)==='1';}catch{return false;}
}
function rememberOffer(key:string){
 offeredThisDocument.add(key);
 try{sessionStorage.setItem(key,'1');}catch{}
}
export function NetworkNotice({fa,userId}:{fa:boolean;userId:string}){
 const [open,setOpen]=useState(false),[skip,setSkip]=useState(false);
 const native=Boolean(nativeConfig()),key='chatbox:network-notice-visit:v2:'+(native?'app:':'web:')+userId;
 const pending=useRef(false),generation=useRef(0),request=useRef<AbortController|null>(null);
 const cancel=()=>{generation.current++;request.current?.abort();request.current=null;pending.current=false;};
 useEffect(()=>{
  let live=true,ownsVisible=false;setOpen(false);setSkip(false);
  const check=async()=>{
   if(!live||document.hidden||offered(key)||pending.current)return;
   const ticket=++generation.current,controller=new AbortController();request.current=controller;pending.current=true;
   try{
    if(native){const value=await window.chatboxNative?.request('getNetworkSettings') as {mode?:Mode};if(value?.mode!=='system')return;}
    if(!live||ticket!==generation.current||controller.signal.aborted||offered(key))return;
    const response=await fetch('/api/network/status',{cache:'no-store',signal:controller.signal});if(!response.ok)return;
    const value=await response.json();
    // Recheck after every async boundary: an old response cannot reopen a
    // dismissed notice or claim a second instance in the same document.
    if(live&&ticket===generation.current&&!controller.signal.aborted&&value.iran===false&&!offered(key)&&!visibleThisDocument.has(key)){
     visibleThisDocument.add(key);ownsVisible=true;setOpen(true);
    }
   }catch{}finally{if(ticket===generation.current){pending.current=false;request.current=null;}}
  };
  const changed=()=>{cancel();if(native){setOpen(false);if(ownsVisible){visibleThisDocument.delete(key);ownsVisible=false;}}void check();};
  const online=()=>void check();
  void check();window.addEventListener('chatbox:network-settings',changed);window.addEventListener('online',online);
  const timer=setInterval(()=>void check(),60000);
  return()=>{live=false;cancel();if(ownsVisible)visibleThisDocument.delete(key);clearInterval(timer);window.removeEventListener('chatbox:network-settings',changed);window.removeEventListener('online',online);};
 },[key,native]);
 const dismiss=()=>{
  rememberOffer(key);visibleThisDocument.delete(key);cancel();
  if(skip)try{localStorage.setItem('chatbox:network-notice-disabled','1');}catch{}
  setOpen(false);
 };
 if(!open)return null;
 return <div className="networkNotice" role="dialog" aria-modal="false" aria-labelledby="network-notice-title" dir={fa?'rtl':'ltr'}>
  <span className="networkNoticeIcon"><UiIcon name="signal"/></span><div>
   <strong id="network-notice-title">{fa?'اتصال سریع‌تر به کپ‌تاک':'A faster CupTalk connection'}</strong>
   <p>{native?(fa?'اتصال شما از خارج ایران دیده می‌شود. برای اتصال مستقیم، در تنظیمات برنامه «پروکسی سیستم» را به «مستقیم» تغییر دهید.':'Your connection appears outside Iran. For a direct connection, change System proxy to Direct in Application settings.'):(fa?'اتصال شما از خارج ایران دیده می‌شود. اگر از VPN استفاده می‌کنید، ممکن است کپ‌تاک کندتر شود؛ برای تجربهٔ بهتر، اتصال بدون VPN را امتحان کنید.':'Your connection appears outside Iran. If you use a VPN, CupTalk may be slower; try connecting without it for a better experience.')}</p>
   <label><input type="checkbox" checked={skip} onChange={e=>setSkip(e.target.checked)}/>{fa?'دیگر نمایش نده':'Do not show again'}</label>
   <button type="button" className="primaryBtn" onClick={dismiss}>{fa?'باشه':'OK'}</button>
  </div>
 </div>;
}
