import {promises as fs} from 'fs';
import path from 'path';
import {randomUUID} from 'crypto';
import {assertUploadAllowed} from './upload-access';

export const UPLOAD_IDLE_MS=30*60*1000;
export const UPLOAD_CHUNK_BYTES=512*1024;
const root=path.join(process.cwd(),'.chatbox-ops','resumable-uploads');
type Upload={id:string;userId:string;name:string;mime:string;size:number;offset:number;expiresAt:number};
const busy=new Set<string>();
class UploadLeaseBusy extends Error {
 constructor() { super('Upload is busy. Retry shortly.'); }
}
let allocationTail: Promise<unknown> = Promise.resolve();
const valid=(id:string)=>/^[a-f0-9-]{36}$/.test(id);
// Check every operation path before using it; never follow linked private storage.
async function directory(target:string){
 await fs.mkdir(target,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 const stat=await fs.lstat(target);if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('Unsafe upload storage.');
 await fs.chmod(target,0o700);
}
async function initialize(){await directory(path.dirname(root));await directory(root);await directory(path.join(root,'.locks'));}
function location(id:string){if(!valid(id))throw Error('Invalid upload.');return path.join(root,id);}
async function safeSession(id:string){await initialize();const dir=location(id);const stat=await fs.lstat(dir).catch(()=>null);if(!stat)throw Error('Upload expired. Retry to start again.');if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('Unsafe upload storage.');for(const name of ['meta.json','meta.tmp','data','cancelled']){const s=await fs.lstat(path.join(dir,name)).catch(()=>null);if(s&&(s.isSymbolicLink()||!s.isFile()))throw Error('Unsafe upload storage.');}return dir;}
async function locked<T>(id:string,work:()=>Promise<T>):Promise<T>{
 if(!valid(id)&&id!=='allocation')throw Error('Invalid upload.');
 if(busy.has(id))throw new UploadLeaseBusy();busy.add(id);
 let acquired=false,timer:ReturnType<typeof setInterval>|undefined;
 const lock=path.join(root,'.locks',id);
 try{
  await initialize();
  const existing=await fs.lstat(lock).catch(()=>null);
  if(existing){
   if(existing.isSymbolicLink()||!existing.isDirectory())throw Error('Unsafe upload storage.');
   // A crashed worker stops renewing its lease. Live processing keeps it renewed.
   if(Date.now()-existing.mtimeMs>120000)await fs.rmdir(lock).catch(()=>{});
  }
  try{await fs.mkdir(lock,{mode:0o700});acquired=true;}catch(e){if((e as NodeJS.ErrnoException).code==='EEXIST')throw new UploadLeaseBusy();throw e;}
  timer=setInterval(()=>{const now=new Date();void fs.utimes(lock,now,now).catch(()=>{});},15000);timer.unref();
  return await work();
 }finally{
  clearInterval(timer);
  if(acquired){
   if(valid(id)){
    const marker=await fs.lstat(path.join(location(id),'cancelled')).catch(()=>null);
    if(marker?.isFile()&&!marker.isSymbolicLink())await safeSession(id).then(dir=>fs.rm(dir,{recursive:true})).catch(()=>{});
   }
   await fs.rmdir(lock).catch(()=>{});
  }
  busy.delete(id);
 }
}
async function save(info:Upload){const dir=await safeSession(info.id);await fs.unlink(path.join(dir,'meta.tmp')).catch(e=>{if(e.code!=='ENOENT')throw e;});await fs.writeFile(path.join(dir,'meta.tmp'),JSON.stringify(info),{mode:0o600,flag:'wx'});await fs.rename(path.join(dir,'meta.tmp'),path.join(dir,'meta.json'));}
async function load(userId:string,id:string){
 const dir=await safeSession(id),info=JSON.parse(await fs.readFile(path.join(dir,'meta.json'),'utf8')) as Upload;
 if(info.userId!==userId)throw Error('Upload not found.');
 if(await fs.lstat(path.join(dir,'cancelled')).catch(()=>null))throw Error('Upload canceled.');
 if(info.expiresAt<=Date.now()){await fs.rm(dir,{recursive:true});throw Error('Upload expired. Retry to start again.');}
 assertUploadAllowed(userId,info.size);return info;
}
export async function cleanupUploads(){
 await initialize();
 for(const id of await fs.readdir(root)){
  if(!valid(id)||busy.has(id))continue;
  const candidate = location(id);
  const state = await fs.lstat(candidate).catch(() => null);
  if (!state?.isDirectory() || state.isSymbolicLink()) continue;
  const metadata = path.join(candidate,'meta.json');
  const metadataState = await fs.lstat(metadata).catch(() => null);
  if (metadataState && (!metadataState.isFile() || metadataState.isSymbolicLink())) continue;
  const snapshot = metadataState ? await fs.readFile(metadata,'utf8').then(value => JSON.parse(value) as Upload).catch(() => null) : null;
  if ((snapshot?.expiresAt ?? state.mtimeMs + UPLOAD_IDLE_MS) > Date.now()) continue;
  // Inspect without a lease first so the sweep never interrupts a live transfer.
  // Recheck after locking because another worker may have extended the deadline.
  await locked(id,async()=>{
   const dir=await safeSession(id);
   const info=await fs.readFile(path.join(dir,'meta.json'),'utf8').then(s=>JSON.parse(s) as Upload).catch(()=>null);
   const stat=await fs.stat(dir);
   if((info?.expiresAt??stat.mtimeMs+UPLOAD_IDLE_MS)<=Date.now())await fs.rm(dir,{recursive:true});
  }).catch(()=>{});
 }
}
// Periodic sweeping also runs when nobody starts a new upload. Survives restart via metadata.
const sweep=setInterval(()=>void cleanupUploads().catch(()=>{}),60*1000);sweep.unref();
void cleanupUploads().catch(()=>{});
export function beginUpload(userId:string,input:{name:string;mime:string;size:number}) {
 const allocate = () => locked('allocation', async () => {
 if(typeof input.name!=='string'||!input.name||input.name.length>255||typeof input.mime!=='string'||input.mime.length>200||!Number.isSafeInteger(input.size)||input.size<=0)throw Error('Invalid upload metadata.');
 assertUploadAllowed(userId,input.size);await cleanupUploads();
 let count=0,reserved=0;
 for (const id of await fs.readdir(root)) {
  if (!valid(id)) continue;
  // Finalization may discard a session while we count reserved storage.
  const dir = await safeSession(id).catch(error => {
   if (error instanceof Error && error.message.startsWith('Upload expired.')) return null;
   throw error;
  });
  if (!dir) continue;
  const info = await fs.readFile(path.join(dir,'meta.json'),'utf8').then(value => JSON.parse(value) as Upload).catch(() => null);
  if (info) { reserved += info.size; if (info.userId === userId) count++; }
 }
 if(count>=8||reserved+input.size>2*1024**3)throw Error('Temporary upload storage is busy. Cancel an old upload or try later.');
 const info:Upload={id:randomUUID(),userId,name:input.name,mime:input.mime,size:input.size,offset:0,expiresAt:Date.now()+UPLOAD_IDLE_MS};
 await directory(location(info.id));await fs.writeFile(path.join(location(info.id),'data'),new Uint8Array(),{mode:0o600,flag:'wx'});await save(info);return info;
 });
 const job = allocationTail.then(async () => {
  // Serialize within this worker and allow another worker's short disk lease
  // to finish. A full storage quota is returned immediately.
  for (let attempt = 0; attempt < 12; attempt++) {
   try { return await allocate(); }
   catch (error) {
    if (!(error instanceof UploadLeaseBusy) || attempt === 11) throw error;
    await new Promise(resolve => setTimeout(resolve, 150));
   }
  }
  throw new UploadLeaseBusy();
 });
 allocationTail = job.then(() => undefined, () => undefined);
 return job;
}
export async function uploadStatus(userId:string,id:string){return locked(id,async()=>{const info=await load(userId,id);info.expiresAt=Date.now()+UPLOAD_IDLE_MS;await save(info);return info;});}
export async function appendUpload(userId:string,id:string,offset:number,bytes:Uint8Array){return locked(id,async()=>{
 const info=await load(userId,id);
 if(!Number.isSafeInteger(offset)||offset!==info.offset)throw Error('Upload offset changed. Retry to resume.');
 if(!bytes.length||bytes.length>UPLOAD_CHUNK_BYTES||offset+bytes.length>info.size)throw Error('Invalid upload chunk.');
 const handle=await fs.open(path.join(await safeSession(id),'data'),'r+');
 try{await handle.truncate(info.offset);let written=0;while(written<bytes.length){const result=await handle.write(bytes,written,bytes.length-written,offset+written);if(!result.bytesWritten)throw Error('Cannot save upload.');written+=result.bytesWritten;}await handle.sync();}finally{await handle.close();}
 info.offset+=bytes.length;info.expiresAt=Date.now()+UPLOAD_IDLE_MS;await save(info);return info;
});}
export async function withUploadedFile<T>(userId:string,id:string,work:(file:File,assertActive:()=>Promise<void>)=>Promise<T>):Promise<T>{return locked(id,async()=>{
 const info=await load(userId,id);if(info.offset!==info.size)throw Error('Upload is incomplete.');
 info.expiresAt=Date.now()+UPLOAD_IDLE_MS;await save(info);
 const bytes=await fs.readFile(path.join(await safeSession(id),'data'));if(bytes.length!==info.size)throw Error('Upload is incomplete.');
 // Keep until acknowledged, even if processing fails or its response is lost.
 const assertActive=async()=>{const dir=await safeSession(id);if(await fs.lstat(path.join(dir,'cancelled')).catch(()=>null))throw Error('Upload canceled.');};
 try{return await work(new File([new Uint8Array(bytes)],info.name,{type:info.mime}),assertActive);}
 finally{info.expiresAt=Date.now()+UPLOAD_IDLE_MS;await save(info);}
});}
export async function discardUpload(userId:string,id:string){
 const dir=await safeSession(id),info=JSON.parse(await fs.readFile(path.join(dir,'meta.json'),'utf8')) as Upload;
 if(info.userId!==userId)throw Error('Upload not found.');
 await fs.writeFile(path.join(dir,'cancelled'),'1',{mode:0o600,flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 // Mark immediately; an active worker removes it when its current operation exits.
 try{await locked(id,async()=>{});}catch(e){if(!(e instanceof Error)||!e.message.includes('busy'))throw e;}
}

// Shared filesystem lease for derived media during preparation/finalization.
export {locked as withUploadLease};
