import {TransferPacer,transferDelay,transferSlot} from "@/lib/transfer-client";
const COMPLETE='chatbox-video-v1:',PARTIAL='chatbox-download-v1:';
const pendingCacheWrites = new Map<string,Promise<void>>();
function safeUrl(url:string){try{const parsed=new URL(url,location.origin);return parsed.origin===location.origin&&/^\/api\/chats\/[^/]+\/messages\/[^/]+\/file$/.test(parsed.pathname)?parsed.href:null;}catch{return null;}}
export async function readVideoCache(user:string,url:string):Promise<Blob|null>{
 const key=safeUrl(url);if(!key||!user||typeof caches==='undefined')return null;
 try{await pendingCacheWrites.get(user+':'+key);for(const prefix of [COMPLETE,'chatbox-media-v2:']){const response=await(await caches.open(prefix+user)).match(key);if(response)return await response.blob();}}catch{}return null;
}
/** Reuse original-quality uploads without requesting the same bytes again.
 * Playback cache stays separate from files explicitly saved by the user. */
export async function storeUploadedVideo(user:string,url:string,blob:Blob):Promise<void>{
 const key=safeUrl(url);if(!key||!user||typeof caches==='undefined'||!(/^(audio|video)\//.test(blob.type))||!blob.size||blob.size>64*1048576)return;
 const id=user+':'+key;
 const write=caches.open(COMPLETE+user).then(cache=>cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type,'Content-Length':String(blob.size)}}))).catch(()=>{});
 pendingCacheWrites.set(id,write);
 try{await write;}finally{if(pendingCacheWrites.get(id)===write)pendingCacheWrites.delete(id);}
}
export async function hasVideoDownload(user:string,url:string){const key=safeUrl(url);if(!key||typeof caches==='undefined')return false;try{return Boolean(await(await caches.open(PARTIAL+user)).match(key));}catch{return false;}}
type Manifest={total:number;count:number;mime:string;etag:string;expiresAt?:number};
const running=new Map<string,Promise<Blob>>();
export async function downloadVideo(user:string,url:string,onProgress:(percent:number)=>void,signal?:AbortSignal):Promise<Blob>{
 const id=user+':'+url,existing=running.get(id);if(existing)return existing;
 const promise=downloadAttachment(user,url,onProgress,signal);running.set(id,promise);
 try{return await promise;}finally{running.delete(id);}
}
async function downloadAttachment(user:string,url:string,onProgress:(percent:number)=>void,signal?:AbortSignal):Promise<Blob>{
 const key=safeUrl(url);if(!key)throw Error('Invalid video URL');
 const cached=await readVideoCache(user,url);if(cached){onProgress(100);return cached;}
 let cache:Cache|null=null,manifest:Manifest|null=null;
 try{cache=await caches.open(PARTIAL+user);const saved=await cache.match(key);if(saved)manifest=await saved.json();}catch{}
 const chunkKey=(index:number)=>{const u=new URL(key);u.searchParams.set('chatbox-chunk',String(index));return u.href;};
 if(manifest&&(!manifest.expiresAt||manifest.expiresAt<Date.now())){
  if(cache){for(let i=0;i<manifest.count;i++)await cache.delete(chunkKey(i));await cache.delete(key);}manifest=null;
 }
 const chunks:Blob[]=[];let received=0;
 const pacer=new TransferPacer();
 async function probe(){const start=performance.now();try{await fetch(key!,{method:'HEAD',credentials:'include',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(5000)]):AbortSignal.timeout(5000)});}catch(e){if(signal?.aborted)throw e;}pacer.observeRtt(performance.now()-start);}
 await transferSlot(probe);
 if(manifest&&cache){for(let i=0;i<manifest.count;i++){const response=await cache.match(chunkKey(i));if(!response)break;const blob=await response.blob();chunks.push(blob);received+=blob.size;}manifest.count=chunks.length;}
 if(manifest)onProgress(Math.min(99,Math.floor(received/manifest.total*100)));
 // Ask the browser to preserve explicitly downloaded videos when storage permits.
 void navigator.storage?.persist?.().catch(()=>false);
 let failures=0;
 while(!manifest||received<manifest.total){
  const headers:Record<string,string>={Range:'bytes='+received+'-'+(received+pacer.chunkBytes-1)};
  if(received&&manifest?.etag)headers['If-Range']=manifest.etag;
  let part:{response:Response;blob:Blob};
  try {part=await transferSlot(async()=>{
   if(pacer.shouldProbe())await probe();
   const start=performance.now();
   const response=await fetch(key,{credentials:'include',priority:'low',headers,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(45000)]):AbortSignal.timeout(45000)});
   if(!response.ok)throw Object.assign(Error('Cannot download file ('+response.status+')'),{status:response.status});
   const blob=await response.blob();await pacer.pause(blob.size,performance.now()-start,signal);return {response,blob};
  });
  failures=0;
  }catch(error){
   const status=(error as {status?:number}).status;
   if(signal?.aborted || ++failures>3 || (status && ![408,429].includes(status) && status<500))throw error;
   await transferDelay(400*2**(failures-1),signal);continue;
  }
  const {response,blob}=part;
  if(!response.ok)throw Error('Cannot download video ('+response.status+')');
  if(response.status===200){chunks.length=0;received=0;chunks.push(blob);received=blob.size;manifest={total:received,count:1,mime:blob.type,etag:response.headers.get('etag')||''};break;}
  const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(response.headers.get('content-range')||'');
  if(!range||Number(range[1])!==received)throw Error('Invalid video download range');
  const total=Number(range[3]),etag=response.headers.get('etag')||'';
  if(manifest&&(manifest.total!==total||(manifest.etag&&etag&&manifest.etag!==etag))){chunks.length=0;received=0;manifest=null;continue;}
  if(blob.size!==Number(range[2])-Number(range[1])+1||!blob.size)throw Error('Incomplete video download');
  manifest??={total,count:0,mime:response.headers.get('content-type')||'video/mp4',etag};
  if(cache){try{await cache.put(chunkKey(chunks.length),new Response(blob,{headers:{'Content-Length':String(blob.size)}}));await cache.put(key,new Response(JSON.stringify({...manifest,count:chunks.length+1,expiresAt:Date.now()+30*60*1000}),{headers:{'Content-Type':'application/json'}}));}catch{cache=null;}}
  chunks.push(blob);received+=blob.size;manifest.count=chunks.length;onProgress(Math.min(99,Math.floor(received/total*100)));
 }
 const result=new Blob(chunks,{type:manifest!.mime});
 try{const complete=await caches.open(COMPLETE+user);await complete.put(key,new Response(result,{headers:{'Content-Type':result.type,'Content-Length':String(result.size)}}));if(cache){await cache.delete(key);for(let i=0;i<chunks.length;i++)await cache.delete(chunkKey(i));}}catch{/* Download remains playable when browser storage is full. */}
 onProgress(100);return result;
}
