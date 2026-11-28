import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {appealUser,appealThreads,readAppeal,sendAppeal,hasChatModeration,deleteAppeal} from '@/lib/support-service';
import {smallBody} from '@/lib/admin-http';
export const runtime='nodejs';
const headers={'Cache-Control':'private, no-store'};
async function identity(req:NextRequest){
 const user=await getAuthUserFromRequest(req);
 if(user&&hasChatModeration(user.id))return {id:user.id,staff:true};
 const id=appealUser(req.cookies.get('chatbox_appeal')?.value);
 return id?{id,staff:false}:null;
}
export async function GET(req:NextRequest){
 try{const who=await identity(req);if(!who)return NextResponse.json({error:'Sign in again to contact support.'},{status:403,headers});
  const id=req.nextUrl.searchParams.get('id')||undefined;
  return NextResponse.json(who.staff&&!id?{threads:appealThreads(who.id)}:readAppeal(who.id,who.staff,id),{headers});
 }catch{return NextResponse.json({error:'Unable to load support.'},{status:400,headers});}
}
export async function POST(req:NextRequest){
 try{
  if(req.headers.get('sec-fetch-site')==='cross-site')return NextResponse.json({error:'Forbidden'},{status:403,headers});
  const origin=req.headers.get('origin');
  if(origin){const host=req.headers.get('x-forwarded-host')?.split(',')[0]?.trim()||req.headers.get('host');if(new URL(origin).host!==host)return NextResponse.json({error:'Forbidden'},{status:403,headers});}
  const who=await identity(req);if(!who)return NextResponse.json({error:'Unauthorized'},{status:403,headers});
  const body=await smallBody(req);
  return NextResponse.json(sendAppeal(who.id,who.staff,String(body.text||''),String(body.id||'')),{headers});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Unable to send.'},{status:400,headers});}
}
export async function DELETE(req:NextRequest){
 try{
  const origin=req.headers.get('origin'),host=req.headers.get('x-forwarded-host')?.split(',')[0]?.trim()||req.headers.get('host');
  if(req.headers.get('sec-fetch-site')==='cross-site'||origin&&new URL(origin).host!==host)return NextResponse.json({error:'Forbidden'},{status:403,headers});
  const who=await identity(req);if(!who?.staff)return NextResponse.json({error:'Forbidden'},{status:403,headers});
  const body=await smallBody(req);if(body.scope!=='self'&&body.scope!=='both')throw Error('Invalid deletion scope.');
  return NextResponse.json(deleteAppeal(who.id,String(body.id||''),body.scope),{headers});
 }catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Unable to delete.'},{status:400,headers});}
}
