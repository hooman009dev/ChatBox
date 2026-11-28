import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest,getAuthSessionFromRequest} from '@/lib/auth';
import {requireSameOrigin} from '@/lib/identity-http';
import {setConversationView} from '@/lib/conversation-privacy';
export async function POST(req:NextRequest){try{requireSameOrigin(req);const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);if(!user||!session)return NextResponse.json({error:'Unauthorized'},{status:401});const body=await req.json();if(body.chatId!==null&&(typeof body.chatId!=='string'||body.chatId.length>150))throw Error('Invalid chat.');setConversationView(user.id,session.id,body.chatId);return NextResponse.json({ok:true});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Unable to update conversation.'},{status:400});}}
