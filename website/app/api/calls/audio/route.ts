import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest,getAuthSessionFromRequest} from '@/lib/auth';
import {sameOrigin,smallBody} from '@/lib/admin-http';
import {issueAudioConnection} from '@/lib/livekit-audio';
export const runtime='nodejs';
export async function POST(request:NextRequest){
 const headers={'Cache-Control':'private, no-store'};
 try{
  sameOrigin(request);const user=await getAuthUserFromRequest(request),session=await getAuthSessionFromRequest(request);
  if(!user||!session)return NextResponse.json({error:'Unauthorized'},{status:401,headers});
  const body=await smallBody(request);
  return NextResponse.json(await issueAudioConnection(user.id,session.id,String(body.callId||''),String(body.instance||'')),{headers});
 }catch{return NextResponse.json({error:'Call audio is unavailable or no longer authorized.'},{status:403,headers});}
}
