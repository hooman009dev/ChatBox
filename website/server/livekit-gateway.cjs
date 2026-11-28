'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const paths=new Set(['/rtc','/rtc/v1','/rtc/validate','/rtc/v1/validate']);
function loopback(value){const url=new URL(value);if(url.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Gateway upstream must be loopback.');return url;}
function createGateway({api,upstream,secret,origins,onDiagnostic=()=>{}}){
 loopback(api);loopback(upstream);if(!secret)throw Error('Missing admission secret.');const allowed=origins instanceof Set?origins:new Set(origins),active=new Set();let reconciling=false;
 async function internal(body){const response=await fetch(new URL('/api/calls/audio/internal',api),{method:'POST',headers:{'content-type':'application/json','x-chatbox-media':secret},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});if(!response.ok)throw Error('Audio admission rejected');return response.json();}
 async function authorize(request){
  const url=new URL(request.url,'http://localhost');if(!paths.has(url.pathname)||request.method!=='GET')throw Error('Route unavailable');
  if(request.headers.origin&&!allowed.has(request.headers.origin))throw Error('Origin unavailable');
  const token=url.searchParams.get('access_token')||(request.headers.authorization||'').replace(/^Bearer /i,'');
  if(!token||token.length>8192)throw Error('Token unavailable');
  await internal({action:'admit',token});
 }
 function upstreamRequest(request){
  const headers={...request.headers,host:new URL(upstream).host};delete headers['x-chatbox-media'];
  const incoming=new URL(request.url,'http://localhost');
  return http.request(new URL(incoming.pathname+incoming.search,upstream),{method:'GET',headers,timeout:15000});
 }
 const server=http.createServer(async(req,res)=>{
  if(req.headers.origin&&allowed.has(req.headers.origin)){res.setHeader('Access-Control-Allow-Origin',req.headers.origin);res.setHeader('Vary','Origin');}
  if(req.url==='/health'){res.writeHead(200,{'content-type':'application/json'});res.end('{"ok":true}');return;}
  try{await authorize(req);}catch(error){onDiagnostic({stage:'http-rejected',reason:error.message});res.writeHead(403,{'Cache-Control':'no-store'});res.end('Audio admission rejected');return;}
  if(req.destroyed)return;const outgoing=upstreamRequest(req);
  outgoing.on('response',response=>{const headers={...response.headers,'cache-control':'no-store'};delete headers['access-control-allow-origin'];delete headers['access-control-allow-credentials'];delete headers.vary;res.writeHead(response.statusCode||502,headers);response.pipe(res);});
  outgoing.on('error',()=>{if(!res.headersSent)res.writeHead(502);res.end();});outgoing.on('timeout',()=>outgoing.destroy());res.on('close',()=>outgoing.destroy());outgoing.end();
 });
 server.on('upgrade',async(req,socket,head)=>{
  try{await authorize(req);}catch(error){onDiagnostic({stage:'websocket-rejected',reason:error.message});socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');return;}
  onDiagnostic({stage:'websocket-admitted'});
  if(socket.destroyed)return;const outgoing=upstreamRequest(req);
  outgoing.on('upgrade',(response,remote,remoteHead)=>{
   if(socket.destroyed){remote.destroy();return;}
   socket.write(`HTTP/1.1 ${response.statusCode} ${response.statusMessage}\r\n`+Object.entries(response.headers).map(([key,value])=>`${key}: ${value}\r\n`).join('')+'\r\n');
   if(remoteHead.length)socket.write(remoteHead);if(head.length)remote.write(head);
   const pair={socket,remote};active.add(pair);const close=()=>{active.delete(pair);socket.destroy();remote.destroy();};
   socket.on('error',close);remote.on('error',close);socket.on('close',close);remote.on('close',close);socket.pipe(remote);remote.pipe(socket);
  });
  outgoing.on('response',response=>{socket.end(`HTTP/1.1 ${response.statusCode||502} Rejected\r\nConnection: close\r\n\r\n`);response.resume();});
  outgoing.on('error',()=>socket.destroy());outgoing.on('timeout',()=>outgoing.destroy());socket.on('close',()=>outgoing.destroy());outgoing.end();
 });
 const timer=setInterval(async()=>{if(reconciling)return;reconciling=true;try{await internal({action:'reconcile'});}catch{/* No tokens or private upstream error bodies are logged. */}finally{reconciling=false;}},2000);timer.unref();
 server.on('close',()=>{clearInterval(timer);for(const {socket,remote} of active){socket.destroy();remote.destroy();}});
 server.stop=()=>{for(const {socket,remote} of active){socket.destroy();remote.destroy();}server.close();};
 return server;
}
if(require.main===module){
 const ops=path.join(process.cwd(),'.chatbox-ops'),configPath=path.join(ops,'livekit.json'),secretPath=path.join(ops,'media-secret');
 for(const file of [ops,configPath,secretPath])if(fs.lstatSync(file).isSymbolicLink())throw Error('Linked gateway configuration.');
 const config=JSON.parse(fs.readFileSync(configPath,'utf8')),secret=fs.readFileSync(secretPath,'utf8').trim();
 const gateway=createGateway({api:process.env.CHATBOX_INTERNAL_URL||'http://127.0.0.1:35565',upstream:config.internalUrl||'http://127.0.0.1:7880',secret,origins:[process.env.CHATBOX_PUBLIC_URL||'https://chatbox.hooman009.ir','http://127.0.0.1:42681','http://127.0.0.1:42682'],onDiagnostic:event=>{if(event.stage.endsWith('-rejected'))console.warn('[ChatBox audio admission]',event.stage,event.reason);}});
 gateway.listen(35567,'127.0.0.1');process.on('SIGTERM',()=>gateway.stop());process.on('SIGINT',()=>gateway.stop());
}
module.exports={createGateway};
