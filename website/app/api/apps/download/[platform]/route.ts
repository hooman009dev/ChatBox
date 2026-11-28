import {getAuthUserFromRequest} from '@/lib/auth';
import {getDbConnection} from '@/lib/db';
import {NextRequest} from 'next/server';
import {createReadStream,openSync,constants} from 'fs';
import {Readable} from 'stream';
import {byteRange,nativeRelease,releaseFile,RELEASE_PLATFORMS,type ReleasePlatform} from '@/lib/native-release';
import {releaseUpstream} from '@/lib/release-upstream';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function download(req:NextRequest,context:{params:Promise<{platform:string}>},head=false){
  const params=await context.params;
  if(!RELEASE_PLATFORMS.includes(params.platform as ReleasePlatform))return new Response(null,{status:404});
  const release=await nativeRelease();if(!release)return new Response(null,{status:404});
  const platform=params.platform as ReleasePlatform,file=release.files[platform],etag=`"${file.sha256}"`;
  if(req.nextUrl.searchParams.has('sha256')&&req.nextUrl.searchParams.get('sha256')!==file.sha256)return new Response(null,{status:412});
  if(req.nextUrl.searchParams.has('release')&&req.nextUrl.searchParams.get('release')!==file.releaseId)return new Response(null,{status:412});
  if(file.source==='remote'&&(file.signatureOnly||req.nextUrl.searchParams.get('direct')==='1'||!req.nextUrl.searchParams.has('sha256')))return new Response(null,{status:307,headers:{Location:file.downloadUrl!,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
  const range=byteRange(!req.headers.get('if-range')||req.headers.get('if-range')===etag?req.headers.get('range'):null,file.size);
  const headers:Record<string,string>={'Accept-Ranges':'bytes','Cache-Control':'private, no-cache','ETag':etag,'X-Content-Type-Options':'nosniff','Content-Disposition':`attachment; filename="${file.file}"`,'Content-Type':platform==='android'?'application/vnd.android.package-archive':'application/vnd.microsoft.portable-executable'};
  if(range==='invalid')return new Response(null,{status:416,headers:{...headers,'Content-Range':`bytes */${file.size}`}});
  const start=range?.start??0,end=range?.end??file.size-1;headers['Content-Length']=String(end-start+1);
  if(range)headers['Content-Range']=`bytes ${start}-${end}/${file.size}`;
  if(head)return new Response(null,{status:range?206:200,headers});
  if(file.source==='remote'){
   // Installed clients which reject redirects keep working without storing an
   // installer on ChatBox. New clients and browsers take the direct redirect.
   try{const upstream=await releaseUpstream(file.downloadUrl!,'GET',range?`bytes=${start}-${end}`:undefined,req.signal);
    const valid=range?upstream.statusCode===206&&upstream.headers['content-range']===`bytes ${start}-${end}/${file.size}`:upstream.statusCode===200;
    if(!valid||Number(upstream.headers['content-length'])!==end-start+1||upstream.headers['content-encoding']){upstream.destroy();return new Response(null,{status:502});}
    req.signal.addEventListener('abort',()=>upstream.destroy(),{once:true});return new Response(Readable.toWeb(upstream) as ReadableStream,{status:range?206:200,headers});
   }catch{return new Response(null,{status:502,headers:{'Cache-Control':'no-store'}});}
  }
  const filePath=await releaseFile(release,platform);
  const stream=createReadStream(filePath,{start,end,fd:openSync(filePath,constants.O_RDONLY|(constants.O_NOFOLLOW||0)),autoClose:true});
  if(start===0&&end===file.size-1){const user=await getAuthUserFromRequest(req);if(user)stream.once('end',()=>{try{getDbConnection().prepare('INSERT INTO user_ui_progress(user_id,download_started) VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET download_started=1').run(user.id);}catch{/* Download delivery must not fail if an account was removed. */}});}
  req.signal.addEventListener('abort',()=>stream.destroy(),{once:true});
  return new Response(Readable.toWeb(stream) as ReadableStream,{status:range?206:200,headers});
}
export function GET(req:NextRequest,context:{params:Promise<{platform:string}>}){return download(req,context);}
export function HEAD(req:NextRequest,context:{params:Promise<{platform:string}>}){return download(req,context,true);}
