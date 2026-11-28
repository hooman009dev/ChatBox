import {NextRequest,NextResponse} from 'next/server';
import {createReadStream,statSync} from 'node:fs';
import {Readable} from 'node:stream';
import {adminIdentity,adminFailure,privateAdminHeaders} from '@/lib/admin-http';
import {ModerationError,caseAsset} from '@/lib/moderation-service';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest,{params}:{params:Promise<{reportId:string;messageId:string}>}){
  try{
    await adminIdentity();const {reportId,messageId}=await params;const asset=caseAsset(Number(reportId),messageId);
    const stat=statSync(asset.path,{throwIfNoEntry:false});if(!stat?.isFile())throw new ModerationError('فایل شواهد در دسترس نیست.',404);
    const safe=/^(image\/(png|jpeg|gif|webp|avif)|video\/(mp4|webm)|audio\/(mpeg|mp4|ogg|webm|wav))$/.test(asset.mimeType);
    const headers:Record<string,string>={...privateAdminHeaders,'Content-Type':safe?asset.mimeType:'application/octet-stream','Content-Disposition':safe?'inline':'attachment; filename="evidence-file"','Content-Security-Policy':"default-src 'none'; sandbox",'Accept-Ranges':safe?'bytes':'none'};
    const range=safe?request.headers.get('range'):null;
    if(range&&stat.size>0){
      const match=/^bytes=(\d*)-(\d*)$/.exec(range);
      if(!match)return new NextResponse(null,{status:416,headers:{...headers,'Content-Range':`bytes */${stat.size}`}});
      let start=match[1]?Number(match[1]):Math.max(0,stat.size-Number(match[2]||0));
      let end=match[2]&&match[1]?Number(match[2]):stat.size-1;
      if(!match[1]&&!match[2]||start>=stat.size||end<start)return new NextResponse(null,{status:416,headers:{...headers,'Content-Range':`bytes */${stat.size}`}});
      end=Math.min(end,stat.size-1);headers['Content-Range']=`bytes ${start}-${end}/${stat.size}`;headers['Content-Length']=String(end-start+1);
      return new NextResponse(Readable.toWeb(createReadStream(asset.path,{start,end})) as ReadableStream,{status:206,headers});
    }
    headers['Content-Length']=String(stat.size);
    return new NextResponse(Readable.toWeb(createReadStream(asset.path)) as ReadableStream,{headers});
  }catch(error){return adminFailure(error);}
}
