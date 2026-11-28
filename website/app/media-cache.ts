const PREFIX='chatbox-photo-v1:';
const MAX_BYTES=120*1024*1024;
const MAX_ITEMS=80;
function safeUrl(url:string){try{const parsed=new URL(url,location.origin);return parsed.origin===location.origin&&/^\/api\/chats\/[^/]+\/messages\/[^/]+\/(file|preview)$/.test(parsed.pathname)?parsed.href:null;}catch{return null;}}
export async function readPhotoCache(userId:string,url:string):Promise<Blob|null>{
  const key=safeUrl(url);if(!key||!userId||typeof caches==='undefined')return null;
  try{const response=await(await caches.open(PREFIX+userId)).match(key);return response?await response.blob():null;}catch{return null;}
}
export async function storePhotoCache(userId:string,url:string,blob:Blob){
  const key=safeUrl(url);if(!key||!userId||!blob.type.startsWith('image/')||blob.size>MAX_BYTES||typeof caches==='undefined')return;
  try{const cache=await caches.open(PREFIX+userId);await cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type,'Content-Length':String(blob.size)}}));const keys=await cache.keys();let bytes=0;for(const request of [...keys].reverse()){const entry=await cache.match(request);bytes+=Number(entry?.headers.get('Content-Length')||0);if(bytes>MAX_BYTES||keys.indexOf(request)<keys.length-MAX_ITEMS)await cache.delete(request);}}catch{/* Quota/private mode never blocks viewing. */}
}
export async function clearPhotoCache(userId:string){
 if(typeof caches==='undefined')return;
 if(navigator.serviceWorker?.controller)await new Promise<void>((resolve,reject)=>{const channel=new MessageChannel(),timer=setTimeout(()=>{channel.port1.close();reject(Error('Cache worker timeout'));},5000);channel.port1.onmessage=()=>{clearTimeout(timer);channel.port1.close();resolve();};navigator.serviceWorker.controller!.postMessage({type:'chatbox:media-clear',userId},[channel.port2]);});
 await Promise.all((await caches.keys()).filter(n=>n===PREFIX+userId||n==='chatbox-media-v2:'+userId||n==='chatbox-video-v1:'+userId||n==='chatbox-download-v1:'+userId).map(n=>caches.delete(n)));
}
export async function mediaCacheBytes(userId:string){if(typeof caches==='undefined')return 0;let bytes=0;for(const name of await caches.keys()){if(name!==PREFIX+userId&&name!=='chatbox-media-v2:'+userId&&name!=='chatbox-video-v1:'+userId&&name!=='chatbox-download-v1:'+userId)continue;const cache=await caches.open(name);for(const key of await cache.keys()){const response=await cache.match(key);if(response)bytes+=Number(response.headers.get('Content-Length')||0);}}return bytes;}

