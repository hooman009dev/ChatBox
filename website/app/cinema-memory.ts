// Private, per-account browser storage. Media files themselves are never cached.
let connection:Promise<IDBDatabase>|null=null;
function database(){
 if(!connection)connection=new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open('chatbox-cinema-memory',1);req.onupgradeneeded=()=>req.result.createObjectStore('entries');req.onsuccess=()=>{const db=req.result;db.onversionchange=()=>{db.close();connection=null;};resolve(db);};req.onerror=()=>{connection=null;reject(req.error||Error('Cinema storage unavailable.'));};req.onblocked=()=>{connection=null;reject(Error('Cinema storage is blocked.'));};});
 return connection;
}
export async function readCinemaMemory<T>(uid:string,key:string):Promise<T|undefined>{const db=await database();return new Promise((resolve,reject)=>{const request=db.transaction('entries').objectStore('entries').get(JSON.stringify([uid,key]));request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});}
export async function writeCinemaMemory(uid:string,key:string,value:unknown){const db=await database();return new Promise<void>((resolve,reject)=>{const tx=db.transaction('entries','readwrite');tx.objectStore('entries').put(value,JSON.stringify([uid,key]));tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error||Error('Cinema storage is full.'));tx.onabort=()=>reject(tx.error||Error('Cinema storage is unavailable.'));});}
export type CinemaPreferences={color:string;size:number;font:string;volume:number;x:number;y:number};
export type SavedSubtitle={id:string;name:string;raw:string};
export type MovieMemory={position:number;duration:number;subtitle:string;audio:string;updatedAt:number};
export async function localMovieKey(file:File){
 const width=128*1024,parts:BlobPart[]=[String(file.size)+':'];
 for(const start of new Set([0,Math.max(0,Math.floor(file.size/2)-width/2),Math.max(0,file.size-width)]))parts.push(await file.slice(start,start+width).arrayBuffer());
 const hash=await crypto.subtle.digest('SHA-256',await new Blob(parts).arrayBuffer());return 'local:'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
export function onlineMovieKey(source:{kind:'youtube';videoId:string}|{kind:'direct';url:string}){
 if(source.kind==='youtube')return 'youtube:'+source.videoId;
 const url=new URL(source.url);for(const key of ['expire','expires','hash','signature','token'])url.searchParams.delete(key);url.hash='';return 'online:'+url.href;
}
export function resumePosition(saved:MovieMemory|undefined,duration:number){return saved&&Number.isFinite(saved.position)&&Number.isFinite(saved.duration)&&Math.abs(saved.duration-duration)<=1&&saved.position>=3&&saved.position<duration-3?saved.position:null;}
