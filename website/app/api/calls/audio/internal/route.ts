import {NextRequest,NextResponse} from 'next/server';
import {assertLiveSecret} from '@/lib/live-calls';
import {smallBody} from '@/lib/admin-http';
import {authorizeAudioToken,reconcileAudio} from '@/lib/livekit-audio';
export const runtime='nodejs';
export async function POST(request:NextRequest){try{
 assertLiveSecret(request.headers.get('x-chatbox-media')||'');const body=await smallBody(request);
 const result=body.action==='admit'?await authorizeAudioToken(String(body.token||'')):body.action==='reconcile'?await reconcileAudio():null;
 if(!result)throw Error('Invalid action');return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}});
}catch{return NextResponse.json({error:'Audio admission rejected'},{status:403,headers:{'Cache-Control':'no-store'}});}}
