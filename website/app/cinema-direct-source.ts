/** All network requests here run on the viewing device, never on ChatBox. */
export async function inspectDirectMovie(url:string,signal:AbortSignal){
 let container=/\.mkv(?:[?#]|$)/i.test(url),canInspect=false;
 try{
  const head=await fetch(url,{method:'HEAD',signal});
  if(!head.ok)return {container:false,canInspect:false};
  const mime=head.headers.get('content-type')||'';
  container=container||/matroska|webm/i.test(mime)||/\.mkv/i.test(head.headers.get('content-disposition')||'');
  canInspect=Number(head.headers.get('content-length'))>0;
  if(container||/octet-stream|binary|php|^$/i.test(mime)){
   const probe=await fetch(url,{headers:{Range:'bytes=0-3'},signal}),reader=probe.body?.getReader();
   try{if(probe.status!==206)return {container:false,canInspect:false};const first=await reader?.read(),bytes=first?.value;
    container=container||!!bytes&&bytes.length>=4&&bytes[0]===0x1a&&bytes[1]===0x45&&bytes[2]===0xdf&&bytes[3]===0xa3;
   }finally{await reader?.cancel().catch(()=>{});}
  }
 }catch{if(signal.aborted)throw Error('Movie source changed.');return {container:false,canInspect:false};}
 return {container,canInspect};
}

/** Keep account-protected ChatBox files on the authenticated native API path.
 * Bypass the device proxy only for the explicitly requested download providers. */
export function moviePlaybackURL(raw:string,native?:{publicOrigin:string;capabilities:Record<string,boolean>}){
 if(!native)return raw;
 try{const url=new URL(raw);
  if(url.origin===native.publicOrigin&&(/^\/uploads\//.test(url.pathname)||/^\/api\/chats\/[^/]+\/messages\/[^/]+\/(?:file|preview)$/.test(url.pathname)))return url.pathname+url.search;
  const direct=['fj-ios.com','tdmm2.ir'].some(host=>url.hostname===host||url.hostname.endsWith('.'+host));
  if(native.capabilities.cinemaDirect&&direct&&!/\.m3u8(?:[?#]|$)/i.test(raw))return '/__native/cinema?url='+encodeURIComponent(raw);
 }catch{}return raw;
}
