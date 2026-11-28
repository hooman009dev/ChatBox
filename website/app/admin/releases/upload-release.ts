export type UploadCandidate={id:string};
export class ReleaseUploadError extends Error{constructor(message:string,public retryable:boolean,public status=0,public retriesUsed=0){super(message);this.name='ReleaseUploadError';}}
const abortError=()=>new DOMException('Upload cancelled','AbortError');
function delay(ms:number,signal:AbortSignal){return new Promise<void>((resolve,reject)=>{if(signal.aborted)return reject(abortError());const abort=()=>{clearTimeout(timer);reject(abortError());},timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve();},ms);signal.addEventListener('abort',abort,{once:true});});}
function attempt({file,url,signal,onProgress,onProcessing}:{file:File;url:string;signal:AbortSignal;onProgress:(value:number)=>void;onProcessing:()=>void}){
 return new Promise<UploadCandidate>((resolve,reject)=>{if(signal.aborted)return reject(abortError());const request=new XMLHttpRequest();let done=false,lastActivity=Date.now();const abort=()=>{request.abort();finish(abortError());};
  const idle=setInterval(()=>{if(Date.now()-lastActivity>120000){finish(new ReleaseUploadError('ارتباط آپلود دو دقیقه بدون پاسخ موند.',true));request.abort();}},1000);
  function finish(error?:Error,value?:UploadCandidate){if(done)return;done=true;clearInterval(idle);signal.removeEventListener('abort',abort);error?reject(error):resolve(value!);}
  request.open('POST',url);request.setRequestHeader('Content-Type','application/octet-stream');request.timeout=0;
  request.upload.onprogress=event=>{lastActivity=Date.now();if(event.lengthComputable)onProgress(Math.round(event.loaded/event.total*100));};request.upload.onload=()=>{lastActivity=Date.now();onProcessing();};
  request.onprogress=()=>{lastActivity=Date.now();};request.onerror=()=>finish(new ReleaseUploadError('ارتباط با سرور قطع شد.',true));request.ontimeout=()=>finish(new ReleaseUploadError('سرور به‌موقع پاسخ نداد.',true));request.onabort=()=>finish(abortError());
  request.onload=()=>{let body:any;try{body=JSON.parse(request.responseText);}catch{}const status=request.status,retryable=status===0||[408,425,429].includes(status)||status>=500;
   if(status===200&&typeof body?.id==='string'&&/^[a-f0-9-]{36}$/.test(body.id))return finish(undefined,{id:body.id});
   const message=status===401?'نشست مدیریت تموم شده؛ دوباره وارد پنل شو.':status===403?'اجازهٔ آپلود نداری؛ با حساب مدیر اصلی وارد شو.':status===413?'سرور اندازهٔ فایل رو نپذیرفت؛ محدودیت آپلود سرور باید بررسی بشه.':typeof body?.error==='string'?body.error:status===200?'پاسخ تأیید آپلود کامل دریافت نشد.':`سرور آپلود رو نپذیرفت (HTTP ${status}).`;
   finish(new ReleaseUploadError(message,retryable||status===200,status));};signal.addEventListener('abort',abort,{once:true});try{request.send(file);}catch{finish(new ReleaseUploadError('ارسال فایل شروع نشد؛ اتصال رو بررسی کن.',true));}
 });
}
/** One initial send plus at most three retries. Cancellation stops sends and backoff. */
export async function uploadReleaseFile({file,platform,version,signal,onProgress,onAttempt,onRetry,onProcessing}:{file:File;platform:string;version:string;signal:AbortSignal;onProgress:(value:number)=>void;onAttempt:(retry:number)=>void;onRetry:(retry:number,reason:string)=>void;onProcessing:()=>void}){
 const url=`/admin/api/releases?platform=${encodeURIComponent(platform)}&version=${encodeURIComponent(version)}`;
 for(let retry=0;retry<=3;retry++){if(signal.aborted)throw abortError();onAttempt(retry);onProgress(0);try{return await attempt({file,url,signal,onProgress,onProcessing});}catch(error){if(signal.aborted||(error as Error).name==='AbortError')throw abortError();const failure=error instanceof ReleaseUploadError?error:new ReleaseUploadError('آپلود انجام نشد.',true);failure.retriesUsed=retry;if(!failure.retryable||retry===3)throw failure;onRetry(retry+1,failure.message);await delay(1000*2**retry,signal);}}
 throw new Error('Upload failed');
}
