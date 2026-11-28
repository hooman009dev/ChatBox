import https from 'node:https';
import dns from 'node:dns/promises';
import type {IncomingMessage} from 'node:http';
import {publicMediaAddress} from './cinema-upstream';
export function releaseURL(raw:unknown){if(typeof raw!=='string'||raw.length>4096)throw Error('لینک دانلود معتبر نیست.');const url=new URL(raw);if(url.protocol!=='https:'||url.username||url.password||url.hash||url.port&&url.port!=='443'||url.hostname==='localhost')throw Error('لینک مستقیم باید HTTPS عمومی و بدون نام کاربری و رمز باشه.');return url.href;}
export async function releaseUpstream(raw:string,method:'GET'|'HEAD',range?:string,signal?:AbortSignal,depth=0):Promise<IncomingMessage>{
 const url=new URL(releaseURL(raw)),answers=await dns.lookup(url.hostname,{all:true});if(!answers.length||answers.some(item=>!publicMediaAddress(item.address)))throw Error('لینک انتشار نباید به شبکهٔ داخلی اشاره کنه.');const pinned=answers[0];
 const response=await new Promise<IncomingMessage>((resolve,reject)=>{const request=https.request(url,{method,signal,agent:false,headers:{'Accept-Encoding':'identity','User-Agent':'ChatBox-Release-Manager',...(range?{Range:range}:{})},lookup:(_host,options,callback)=>{if(options.all)callback(null,[pinned]);else callback(null,pinned.address,pinned.family);}},resolve);request.setTimeout(20000,()=>request.destroy(Error('مهلت دریافت لینک انتشار تمام شد.')));request.on('error',reject);request.end();});
 if([301,302,303,307,308].includes(response.statusCode||0)){const next=response.headers.location;response.destroy();if(!next||depth>=4)throw Error('تعداد تغییر مسیر لینک انتشار زیاده.');return releaseUpstream(new URL(next,url).href,method,range,signal,depth+1);}return response;
}
export async function releaseXMLText(url:string){const response=await releaseUpstream(url,'GET',undefined,AbortSignal.timeout(15000));if(response.statusCode!==200){response.destroy();throw Error('فایل XML دریافت نشد.');}const chunks:Buffer[]=[];let size=0;try{for await(const chunk of response){size+=chunk.length;if(size>65536)throw Error('فایل XML باید کمتر از ۶۴ کیلوبایت باشه.');chunks.push(Buffer.from(chunk));}return Buffer.concat(chunks).toString('utf8');}finally{response.destroy();}}
export async function checkRemoteArtifact(url:string,size:number|undefined,platform:string){
 const response=await releaseUpstream(url,'GET','bytes=0-3',AbortSignal.timeout(20000));try{
  const actual=response.statusCode===206?Number(/\/(\d+)$/.exec(String(response.headers['content-range']))?.[1]):Number(response.headers['content-length']);if(![200,206].includes(response.statusCode||0)||response.headers['content-encoding'])throw Error('این لینک، دانلود مستقیمِ فایل نصب نیست.');
  if(size!==undefined&&actual!==size)throw Error('حجم فایل لینک با مشخصات انتشار یکی نیست.');
  if(Number.isFinite(actual)&&(actual<4||actual>1073741824))throw Error('حجم فایل نصب معتبر نیست یا بیشتر از یک گیگابایته.');
  let first=Buffer.alloc(0);for await(const chunk of response){first=Buffer.concat([first,Buffer.from(chunk).subarray(0,4-first.length)]);if(first.length>=4)break;}
  if(first.length<4||(platform==='windows'?first.toString('ascii',0,2)!=='MZ':first.readUInt32LE(0)!==0x04034b50))throw Error('لینک مستقیم فایل نصب این پلتفرم نیست.');
  return Number.isSafeInteger(actual)&&actual>=4?actual:0;
 }finally{response.destroy();}
}

/** Read a four-byte installer header and optional host metadata, never the installer body. */
export async function discoverRemoteArtifact(raw:string,platform:string){
 const url=new URL(releaseURL(raw)),size=await checkRemoteArtifact(url.href,undefined,platform);let sha256='';
 const match=url.hostname==='github.com'?/^\/([^/]+)\/([^/]+)\/releases\/download\/([^/]+)\/([^/]+)$/.exec(url.pathname):null;
 if(match){let response:IncomingMessage|undefined;try{
  response=await releaseUpstream(`https://api.github.com/repos/${match[1]}/${match[2]}/releases/tags/${match[3]}`,'GET',undefined,AbortSignal.timeout(6000));
  if(response.statusCode===200){const chunks:Buffer[]=[];let length=0;for await(const chunk of response){length+=chunk.length;if(length>524288)throw Error('Host metadata too large');chunks.push(Buffer.from(chunk));}
   const data=JSON.parse(Buffer.concat(chunks).toString('utf8')),asset=Array.isArray(data.assets)?data.assets.find((item:any)=>item.name===decodeURIComponent(match[4])&&item.state==='uploaded'):null;
   if(asset&&asset.size===size&&/^sha256:[a-f0-9]{64}$/.test(asset.digest||''))sha256=asset.digest.slice(7);
  }
 }catch{/* Host metadata is optional, including when the host's API is unreachable. */}finally{response?.destroy();}}
 return {size,sha256,signatureOnly:!sha256};
}
