import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {getDbConnection} from '@/lib/db';
export const runtime='nodejs';
export async function GET(req:NextRequest){const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});const db=getDbConnection();const row=db.prepare("SELECT c.chat_id FROM calls c JOIN call_participants p ON p.call_id=c.id JOIN chat_members m ON m.chat_id=c.chat_id AND m.user_id=p.user_id WHERE p.user_id=? AND c.initiator_id<>? AND c.status='ringing' AND COALESCE(c.offer_sdp,'')<>'sfu:v1' AND julianday(c.created_at)>julianday('now','-90 seconds') ORDER BY c.created_at DESC LIMIT 1").get(me.id,me.id) as {chat_id:string}|undefined;return NextResponse.json({chatId:row?.chat_id||null},{headers:{'Cache-Control':'private, no-store'}});}
