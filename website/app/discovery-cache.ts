import {nativeConfig} from '../packages/chatbox-client/runtime';
import type {PublicUser,PublicChannel} from '../lib/types';
export type DiscoveryResult={users:PublicUser[];channels:PublicChannel[]};
const entries=new Map<string,{value:DiscoveryResult;at:number}>(),pending=new Map<string,Promise<DiscoveryResult>>();
const key=(user:string,mode:string,q:string)=>JSON.stringify([user,mode,q]);
export function cachedDiscovery(user:string,mode:string,q:string){return entries.get(key(user,mode,q))?.value;}
export async function loadDiscovery(user:string,mode:string,q:string,all=false):Promise<DiscoveryResult>{
 const id=key(user,mode,q)+(all?':all':''),cached=entries.get(id);if(cached&&Date.now()-cached.at<30000)return cached.value;
 const active=pending.get(id);if(active)return active;
 const clean=q.trim().replace(/^[@#]+/,''),term=mode==='channels'?'#'+clean:mode==='users'?'@'+clean:q;
 const task=fetch(clean?`/api/users/search?q=${encodeURIComponent(term)}&scope=${mode}${all?'&all=1':''}`:`/api/discovery${all?'?all=1':''}`,{credentials:'include',cache:'no-store'}).then(async response=>{if(!response.ok)throw Error('Discovery unavailable');const body=await response.json();const value={users:mode==='channels'?[]:body.users??[],channels:mode==='users'?[]:body.channels??[]};entries.set(id,{value,at:Date.now()});while(entries.size>24)entries.delete(entries.keys().next().value!);return value;}).finally(()=>pending.delete(id));pending.set(id,task);return task;
}
function seed(user:string,value:DiscoveryResult,at:number){for(const mode of ['all','users','channels']){const id=key(user,mode,'');if(at===0&&entries.has(id))continue;entries.set(id,{value:{users:mode==='channels'?[]:value.users,channels:mode==='users'?[]:value.channels},at});}}
export function warmDiscovery(user:string){
 if(nativeConfig())void fetch('/api/discovery?cacheOnly=1',{credentials:'include',cache:'no-store'}).then(async response=>{if(response.status===200&&response.headers.get('X-ChatBox-Cached')==='1'){const value=await response.json();seed(user,{users:value.users??[],channels:value.channels??[]},0);}}).catch(()=>{});
 void loadDiscovery(user,'all','').then(value=>seed(user,value,Date.now())).catch(()=>{});
}
