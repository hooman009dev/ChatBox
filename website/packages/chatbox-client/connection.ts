import {useSyncExternalStore} from 'react';
import {nativeConfig} from './runtime';
let offline=false;const listeners=new Set<()=>void>();
export function setNativeOffline(value:boolean){if(offline===value)return;offline=value;document.documentElement.dataset.nativeOffline=String(value);for(const notify of listeners)notify();if(!value)window.dispatchEvent(new Event('chatbox:native-online'));}
export function useNativeOffline(){return useSyncExternalStore(listener=>{listeners.add(listener);return()=>listeners.delete(listener);},()=>Boolean(nativeConfig())&&offline,()=>false);}
export function offlineMessage(){return localStorage.getItem('chatbox_site_language')==='en'?'Connect to the internet and try again.':'به اینترنت متصل شو و دوباره تلاش کن.';}
export function installNativeConnectivity(){
 if(!nativeConfig())return;
 const original=window.fetch.bind(window);
 window.fetch=async(input,init)=>{
  const url=new URL(typeof input==='string'?input:input instanceof URL?input.href:input.url,location.href),method=(init?.method||(input instanceof Request?input.method:'GET')).toUpperCase();
  if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return original(input,init);
  if(offline&&!['GET','HEAD'].includes(method)&&!url.pathname.startsWith('/api/auth/')&&!url.pathname.startsWith('/api/mobile/auth/'))return new Response(JSON.stringify({error:offlineMessage(),code:'native_offline'}),{status:503,headers:{'Content-Type':'application/json'}});
  try{const response=await original(input,init);const state=response.headers.get('X-ChatBox-Connection');if(state==='offline')setNativeOffline(true);else if(state==='online')setNativeOffline(false);return response;}
  catch(error){if(error instanceof DOMException&&error.name==='AbortError'&&init?.signal?.aborted)throw error;void probe();throw new Error(offlineMessage());}
 };
 let inFlight:Promise<void>|null=null;
 const probe=()=>{if(inFlight)return inFlight;inFlight=(async()=>{try{const r=await original('/__native/connection',{cache:'no-store',signal:AbortSignal.timeout(7000)});if(r.ok){const data=await r.json();if(typeof data.connected==='boolean')setNativeOffline(!data.connected);}}catch{/* A local probe failure alone does not establish loss of the backend. */}finally{inFlight=null;}})();return inFlight;};
 const poll=async()=>{await probe();setTimeout(()=>void poll(),4000);};void poll();window.addEventListener('online',()=>void probe());window.addEventListener('offline',()=>setNativeOffline(true));
 function blocks(target:Element){if(!offline)return false;const workspace=document.documentElement.dataset.nativeWorkspace;
  if(target.closest('.authWrap,.networkSettings'))return false;
  if(target.closest('.composer')||target.closest('.composerInputWrap'))return true;
  if(['appearance','editProfile'].includes(workspace||'')&&target.closest('.settingsPage')&&!target.closest('.settingsPageHead'))return true;
  return Boolean(target.closest('.settingsPage')&&target.closest('input,textarea,select,[role="radio"],[role="switch"],[role="checkbox"],.siteSelect,.dangerBtn,.primaryBtn'));
 }
 for(const name of ['click','change','beforeinput','keydown'])document.addEventListener(name,event=>{if(!(event.target instanceof Element)||!blocks(event.target))return;if(name==='keydown'&&['Tab','Escape','ArrowUp','ArrowDown','PageUp','PageDown'].includes((event as KeyboardEvent).key))return;event.preventDefault();event.stopImmediatePropagation();},true);
}
