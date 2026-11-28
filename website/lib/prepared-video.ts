import {promises as fs} from 'fs';
import path from 'path';
import {randomUUID} from 'crypto';
import {compressVideo} from '@/lib/video-compression';
import {type PreparedVideoUpload} from '@/lib/upload-policy';
import {assertUploadAllowed} from './upload-access';
import {withUploadLease,UPLOAD_IDLE_MS} from './resumable-upload';
const root=path.join(process.cwd(),'.chatbox-ops','prepared-media');
type Metadata=PreparedVideoUpload&{userId:string;expiresAt:number};
const active=new Map<string,number>();
function filename(token:string,suffix:string){if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(token))throw Error('Invalid prepared video.');return path.join(root,token+suffix);}
async function initialize(){
 for(const dir of [path.dirname(root),root]){
  await fs.mkdir(dir,{mode:0o700}).catch(e=>{if(e.code!=='EEXIST')throw e;});
  const stat=await fs.lstat(dir);if(stat.isSymbolicLink()||!stat.isDirectory())throw Error('Unsafe prepared media storage.');await fs.chmod(dir,0o700);
 }
}
async function safeFile(token:string,suffix:string){await initialize();const target=filename(token,suffix),stat=await fs.lstat(target).catch(()=>null);if(stat&&(stat.isSymbolicLink()||!stat.isFile()))throw Error('Unsafe prepared media storage.');return target;}
async function remove(token:string){for(const suffix of ['.json','.bin','.input','.input.optimized.mp4','.cancelled','.json.tmp'])await fs.unlink(await safeFile(token,suffix)).catch(e=>{if(e.code!=='ENOENT')throw e;});}
async function cancelled(token:string){return Boolean(await fs.lstat(await safeFile(token,'.cancelled')).catch(()=>null));}
async function save(info:Metadata){const temp=await safeFile(info.token,'.json.tmp');await fs.unlink(temp).catch(e=>{if(e.code!=='ENOENT')throw e;});await fs.writeFile(temp,JSON.stringify(info),{mode:0o600,flag:'wx'});await fs.rename(temp,await safeFile(info.token,'.json'));}
export async function cleanupPreparedVideos(){
 await initialize();const names=await fs.readdir(root);let bytes=0;
 const tokens=new Set(names.filter(n=>/^[a-f0-9-]{36}\.(?:json|bin|input(?:\.optimized\.mp4)?|cancelled|json\.tmp)$/i.test(n)).map(n=>n.slice(0,36)));
 for(const token of tokens){
  await withUploadLease(token,async()=>{
   if(await cancelled(token)){await remove(token);return;}
   const info=await fs.readFile(await safeFile(token,'.json'),'utf8').then(s=>JSON.parse(s) as Metadata).catch(()=>null);
   const stats=await Promise.all(['.json','.bin','.input','.input.optimized.mp4','.json.tmp'].map(async suffix=>fs.stat(await safeFile(token,suffix)).catch(()=>null)));
   const modified=Math.max(0,...stats.map(s=>s?.mtimeMs||0));
   if((info?.expiresAt??modified+UPLOAD_IDLE_MS)<=Date.now())await remove(token);else bytes+=stats.reduce((sum,s)=>sum+(s?.size||0),0);
  }).catch(error=>{if(!(error instanceof Error)||!error.message.includes('busy'))throw error;});
 }
 if(bytes>512*1024*1024)throw Error('Video preparation storage is busy. Please try again later.');
}
const sweep=setInterval(()=>void cleanupPreparedVideos().catch(()=>{}),60000);sweep.unref();void cleanupPreparedVideos().catch(()=>{});
export async function prepareVideoUpload(userId:string,file:File):Promise<PreparedVideoUpload>{
 if(!file.type.startsWith('video/'))throw Error('Choose a video to compress.');
 assertUploadAllowed(userId,file.size);
 if((active.get(userId)||0)>=2||[...active.values()].reduce((a,b)=>a+b,0)>=2)throw Error('Video compression is busy. Please try again shortly.');
 active.set(userId,(active.get(userId)||0)+1);
 const token=randomUUID();
 try{
  await cleanupPreparedVideos();
  return await withUploadLease(token,async()=>{
   const input=await safeFile(token,'.input');
   try{
    await fs.writeFile(input,new Uint8Array(await file.arrayBuffer()),{mode:0o600,flag:'wx'});
    const output=await compressVideo(input),stat=await fs.stat(output),converted=output!==input;
    const prepared:PreparedVideoUpload={token,originalBytes:file.size,bytes:stat.size,fileName:converted?file.name.replace(/\.[^.]+$/,'')+'.mp4':file.name,mimeType:converted?'video/mp4':file.type};
    await fs.rename(output,await safeFile(token,'.bin'));await fs.chmod(filename(token,'.bin'),0o600);
    await save({...prepared,userId,expiresAt:Date.now()+UPLOAD_IDLE_MS});return prepared;
   }catch(error){await remove(token);throw error;}
   finally{for(const suffix of ['.input','.input.optimized.mp4'])await fs.unlink(await safeFile(token,suffix)).catch(()=>{});}
  });
 }finally{const remaining=(active.get(userId)||1)-1;remaining?active.set(userId,remaining):active.delete(userId);}
}
async function metadata(userId:string,token:string):Promise<Metadata>{
 const raw=await fs.readFile(await safeFile(token,'.json'),'utf8').catch(()=>null);
 if(!raw)throw Error('Prepared video expired. Select the video again.');
 const info=JSON.parse(raw) as Metadata;
 if(info.userId!==userId)throw Error('Prepared video was not found.');
 if(info.expiresAt<Date.now())throw Error('Prepared video expired. Select the video again.');
 return info;
}
export async function readPreparedVideoUpload(userId:string,token:string):Promise<File>{
 const info=await metadata(userId,token),bytes=await fs.readFile(await safeFile(token,'.bin'));
 assertUploadAllowed(userId,bytes.length);if(bytes.length!==info.bytes)throw Error('Invalid prepared video.');
 return new File([new Uint8Array(bytes)],info.fileName,{type:info.mimeType});
}
export async function withPreparedVideoUpload<T>(userId:string,token:string,work:(file:File,assertActive:()=>Promise<void>)=>Promise<T>):Promise<T>{return withUploadLease(token,async()=>{
 const info=await metadata(userId,token);info.expiresAt=Date.now()+UPLOAD_IDLE_MS;await save(info);
 const assertActive=async()=>{if(await cancelled(token))throw Error('Upload canceled.');};
 try{await assertActive();return await work(await readPreparedVideoUpload(userId,token),assertActive);}
 finally{if(await cancelled(token))await remove(token);else{info.expiresAt=Date.now()+UPLOAD_IDLE_MS;await save(info);}}
});}
export async function discardPreparedVideoUpload(userId:string,token:string){
 await metadata(userId,token);await fs.writeFile(await safeFile(token,'.cancelled'),'1',{mode:0o600,flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e;});
 try{await withUploadLease(token,()=>remove(token));}catch(error){if(!(error instanceof Error)||!error.message.includes('busy'))throw error;}
}
