import {NextRequest,NextResponse} from 'next/server';
import {getAuthSessionFromRequest,getAuthUserFromRequest} from '@/lib/auth';
import {liveRevision} from '@/lib/live-revision';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
  const user=await getAuthUserFromRequest(request),session=await getAuthSessionFromRequest(request);
  if(!user||!session)return NextResponse.json({error:'Unauthorized'},{status:401});
  const chatId=request.nextUrl.searchParams.get('chatId')||undefined;
  let timer:ReturnType<typeof setInterval>|undefined,stop=()=>{};
  const stream=new ReadableStream<Uint8Array>({start(controller){
    let closed=false,previous='',ticks=0;
    const encoder=new TextEncoder();
    stop=()=>{if(closed)return;closed=true;clearInterval(timer);request.signal.removeEventListener('abort',stop);try{controller.close();}catch{}};
    const send=(value:string)=>{if(!closed)try{controller.enqueue(encoder.encode(value));}catch{stop();}};
    let checking=false;
    const check=async()=>{if(closed||checking)return;checking=true;try{
      if(ticks++%10===0&&!(await getAuthSessionFromRequest(request))){send('event: expired\ndata: {}\n\n');stop();return;}
      const revision=liveRevision(user.id,chatId);
      if(revision!==previous){previous=revision;send(`event: sync\ndata: ${JSON.stringify({revision})}\n\n`);}
      else if(ticks%10===0)send('event: heartbeat\ndata: {}\n\n');
      if(ticks>=120)stop();
    }catch{stop();}finally{checking=false;}};
    send('retry: 1000\n\n');void check();timer=setInterval(()=>void check(),1000);request.signal.addEventListener('abort',stop,{once:true});if(request.signal.aborted)stop();
  },cancel(){stop();}});
  return new Response(stream,{headers:{'Content-Type':'text/event-stream','Cache-Control':'no-cache, no-transform','X-Accel-Buffering':'no','Connection':'keep-alive'}});
}
