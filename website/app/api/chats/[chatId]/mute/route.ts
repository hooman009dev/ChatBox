import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {setChatMute} from '@/lib/chat-preferences';
export const runtime='nodejs';
export async function PATCH(req:NextRequest,{params}:{params:Promise<{chatId:string}>}) {
  const routeParams = await params;
  const user=await getAuthUserFromRequest(req);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  try{const body=await req.json();if(body.minutes!==null&&typeof body.minutes!=='number')throw new Error('Invalid mute duration.');return NextResponse.json(await setChatMute(user.id,routeParams.chatId,body.minutes));}
  catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to mute chat.'},{status:400});}
}
