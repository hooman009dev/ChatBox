import {NextRequest,NextResponse} from 'next/server';
import {receiveAudioWebhook} from '@/lib/livekit-audio';
export const runtime='nodejs';
export async function POST(request:NextRequest){try{
 const reader=request.body?.getReader();if(!reader)throw Error('Empty body');const chunks:Uint8Array[]=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>65536){await reader.cancel();throw Error('Too large');}chunks.push(value);}
 await receiveAudioWebhook(Buffer.concat(chunks).toString('utf8'),request.headers.get('authorization')||'');
 return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}});
}catch{return NextResponse.json({error:'Webhook rejected'},{status:403});}}
