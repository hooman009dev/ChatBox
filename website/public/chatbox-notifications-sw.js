// Persistent display/click handling. New events are fetched by the open app.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(Promise.all([self.clients.claim(),migratePresetAssets()])));
self.addEventListener('notificationclick',event=>{
  event.notification.close();const data=event.notification.data||{};
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=windows.find(w=>new URL(w.url).origin===self.location.origin);
    if(client){await client.focus();client.postMessage({type:'chatbox:notification-click',...data});return;}
    const url=new URL('/',self.location.origin);
    if(data.chatId){url.hash=data.chatId;url.searchParams.set('notificationChat',data.chatId);if(data.messageId)url.searchParams.set('notificationMessage',data.messageId);}
    if(data.userId)url.searchParams.set('notificationUser',data.userId);
    await self.clients.openWindow(url.href);
  })());
});

// Public artwork has its own persistent bucket. It never contains account data.
const ASSET_CACHE='chatbox-assets-v1',assetWrites=new Map();
const EMOJI_CACHE='chatbox-emoji-v1';
const mediaUsers=new Map(),mediaGenerations=new Map(),mediaWrites=new Map(),mediaPending=new Map(),identityPending=new Map();
function assetPath(url){return /^\/(emoji|wallpapers|fonts|effects|icons|onboarding)\//.test(url.pathname);}
function presetPath(url){return /^\/avatars\/(themes|placeholders)\/[a-z_]+(?:-small)?\.(png|webp)$/.test(url.pathname);}
// Preset URLs are immutable public artwork. Preserve copies saved by older
// workers without mixing private profile/upload responses into this bucket.
async function migratePresetAssets(){
 try{const assets=await caches.open(ASSET_CACHE);for(const name of await caches.keys()){
  if(!name.startsWith('chatbox-media-v2:'))continue;const old=await caches.open(name);
  for(const key of await old.keys()){
   const url=new URL(key.url);if(url.origin!==self.location.origin||!presetPath(url)||await assets.match(key))continue;
   const response=await old.match(key);if(response?.ok&&response.headers.get('content-type')?.startsWith('image/'))await assets.put(key,response);
  }
 }}catch{/* Cache quotas never prevent worker activation or normal requests. */}
}
function mediaPath(url){return url.pathname==='/api/me/wallpaper'&&url.searchParams.get('image')==='1'||/^\/api\/(users\/[^/]+\/avatar|chats\/channel\/[^/]+\/avatar|chats\/[^/]+\/messages\/[^/]+\/(file|preview))$/.test(url.pathname)||/^\/(avatars|uploads|stickers)\//.test(url.pathname);}
self.addEventListener('message',event=>{
 const d=event.data||{},client=event.source;if(!client)return;
 if(d.type==='chatbox:media-user'){if(d.userId)mediaUsers.set(client.id,String(d.userId));else mediaUsers.delete(client.id);event.ports?.[0]?.postMessage({ok:true});}
 if(d.type==='chatbox:media-clear'&&mediaUsers.get(client.id)===d.userId){
  mediaGenerations.set(d.userId,(mediaGenerations.get(d.userId)||0)+1);
  event.waitUntil((async()=>{await(mediaWrites.get(d.userId)||Promise.resolve()).catch(()=>{});await caches.delete('chatbox-media-v2:'+d.userId);event.ports?.[0]?.postMessage({ok:true});})());
 }
});
// A worker can restart between two image requests. Recover the current account
// from that exact tab instead of persisting a potentially stale login identity.
function identifyClient(id){
 if(mediaUsers.has(id))return Promise.resolve(mediaUsers.get(id));
 if(!id||!self.clients?.get||typeof MessageChannel==='undefined')return Promise.resolve(null);
 if(identityPending.has(id))return identityPending.get(id);
 const job=(async()=>{const client=await self.clients.get(id);if(!client)return null;
  return new Promise(resolve=>{const channel=new MessageChannel();let done=false;const finish=user=>{if(done)return;done=true;clearTimeout(timer);channel.port1.close();if(user)mediaUsers.set(id,String(user));resolve(user?String(user):null);};const timer=setTimeout(()=>finish(null),1200);channel.port1.onmessage=event=>finish(event.data?.userId);client.postMessage({type:'chatbox:media-identify'},[channel.port2]);});
 })().finally(()=>identityPending.delete(id));identityPending.set(id,job);return job;
}
async function trim(cache,maxBytes,maxItems){let bytes=0;const keys=await cache.keys();for(let i=keys.length-1;i>=0;i--){const entry=await cache.match(keys[i]);bytes+=Number(entry?.headers.get('Content-Length')||0);if(bytes>maxBytes||keys.length-1-i>=maxItems)await cache.delete(keys[i]);}}
async function refreshAsset(request,cache){
 if(assetWrites.has(request.url))return(await assetWrites.get(request.url)).clone();
 const work=(async()=>{const response=await fetch(request);if(response.ok&&response.status===200){const length=Number(response.headers.get('content-length')||0),mime=response.headers.get('content-type')||'';
  if(length<=2*1048576&&/^(image\/|font\/|application\/(?:font|octet-stream|vnd\.ms-fontobject))/.test(mime)){
   const blob=await response.clone().blob();if(blob.size<=2*1048576){await cache.put(request.url,new Response(blob,{headers:{'Content-Type':mime,'Content-Length':String(blob.size),'X-ChatBox-Cached-At':String(Date.now())}}));if((await cache.keys()).length%32===0)await trim(cache,96*1048576,4096);}
  }
 }return response;})().finally(()=>assetWrites.delete(request.url));assetWrites.set(request.url,work);return(await work).clone();
}
self.addEventListener('fetch',event=>{
 const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==self.location.origin)return;
 if(/^\/emoji\/[a-z0-9_-]+\.png$/i.test(url.pathname)){
  event.respondWith((async()=>{
   const cache=await caches.open(EMOJI_CACHE),stored=await cache.match(request.url);if(stored)return stored;
   const old=await(await caches.open(ASSET_CACHE)).match(request.url);
   if(old){try{await cache.put(request.url,old.clone());}catch{}return old;}
   // Immutable catalogue artwork: no daily network refresh and no full-cache
   // enumeration on the image-loading path. Cached images work after restart.
   const response=await fetch(request);
   if(response.ok&&response.status===200&&response.headers.get('content-type')?.startsWith('image/'))try{await cache.put(request.url,response.clone());}catch{}
   return response;
  })());return;
 }
 if(presetPath(url)){
  event.respondWith((async()=>{const cache=await caches.open(ASSET_CACHE),stored=await cache.match(request.url);return stored||refreshAsset(request,cache);})());return;
 }
 if(assetPath(url)){
  event.respondWith((async()=>{const cache=await caches.open(ASSET_CACHE),stored=await cache.match(request.url);
   if(stored){if(Date.now()-Number(stored.headers.get('X-ChatBox-Cached-At')||0)>86400000)event.waitUntil(refreshAsset(request,cache).catch(()=>{}));return stored;}
   return refreshAsset(request,cache);
  })());return;
 }
 if(!mediaPath(url))return;
 event.respondWith((async()=>{const user=await identifyClient(event.clientId);if(!user)return fetch(request);const generation=mediaGenerations.get(user)||0;
  const cache=await caches.open('chatbox-media-v2:'+user),key=new Request(url.href),range=request.headers.get('range'),stored=await cache.match(key);
  if(stored&&range){const match=/^bytes=(\d*)-(\d*)$/.exec(range),blob=await stored.blob();if(match){const start=match[1]?Number(match[1]):Math.max(0,blob.size-Number(match[2])),end=match[1]&&match[2]?Math.min(Number(match[2]),blob.size-1):blob.size-1;if(start>end||start>=blob.size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+blob.size}});return new Response(blob.slice(start,end+1),{status:206,headers:{'Content-Type':stored.headers.get('Content-Type'),'Content-Length':String(end-start+1),'Content-Range':`bytes ${start}-${end}/${blob.size}`,'Accept-Ranges':'bytes'}});}}
  async function refresh(){
   let response;try{response=await fetch(request);}catch(error){if(stored)return stored;throw error;}
   if(!response.ok){if([401,403,404,410].includes(response.status))await cache.delete(key);return response;}
   const length=Number(response.headers.get('content-length')||0),mime=response.headers.get('content-type')||'',contentRange=response.headers.get('content-range'),full=response.status===200||response.status===206&&contentRange===`bytes 0-${length-1}/${length}`;
   // Never drop a displayed image merely because another six writes are busy.
   // A streamed image may have no Content-Length; enforce its limit on the blob.
   const image=mime.startsWith('image/');
   if(length<=64*1048576&&(image||length>0&&mime.startsWith('video/')&&(mediaPending.get(user)||0)<6)&&full){mediaPending.set(user,(mediaPending.get(user)||0)+1);const copy=response.clone();const job=(mediaWrites.get(user)||Promise.resolve()).catch(()=>{}).then(async()=>{if((mediaGenerations.get(user)||0)!==generation)return;const blob=await copy.blob();if((mediaGenerations.get(user)||0)!==generation||blob.size>64*1048576)return;await cache.put(key,new Response(blob,{headers:{'Content-Type':mime,'Content-Length':String(blob.size),'Accept-Ranges':'bytes','X-ChatBox-Cached-At':String(Date.now())}}));if((mediaPending.get(user)||0)===1)await trim(cache,240*1048576,200);}).finally(()=>mediaPending.set(user,Math.max(0,(mediaPending.get(user)||1)-1)));mediaWrites.set(user,job);event.waitUntil(job.catch(()=>{}));}
   return response;
  }
  if(stored&&!range){const saved=Number(stored.headers.get('X-ChatBox-Cached-At')||0),ttl=/\/(?:file|preview)$/.test(url.pathname)?86400000:300000;
   if(!saved||Date.now()-saved>=ttl)event.waitUntil(refresh().catch(()=>{}));return stored;
  }
  return refresh();
 })());
});
