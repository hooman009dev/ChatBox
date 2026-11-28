import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {sameOrigin,smallBody} from '@/lib/admin-http';
import {liveSnapshot} from '@/lib/live-calls';
export const runtime='nodejs';
export async function POST(req:NextRequest){
 try{
  sameOrigin(req);const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
  const body=await smallBody(req),call=liveSnapshot(me.id,String(body.callId||'')),member=call.members.find(m=>m.user_id===me.id);
  if(call.owner_id!==me.id&&!member?.can_source)throw Error('Source permission required.');
  const id=String(body.id||'');if(!/^[a-zA-Z0-9_-]{3,32}$/.test(id))throw Error('Invalid Aparat video.');
  // Fixed official metadata host: no arbitrary URL fetching or media proxying.
  const response=await fetch('https://www.aparat.com/etc/api/video/videohash/'+encodeURIComponent(id),{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Aparat is unavailable. Try a direct video link.');
  const reader=response.body?.getReader();if(!reader)throw Error('Aparat is unavailable.');let size=0,raw='';const decoder=new TextDecoder();
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024*1024)throw Error('Invalid provider response.');raw+=decoder.decode(value,{stream:true});}raw+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}
  const video=JSON.parse(raw)?.video;const choices=Array.isArray(video?.file_link_all)?video.file_link_all:[];
  const candidates=choices.flatMap((item:{urls?:unknown;profile?:string})=>Array.isArray(item.urls)?item.urls:[]);
  if(typeof video?.file_link==='string')candidates.push(video.file_link);
  const url=candidates.find((value:unknown)=>{if(typeof value!=='string')return false;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}});
  if(!url)throw Error('This Aparat video does not expose a playable public source. Use a direct video link.');
  return NextResponse.json({source:{kind:'direct',url,label:String(video.title||'Aparat').slice(0,120),provider:'aparat'}},{headers:{'Cache-Control':'no-store'}});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to open source.'},{status:400,headers:{'Cache-Control':'no-store'}});}
}
