import {NextRequest,NextResponse} from 'next/server';
import {assertLiveSecret,internalLive} from '@/lib/live-calls';
import {smallBody} from '@/lib/admin-http';
export const runtime='nodejs';
export async function POST(req:NextRequest){try{assertLiveSecret(req.headers.get('x-chatbox-media')||'');return NextResponse.json(await internalLive(await smallBody(req)),{headers:{'Cache-Control':'no-store'}});}catch{return NextResponse.json({error:'Media admission rejected'},{status:403});}}
