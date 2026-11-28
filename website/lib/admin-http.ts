import {NextRequest,NextResponse} from 'next/server';
import {getCurrentAdmin} from './admin-auth';
import {ModerationError} from './moderation-service';
export const privateAdminHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
export async function adminIdentity(){
  const admin=await getCurrentAdmin();if(!admin)throw new ModerationError('نشست مدیریت معتبر نیست.',401);return admin;
}
export function sameOrigin(request:NextRequest){
  const origin=request.headers.get('origin');
  if(origin){let host='';try{host=new URL(origin).host;}catch{}if(host!==request.headers.get('host'))throw new ModerationError('مبدأ درخواست معتبر نیست.',403);}
}
export async function smallBody(request:NextRequest,maximum=16000){
  if(Number(request.headers.get('content-length')||0)>maximum)throw new ModerationError('درخواست بیش از حد بزرگ است.',413);
  const reader=request.body?.getReader();if(!reader)throw new ModerationError('درخواست خالی است.');
  let bytes=0;const chunks:Uint8Array[]=[];
  while(true){const {value,done}=await reader.read();if(done)break;bytes+=value.length;if(bytes>maximum){await reader.cancel();throw new ModerationError('درخواست بیش از حد بزرگ است.',413);}chunks.push(value);}
  let value:unknown;try{value=JSON.parse(Buffer.concat(chunks).toString());}catch{throw new ModerationError('درخواست معتبر نیست.');}
  if(!value||typeof value!=='object'||Array.isArray(value))throw new ModerationError('درخواست معتبر نیست.');return value as Record<string,unknown>;
}
export function adminFailure(error:unknown){
  if(error instanceof ModerationError)return NextResponse.json({error:error.message},{status:error.status,headers:privateAdminHeaders});
  if(error instanceof Error&&error.message.includes('UNIQUE constraint'))return NextResponse.json({error:'این نام یا ایمیل قبلاً ثبت شده است.'},{status:409,headers:privateAdminHeaders});
  console.error('Admin request failed:',error instanceof Error?error.name:'unknown');
  return NextResponse.json({error:'عملیات مدیریت انجام نشد.'},{status:500,headers:privateAdminHeaders});
}
