import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest,getAuthSessionFromRequest} from '@/lib/auth';
import {liveRevision} from '@/lib/live-revision';
import {listLiveCalls} from '@/lib/live-calls';
import {listNotifications} from '@/lib/notification-service';
import {userFeatures} from '@/lib/user-features';
import {createHash} from 'node:crypto';
export const runtime='nodejs';export const dynamic='force-dynamic';
const connections=new Map<string,number>();
/** Authenticated snapshots catch up after disconnection; clients persist delivered IDs. */
export async function GET(request:NextRequest){
 const user=await getAuthUserFromRequest(request),session=await getAuthSessionFromRequest(request);
 if(!user||!session)return NextResponse.json({error:'Unauthorized'},{status:401});
 if((connections.get(session.id)||0)>=2)return NextResponse.json({error:'Too many event connections'},{status:429});
 connections.set(session.id,(connections.get(session.id)||0)+1);
 let timer:ReturnType<typeof setInterval>|undefined,stop=()=>{};
 const stream=new ReadableStream<Uint8Array>({start(controller){
  let closed=false,busy=false,ticks=0,previous='',lastRevision='',notifications:unknown[]=[];const encoder=new TextEncoder();
  stop=()=>{if(closed)return;closed=true;clearInterval(timer);request.signal.removeEventListener('abort',stop);const n=(connections.get(session.id)||1)-1;if(n)connections.set(session.id,n);else connections.delete(session.id);try{controller.close();}catch{}};
  const send=(value:string)=>{if(!closed)try{controller.enqueue(encoder.encode(value));}catch{stop();}};
  const tick=async()=>{if(closed||busy)return;busy=true;try{
   if(ticks++%10===0&&!(await getAuthSessionFromRequest(request))){send('event: expired\ndata: {}\n\n');stop();return;}
   const revision=liveRevision(user.id);
   {const all=await listNotifications(user.id,session.id,100);notifications=all.notifications.filter(n=>!n.is_read&&!n.muted).map(n=>({id:n.id,kind:n.kind,createdAt:n.created_at,chatId:n.chatId||null}));lastRevision=revision;}
   const incoming=userFeatures(user.id).premium?listLiveCalls(user.id).incoming:[];
   const value={revision,incoming,notifications};const json=JSON.stringify(value),id=createHash('sha256').update(json).digest('hex');
   if(id!==previous){previous=id;send('id: '+id+'\nevent: snapshot\ndata: '+json+'\n\n');}else if(ticks%15===0)send(': heartbeat\n\n');
   if(ticks>=120)stop();
  }catch{stop();}finally{busy=false;}};
  send('retry: 1500\n\n');void tick();timer=setInterval(()=>void tick(),1000);request.signal.addEventListener('abort',stop,{once:true});if(request.signal.aborted)stop();
 },cancel(){stop();}});
 return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no'}});
}
