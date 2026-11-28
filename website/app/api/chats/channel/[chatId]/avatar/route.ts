import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {readChannelAvatar} from '@/lib/channel-management';
export const runtime='nodejs';
export async function GET(req:NextRequest,ctx:{params:Promise<{chatId:string}>}){const me=await getAuthUserFromRequest(req);if(!me)return new NextResponse(null,{status:401});try{const image=await readChannelAvatar(me.id,(await ctx.params).chatId);return new NextResponse(new Uint8Array(image.bytes),{headers:{'Content-Type':image.mime,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}catch{return new NextResponse(null,{status:404});}}
