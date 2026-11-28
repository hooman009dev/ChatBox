import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {sharedMediaForChat} from '@/lib/chat-service';
export const runtime='nodejs';
export async function GET(request:NextRequest,{params}:{params:Promise<{chatId:string}>}){
 const user=await getAuthUserFromRequest(request);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
 try{const {chatId}=await params;return NextResponse.json(await sharedMediaForChat(user.id,chatId,request.nextUrl.searchParams.get('kind')||'image',request.nextUrl.searchParams.get('before')||undefined,request.nextUrl.searchParams.get('q')??undefined),{headers:{'Cache-Control':'private, no-store'}});}catch{return NextResponse.json({error:'Media is unavailable.'},{status:403});}
}
