'use strict';
const {transportRole,acceptsMedia}=require('./media-transports.cjs');
// The only published tracks are explicitly acquired microphone/camera/display tracks.
// This service accepts JSON signaling only; it has no movie/subtitle upload/proxy API.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {WebSocketServer}=require('ws'),mediasoup=require('mediasoup');
const {Cinema,now}=require('./cinema-engine.cjs');
const root=process.cwd(),ops=path.join(root,'.chatbox-ops');
for(const p of [ops,path.join(ops,'media-secret')])if(fs.lstatSync(p).isSymbolicLink())throw Error('Linked operations paths are forbidden.');
const secret=fs.readFileSync(path.join(ops,'media-secret'),'utf8').trim();
const origin=process.env.CHATBOX_PUBLIC_URL||'https://chatbox.hooman009.ir';
const clientOrigins=new Set([origin,'http://127.0.0.1:42681','http://127.0.0.1:42682']);
const api=process.env.CHATBOX_INTERNAL_URL||'http://127.0.0.1:35565';
if(!['127.0.0.1','localhost'].includes(new URL(api).hostname))throw Error('The admission API must be loopback.');
const rooms=new Map();let worker,rtcServer,closing=false;
async function admission(b){const r=await fetch(api+'/api/calls/internal',{method:'POST',headers:{'content-type':'application/json','x-chatbox-media':secret},body:JSON.stringify(b),signal:AbortSignal.timeout(3000)});if(!r.ok){const e=Error('Call authorization expired.');e.status=r.status;throw e;}return r.json();}
function identity(p,action){return {action,callId:p.callId,userId:p.userId,sessionId:p.sessionId,instance:p.instance};}
function send(p,type,data){if(p.ws.readyState===1&&p.ws.bufferedAmount<262144)p.ws.send(JSON.stringify({type,data}));else if(p.ws.readyState===1)p.ws.close(1013,'Slow connection');}
function broadcast(room,type,data){for(const p of room.peers.values())send(p,type,data);}
function descriptors(room){return [...room.peers.values()].flatMap(p=>[...p.producers.values()].map(t=>({id:t.id,userId:p.userId,source:t.appData.source,kind:t.kind})));}
function updateCall(room,call,uid){if((call.snapshot_at||0)<(room.call?.snapshot_at||0))return;room.call=call;if(uid===call.owner_id)room.ownerRequests=call.requests||[];}
function callState(room,viewer){return {...room.call,chat_access:viewer?.chatAccess??false,requests:viewer?.userId===room.call.owner_id?room.ownerRequests||[]:[],members:room.call.members.map(m=>{const p=room.peers.get(m.user_id);return {...m,audio_state:room.call.audio_engine==='livekit'?m.audio_state:!p||p.closed?'disconnected':[...p.producers.values()].some(t=>t.appData.source==='microphone')?'active':p.audioState||'pending'};})};}
function snapshot(room){for(const p of room.peers.values()){const member=room.call.members.find(m=>m.user_id===p.userId);if(member)p.canControl=room.call.owner_id===p.userId||!!member.can_control;}for(const uid of room.cinema.members.keys())if(!room.call.members.some(m=>m.user_id===uid))room.cinema.disconnected(uid,room.call.owner_id===uid||room.peers.get(uid)?.canControl===true);const cinema=room.cinema.snapshot(),producers=descriptors(room);for(const p of room.peers.values())send(p,'snapshot',{call:callState(room,p),cinema,producers});}
function save(room,p){return admission({...identity(p,'save-cinema'),snapshot:room.cinema.snapshot()}).catch(()=>{});}
function permission(p){return p.room.call.members.find(m=>m.user_id===p.userId);}
function closeProducer(p,id){const producer=p.producers.get(id);if(!producer)return;if(producer.appData.source==='microphone')p.audioState='muted';if(producer.appData.source==='screen')for(const other of [...p.producers.values()])if(other.appData.source==='screen-audio')closeProducer(p,other.id);p.producers.delete(id);producer.close();broadcast(p.room,'producer-closed',{id});snapshot(p.room);}
function cleanup(p){if(!p.room||p.closed)return;p.closed=true;const r=p.room;if(r.peers.get(p.userId)!==p)return;
 for(const id of [...p.producers.keys()])closeProducer(p,id);for(const t of p.transports.values())t.close();p.consumers.clear();r.peers.delete(p.userId);r.cinema.disconnected(p.userId,p.canControl===true||r.call.owner_id===p.userId||!!r.call.members.find(m=>m.user_id===p.userId)?.can_control);snapshot(r);save(r,p);admission(identity(p,'disconnected')).then(()=>{const grace=setTimeout(()=>{if(!r.peers.has(p.userId))void admission(identity(p,'departed')).catch(()=>{});},8000);grace.unref();}).catch(()=>{});
 if(!r.peers.size){r.idle=setTimeout(()=>{if(!r.peers.size){r.router.close();rooms.delete(p.callId);}},45000);r.idle.unref();}
}
async function getRoom(grant){let r=rooms.get(grant.callId);if(r){updateCall(r,grant.call,grant.userId);clearTimeout(r.idle);return r;}
 // Reserve the promise before awaiting: simultaneous joins must share one Router.
 const pending=(async()=>{const router=await worker.createRouter({mediaCodecs:[{kind:'audio',mimeType:'audio/opus',clockRate:48000,channels:2},{kind:'video',mimeType:'video/VP8',clockRate:90000,parameters:{'x-google-start-bitrate':500}}]});const cinema=new Cinema(grant.cinema);const room={router,call:grant.call,ownerRequests:grant.userId===grant.call.owner_id?grant.call.requests||[]:[],cinema,peers:new Map(),queue:Promise.resolve(),lastSaved:0};
 const levels=await router.createAudioLevelObserver({maxEntries:8,threshold:-65,interval:250});levels.on('volumes',entries=>broadcast(room,'speakers',entries.map(e=>({userId:e.producer.appData.userId,volume:e.volume}))));levels.on('silence',()=>broadcast(room,'speakers',[]));room.levels=levels;rooms.set(grant.callId,room);return room;})();rooms.set(grant.callId,{pending});try{return await pending;}catch(e){rooms.delete(grant.callId);throw e;}
}
async function refresh(p){const g=await admission(identity(p,'check'));p.chatAccess=g.call.chat_access!==false;updateCall(p.room,g.call,p.userId);const m=permission(p);if(!m)throw Error('Not a call participant.');if(!m.can_speak)for(const t of p.producers.values())if(t.kind==='audio')closeProducer(p,t.id);return m;}
async function rpc(p,b){const r=p.room;
 if(b.method==='clock')return {serverTime:now()};
 if(b.method==='snapshot')return {call:callState(r,p),cinema:r.cinema.snapshot(),producers:descriptors(r)};
 if(b.method==='capabilities')return r.router.rtpCapabilities;
 const m=await refresh(p),manager=r.call.owner_id===p.userId;
 if(b.method==='microphone-state'){if(b.enabled!==false)throw Error('Invalid microphone state.');p.audioState='muted';snapshot(r);return {};}
 if(b.method==='transport'){
  const appData=transportRole(p.transports,b.direction,b.role);
  const t=await r.router.createWebRtcTransport({webRtcServer:rtcServer,enableUdp:true,enableTcp:true,preferUdp:true,initialAvailableOutgoingBitrate:1500000,appData});p.transports.set(t.id,t);t.observer.on('close',()=>p.transports.delete(t.id));t.on('dtlsstatechange',state=>{if(state==='closed')t.close();if(state==='connected')admission(identity(p,'connected')).then(g=>{p.chatAccess=g.call.chat_access!==false;updateCall(r,g.call,p.userId);snapshot(r);}).catch(()=>p.ws.close(4003));});
  return {id:t.id,iceParameters:t.iceParameters,iceCandidates:t.iceCandidates,dtlsParameters:t.dtlsParameters};
 }
 const t=p.transports.get(b.transportId);
 if(b.method==='close-transport'){if(!t)throw Error('Transport not found.');t.close();p.transports.delete(t.id);return {};}
 if(b.method==='connect'){if(!t)throw Error('Transport not found.');await t.connect({dtlsParameters:b.dtlsParameters});return {};}
 if(b.method==='produce'){
  if(b.source==='microphone'&&r.call.audio_engine==='livekit')throw Error('Microphone audio belongs to LiveKit for this call.');
  if(!t||t.appData.direction!=='send'||!['microphone','camera','screen','screen-audio'].includes(b.source))throw Error('Invalid publication.');
  if(t.appData.role==='screen-audio'&&(b.source!=='screen-audio'||b.kind!=='audio'))throw Error('Playback transport only accepts screen audio.');
  if(b.source==='screen-audio'&&![...p.producers.values()].some(producer=>producer.appData.source==='screen'))throw Error('Share a screen before publishing its audio.');
  if(b.kind==='audio'&&(!['microphone','screen-audio'].includes(b.source)||!m.can_speak))throw Error('Speaking permission required.');
  if(b.kind!=='audio'&&b.kind!=='video'||b.kind==='video'&&['microphone','screen-audio'].includes(b.source)||b.kind==='audio'&&!['microphone','screen-audio'].includes(b.source))throw Error('Invalid media kind.');
  if((b.source==='screen'||b.source==='camera')&&r.cinema.members.has(p.userId)&&!r.cinema.members.get(p.userId).background)throw Error('Leave Cinema before publishing video.');
  if([...p.producers.values()].some(t=>t.appData.source===b.source))throw Error('Source already published.');
  const producer=await t.produce({kind:b.kind,rtpParameters:b.rtpParameters,appData:{source:b.source,userId:p.userId}});p.producers.set(producer.id,producer);producer.on('transportclose',()=>closeProducer(p,producer.id));if(b.source==='microphone')await r.levels.addProducer({producerId:producer.id});broadcast(r,'producers',descriptors(r));return {id:producer.id};
 }
 if(b.method==='close-producer'){closeProducer(p,b.producerId);return {};}
 if(b.method==='consume'){
  if(!t||t.appData.direction!=='recv'||p.consumers.size>=32)throw Error('Invalid receive transport.');
  const producer=descriptors(r).find(x=>x.id===b.producerId&&(x.userId!==p.userId||t.appData.role==='display'&&x.kind==='video'));if(!producer||!acceptsMedia(t,producer.kind)||!r.router.canConsume({producerId:b.producerId,rtpCapabilities:b.rtpCapabilities}))throw Error('Cannot consume this source.');
  if([...p.consumers.values()].some(c=>c.producerId===b.producerId))throw Error('Already receiving this source.');
  const c=await t.consume({producerId:b.producerId,rtpCapabilities:b.rtpCapabilities,paused:true});if(c.kind==='video')await c.setPreferredLayers({spatialLayer:producer.source==='screen'||r.call.members.length<=2?2:1,temporalLayer:2}).catch(()=>{});p.consumers.set(c.id,c);c.on('transportclose',()=>p.consumers.delete(c.id));c.on('producerclose',()=>{p.consumers.delete(c.id);send(p,'consumer-closed',{id:c.id});});return {id:c.id,producerId:c.producerId,kind:c.kind,rtpParameters:c.rtpParameters,appData:producer};
 }
 if(b.method==='close-consumer'){const c=p.consumers.get(b.consumerId);if(c){c.close();p.consumers.delete(c.id);}return {};}
 if(b.method==='resume-consumer'){const c=p.consumers.get(b.consumerId);if(!c)throw Error('Consumer not found.');await c.resume();return {};}
 if(b.method==='layers'){const c=p.consumers.get(b.consumerId);if(c&&c.kind==='video')await c.setPreferredLayers({spatialLayer:b.main===true?2:0,temporalLayer:b.main===true?2:0}).catch(()=>{});return {};}
 if(b.method==='restart-ice'){if(!t)throw Error('Transport not found.');return t.restartIce();}
 if(b.method==='cinema-join'){if(b.visible!==undefined&&typeof b.visible!=='boolean')throw Error('Invalid Cinema visibility.');if(b.visible!==false)for(const t of p.producers.values())if(t.appData.source==='screen'||t.appData.source==='camera')closeProducer(p,t.id);r.cinema.join(p.userId,b.visible!==false);}
 else if(b.method==='cinema-visibility'){if(typeof b.visible!=='boolean')throw Error('Invalid Cinema visibility.');if(b.visible)for(const t of p.producers.values())if(t.appData.source==='screen'||t.appData.source==='camera')closeProducer(p,t.id);r.cinema.visibility(p.userId,b.visible);}
 else if(b.method==='cinema-leave')r.cinema.disconnected(p.userId,r.call.owner_id===p.userId||p.canControl===true);
 else if(b.method==='cinema-report')r.cinema.report(p.userId,b);
 else if(b.method==='cinema-source')r.cinema.setSource(p.userId,b,manager||!!m.can_source);
 else if(b.method==='cinema-link')r.cinema.setLink(p.userId,b,manager||!!m.can_source);
 else if(b.method==='cinema-command')r.cinema.command(p.userId,b,manager||!!m.can_control);
 else throw Error('Unknown signaling method.');
 await save(r,p);snapshot(r);return r.cinema.snapshot();
}
async function main(){
 if(!process.env.CHATBOX_MEDIA_ANNOUNCED_ADDRESS)throw Error('CHATBOX_MEDIA_ANNOUNCED_ADDRESS is required.');
 worker=await mediasoup.createWorker({logLevel:'warn'});worker.on('died',()=>process.exit(1));
 rtcServer=await worker.createWebRtcServer({listenInfos:['udp','tcp'].map(protocol=>({protocol,ip:'0.0.0.0',announcedAddress:process.env.CHATBOX_MEDIA_ANNOUNCED_ADDRESS,port:Number(process.env.CHATBOX_MEDIA_PORT||7882)}))});
 const server=http.createServer((req,res)=>{if(req.url==='/health'){res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify({ok:!closing,rooms:rooms.size}));}else{res.writeHead(404);res.end();}});
 const wss=new WebSocketServer({noServer:true,maxPayload:16384,perMessageDeflate:false});
 server.on('upgrade',(req,socket,head)=>{if(req.url!=='/call-live'||!clientOrigins.has(req.headers.origin)){socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));});
 wss.on('connection',ws=>{
  const p={ws,producers:new Map(),consumers:new Map(),transports:new Map(),closed:false,chain:Promise.resolve(),count:0,window:Date.now(),checking:false,lastPong:Date.now(),lastPing:0};
  ws.on('pong',()=>{p.lastPong=Date.now();});
  const timer=setTimeout(()=>ws.close(4001,'Authentication required'),5000);
  ws.on('message',raw=>{p.chain=p.chain.then(async()=>{
   if(Date.now()-p.window>1000){p.window=Date.now();p.count=0;}if(++p.count>80)throw Error('Too many signaling requests.');
   const b=JSON.parse(raw.toString());if(!Number.isSafeInteger(b.id)||!b.method)throw Error('Invalid request.');
   try{
    let result;
    if(!p.room){if(b.method!=='auth')throw Error('Authentication required.');const g=await admission({action:'redeem',ticket:b.ticket});Object.assign(p,g);p.chatAccess=g.call.chat_access!==false;const candidate=rooms.get(g.callId);p.room=candidate?.pending?await candidate.pending:await getRoom(g);const old=p.room.peers.get(p.userId);if(old){cleanup(old);old.ws.close(4009,'Call control transferred');}p.room.peers.set(p.userId,p);const present=await admission(identity(p,'presence'));p.chatAccess=present.call.chat_access!==false;updateCall(p.room,present.call,p.userId);clearTimeout(timer);result={userId:p.userId,call:callState(p.room,p),cinema:p.room.cinema.snapshot(),producers:descriptors(p.room)};snapshot(p.room);}
    else if(b.method.startsWith('cinema-')){const run=p.room.queue.then(()=>rpc(p,b));p.room.queue=run.catch(()=>{});result=await run;}
    else result=await rpc(p,b);
    if(ws.readyState===1)ws.send(JSON.stringify({id:b.id,result}));
   }catch(e){if(ws.readyState===1)ws.send(JSON.stringify({id:b.id,error:e.message||'Signaling failed'}));}
  }).catch(()=>ws.close(4000,'Invalid signaling'));});
  ws.on('close',()=>{clearTimeout(timer);cleanup(p);});ws.on('error',()=>cleanup(p));
 });
 const watchdog=setInterval(()=>{for(const r of rooms.values()){if(!r.peers)continue;for(const p of r.peers.values()){if(Date.now()-p.lastPong>26000){cleanup(p);p.ws.terminate();continue;}if(Date.now()-p.lastPing>=8000&&p.ws.readyState===1){p.lastPing=Date.now();p.ws.ping();}if(p.checking)continue;p.checking=true;refresh(p).then(()=>{p.admissionFailures=0;snapshot(r);}).catch(error=>{if(error.status===401||error.status===403){cleanup(p);p.ws.close(4003,'Call authorization expired');}else if((p.admissionFailures=(p.admissionFailures||0)+1)>=4){cleanup(p);p.ws.close(1012,'Admission service temporarily unavailable');}}).finally(()=>{p.checking=false;});}if(now()-r.lastSaved>10000&&r.peers.size){r.lastSaved=now();save(r,r.peers.values().next().value);}}},2000);watchdog.unref();
 server.listen(Number(process.env.CHATBOX_MEDIA_SIGNAL_PORT||35566),'127.0.0.1');
 const shutdown=()=>{closing=true;clearInterval(watchdog);for(const r of rooms.values())if(r.peers)for(const p of r.peers.values()){cleanup(p);p.ws.close(1012,'Media service restarting');}setTimeout(()=>{worker.close();server.close();process.exit(0);},300).unref();};process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
}
main().catch(e=>{console.error('Media service failed:',e.message);process.exit(1);});
