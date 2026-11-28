import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {beginUpload,uploadStatus,appendUpload,discardUpload,UPLOAD_CHUNK_BYTES} from '@/lib/resumable-upload';
export const runtime='nodejs';
export const dynamic='force-dynamic';
async function handle(req:NextRequest){
 const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
 if(me.accountDeletionRequestedAt&&req.method!=='DELETE')return NextResponse.json({error:'Cancel account deletion before uploading.'},{status:403});
 try{
  const id=req.nextUrl.searchParams.get('id')||'';
  if(req.method==='DELETE'){await discardUpload(me.id,id);return NextResponse.json({ok:true});}
  let info;
  if(req.method==='POST'){if(Number(req.headers.get('content-length')||0)>4096)throw Error('Invalid metadata.');info=await beginUpload(me.id,await req.json());}
  else if(req.method==='PATCH'){
   const reader=req.body?.getReader();if(!reader)throw Error('Missing chunk.');
   const parts:Uint8Array[]=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>UPLOAD_CHUNK_BYTES)throw Error('Chunk too large.');parts.push(value);}}finally{await reader.cancel().catch(()=>{});}
   const bytes=new Uint8Array(size);let pos=0;for(const p of parts){bytes.set(p,pos);pos+=p.length;}
   info=await appendUpload(me.id,id,Number(req.nextUrl.searchParams.get('offset')),bytes);
  }else info=await uploadStatus(me.id,id);
  return NextResponse.json({id:info.id,offset:info.offset,size:info.size,expiresAt:info.expiresAt},{headers:{'Cache-Control':'no-store'}});
 }catch(e){const error=e instanceof Error?e.message:'Upload failed.';return NextResponse.json({error},{status:error.includes('expired')?410:error.includes('not found')?404:error.includes('busy')?409:400});}
}
export {handle as GET,handle as POST,handle as PATCH,handle as DELETE};
