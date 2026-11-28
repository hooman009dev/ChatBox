// Small sequential requests leave space for chat/call traffic and limit retransmission.
export const TRANSFER_CHUNK=512*1024;
const pendingUploads: Array<() => void> = [];
let activeUploads = 0;

export async function uploadJob<T>(work: () => Promise<T>): Promise<T> {
 await new Promise<void>(resolve => {
  const start = () => { activeUploads++; resolve(); };
  if (activeUploads < 1) start();
  else pendingUploads.push(start);
 });
 try { return await work(); }
 finally {
  activeUploads--;
  pendingUploads.shift()?.();
 }
}
let transferQueue=Promise.resolve();
export async function transferSlot<T>(work:()=>Promise<T>):Promise<T>{
 const previous=transferQueue;let release!:()=>void;transferQueue=new Promise<void>(resolve=>{release=resolve;});
 await previous;try{return await work();}finally{release();}
}
export function transferDelay(ms:number,signal?:AbortSignal){return new Promise<void>((resolve,reject)=>{
 if(signal?.aborted){reject(Error('Upload canceled.'));return;}
 const done=()=>{signal?.removeEventListener('abort',abort);resolve();};
 const timer=setTimeout(done,Math.max(0,ms));const abort=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(Error('Upload canceled.'));};signal?.addEventListener('abort',abort,{once:true});
});}
export class TransferPacer{
 private chunk=64*1024;
 private bestRtt:number;
 private rtt:number;
 private lastProbe=performance.now();
 constructor(initialRtt=50){this.bestRtt=this.rtt=Math.max(1,initialRtt);}
 get chunkBytes(){return this.chunk;}
 shouldProbe(){return performance.now()-this.lastProbe>3000;}
 observeRtt(ms:number){this.lastProbe=performance.now();this.bestRtt=Math.min(this.bestRtt,Math.max(1,ms));this.rtt=Math.max(1,ms);}
 private congested(){return this.rtt>this.bestRtt*1.6&&this.rtt-this.bestRtt>100;}
 async pause(bytes:number,elapsed:number,signal?:AbortSignal){
  // No fixed bytes/sec ceiling: grow on fast links, bound each burst and leave
  // a small idle share. A separate tiny metadata probe detects queueing delay.
  const congested=this.congested(),payload=Math.max(5,elapsed-this.bestRtt),target=Math.max(160,this.bestRtt*1.25);
  const desired=Math.round(bytes/payload*target/(16*1024))*16*1024;
  this.chunk=Math.max(16*1024,Math.min(congested?128*1024:TRANSFER_CHUNK,this.chunk*2,Math.max(this.chunk/2,desired)));
  await transferDelay(Math.max(1,elapsed*(congested?.55:.12)),signal);
 }
}

type Session={id:string;offset:number;expiresAt:number};
const sessions=new Map<string,Session>();
const fileKeys=new WeakMap<File,string>();
export function uploadFileKey(file:File){let key=fileKeys.get(file);if(!key){key=crypto.randomUUID();fileKeys.set(file,key);}return key;}
async function request(url:string,options:RequestInit={}):Promise<Session>{
 const response=await fetch(url,{credentials:'include',...options});
 const data=await response.json();if(!response.ok)throw Object.assign(Error(data.error||'Upload failed.'),{status:response.status});return data;
}
const endpoint=(id:string)=>'/api/uploads/resumable?id='+encodeURIComponent(id);
export async function discardResumableUpload(key:string){
 const session=sessions.get(key);sessions.delete(key);if(!session)return;
 // A finalization or chunk may still be leaving the server when the user cancels.
 for(let i=0;i<8;i++){
  try{const r=await fetch(endpoint(session.id),{method:'DELETE',credentials:'include',keepalive:true});if(r.ok||r.status===404||r.status===410)return;if(r.status!==409)return;}catch{return;}
  await transferDelay(1000*(i+1));
 }
}
export async function stageUpload(file:File,key:string,signal:AbortSignal,onProgress?:(n:number)=>void){
 const metadataStart=performance.now();
 let session=sessions.get(key);
 if(session){try{session=await request(endpoint(session.id),{signal});}catch(e){if([404,410].includes((e as {status?:number}).status||0)){sessions.delete(key);session=undefined;}else throw e;}}
 // Don't abort creation: retain its token even if cancellation arrives while it is in flight.
 if(!session){session=await request('/api/uploads/resumable',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:file.name,mime:file.type,size:file.size}),signal:AbortSignal.timeout(30000)});sessions.set(key,session);}
 const pacer=new TransferPacer(performance.now()-metadataStart);
 try{
  onProgress?.(Math.min(99,Math.floor(session.offset/file.size*100)));
  let retries=0;
  while(session.offset<file.size){
   if(signal.aborted)throw Error('Upload canceled.');
   const offset=session.offset;
   const bytes=file.slice(offset,offset+pacer.chunkBytes);
   try {
   session=await transferSlot(async()=>{
    if(pacer.shouldProbe()){const before=performance.now();try{await request(endpoint(session!.id),{signal:AbortSignal.any([signal,AbortSignal.timeout(5000)])});}catch(e){if(signal.aborted)throw e;}pacer.observeRtt(performance.now()-before);}
    const start=performance.now();
    const result=await request(endpoint(session!.id)+'&offset='+offset,{method:'PATCH',priority:'low',headers:{'Content-Type':'application/octet-stream'},body:bytes,signal:AbortSignal.any([signal,AbortSignal.timeout(45000)])});
    await pacer.pause(bytes.size,performance.now()-start,signal);return result;
   });
   retries=0;
   } catch(error) {
    const status=(error as {status?:number}).status;
    if(signal.aborted || ++retries>3 || (status && ![408,409,429].includes(status) && status<500)) throw error;
    await transferDelay(400*2**(retries-1),signal);
    session=await request(endpoint(session.id),{signal:AbortSignal.any([signal,AbortSignal.timeout(15000)])});
   }
   sessions.set(key,session);onProgress?.(Math.min(99,Math.floor(session.offset/file.size*100)));
  }
  if(signal.aborted)throw Error('Upload canceled.');return session.id;
 }catch(e){if(signal.aborted){await discardResumableUpload(key);throw Error('Upload canceled.');}throw e;}
}
