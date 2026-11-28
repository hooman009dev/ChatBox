// A displayed emoji owns a durable copy, even before the service worker claims
// this page. Do not rely on the browser's evictable HTTP cache for offline art.
export const EMOJI_CACHE = 'chatbox-emoji-v1';
const loaded = new Map<string,string>();
const pending = new Map<string,Promise<string>>();
const queue: Array<()=>void> = [];
let running = 0;
function drain(){while(running<6&&queue.length){running++;queue.shift()!();}}
export function emojiArtwork(file:string):Promise<string>{
 if(!/^[a-z0-9_-]+\.png$/i.test(file))return Promise.reject(Error('Invalid emoji artwork'));
 const ready=loaded.get(file);if(ready)return Promise.resolve(ready);
 const active=pending.get(file);if(active)return active;
 const task=new Promise<string>((resolve,reject)=>{queue.push(()=>{
  void (async()=>{
   const url=new URL('/emoji/'+file,location.origin).href;
   let cache:Cache|undefined,response:Response|undefined;
   try{cache=await caches.open(EMOJI_CACHE);response=await cache.match(url);}catch{/* Storage may be unavailable in private browsing. */}
   if(!response){
    try{response=await(await caches.open('chatbox-assets-v1')).match(url);}catch{}
    if(!response)response=await fetch(url,{cache:'force-cache'});
    if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))throw Error('Emoji artwork unavailable');
    if(cache)try{await cache.put(url,response.clone());}catch{window.dispatchEvent(new Event('chatbox:emoji-storage-error'));}
   }
   const blob=await response.blob();if(!blob.size||!blob.type.startsWith('image/'))throw Error('Invalid emoji artwork response');
   const objectURL=URL.createObjectURL(blob);loaded.set(file,objectURL);return objectURL;
  })().then(resolve,reject).finally(()=>{running--;drain();});
 });drain();}).finally(()=>pending.delete(file));
 pending.set(file,task);return task;
}
