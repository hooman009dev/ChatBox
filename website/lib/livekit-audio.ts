import {randomUUID} from 'node:crypto';
import {AccessToken,RoomServiceClient,TokenVerifier,TrackSource,WebhookReceiver} from 'livekit-server-sdk';
import {getDbConnection,withDbTransaction} from './db';
import {ensureLiveCalls,liveSession} from './live-calls';
import {liveKitConfig} from './livekit-config';

type Grant={call_id:string;user_id:string;session_id:string;instance:string;generation:string;room:string;identity:string};
type Admission=Grant&{canSpeak:boolean;name:string};
function reject():never{throw Error('Audio admission rejected.');}
function database(){const db=getDbConnection();ensureLiveCalls(db);db.exec(`CREATE TABLE IF NOT EXISTS live_audio_status(identity TEXT PRIMARY KEY,ready INTEGER NOT NULL DEFAULT 0,muted INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS live_audio_webhooks(id TEXT PRIMARY KEY,received_at INTEGER NOT NULL);`);return db;}
export function authorizeAudioIdentity(room:string,identity:string):Admission {
 const db=database(),g=db.prepare('SELECT * FROM live_audio_grants WHERE room=? AND identity=?').get(room,identity) as Grant|undefined;
 if(!g)reject();
 liveSession(g.user_id,g.session_id,db);
 const state=db.prepare("SELECT m.can_speak,u.display_name FROM live_call_members m JOIN live_calls c ON c.id=m.call_id JOIN users u ON u.id=m.user_id WHERE c.id=? AND c.ended_at IS NULL AND c.audio_engine='livekit' AND c.audio_locked=1 AND m.user_id=? AND m.instance=? AND m.session_id=? AND m.state IN ('joined','connected') AND EXISTS(SELECT 1 FROM calls h WHERE h.id=c.id AND h.answered_at IS NOT NULL)").get(g.call_id,g.user_id,g.instance,g.session_id) as {can_speak:number;display_name:string}|undefined;
 if(!state)reject();
 return {...g,canSpeak:!!state.can_speak,name:state.display_name};
}
export async function authorizeAudioToken(token:string){
 if(!token||token.length>8192)reject();const config=liveKitConfig();
 if(!config.apiKey||!config.apiSecret)reject();
 const claims=await new TokenVerifier(config.apiKey,config.apiSecret).verify(token,0);
 if(!claims.sub||!claims.video?.room||claims.video.roomJoin!==true)reject();
 const g=authorizeAudioIdentity(claims.video.room,claims.sub);
 // Refreshed SDK tokens still resolve to the same server-owned grant. They do
 // not bypass revoked membership or an old browser instance.
 return {room:g.room,identity:g.identity,callId:g.call_id};
}
export async function issueAudioConnection(uid:string,sid:string,callId:string,instance:string){
 const g=await withDbTransaction(db=>{
  ensureLiveCalls(db);liveSession(uid,sid,db);
  const m=db.prepare("SELECT m.* FROM live_call_members m JOIN live_calls c ON c.id=m.call_id JOIN calls h ON h.id=c.id WHERE c.id=? AND c.ended_at IS NULL AND c.audio_engine='livekit' AND c.audio_locked=1 AND h.answered_at IS NOT NULL AND m.user_id=? AND m.session_id=? AND m.instance=? AND m.state IN ('joined','connected')").get(callId,uid,sid,instance);
  if(!m)reject();
  let grant=db.prepare('SELECT * FROM live_audio_grants WHERE call_id=? AND user_id=?').get(callId,uid) as Grant|undefined;
  if(!grant||grant.instance!==instance||grant.session_id!==sid){
   const generation=randomUUID();grant={call_id:callId,user_id:uid,session_id:sid,instance,generation,room:'cb-audio-'+callId,identity:uid+'.'+generation};
   db.prepare('INSERT INTO live_audio_grants VALUES(?,?,?,?,?,?,?) ON CONFLICT(call_id,user_id) DO UPDATE SET session_id=excluded.session_id,instance=excluded.instance,generation=excluded.generation,room=excluded.room,identity=excluded.identity').run(callId,uid,sid,instance,generation,grant.room,grant.identity);
  }
  return grant;
 });
 const config=liveKitConfig();if(!config.apiKey||!config.apiSecret)throw Error('Audio service is not configured.');
 const client=new RoomServiceClient(config.internalUrl,config.apiKey,config.apiSecret,{requestTimeout:4,failover:false});
 // CreateRoom is idempotent for the same name; there is no client room-create grant.
 await client.createRoom({name:g.room,maxParticipants:8,emptyTimeout:30,departureTimeout:20,metadata:JSON.stringify({chatboxCall:callId})});
 const checked=authorizeAudioIdentity(g.room,g.identity);
 const token=new AccessToken(config.apiKey,config.apiSecret,{identity:g.identity,name:checked.name,ttl:60,metadata:JSON.stringify({userId:uid,generation:g.generation})});
 token.addGrant({roomJoin:true,room:g.room,canSubscribe:true,canPublish:checked.canSpeak,canPublishSources:[TrackSource.MICROPHONE],canPublishData:false,canUpdateOwnMetadata:false});
 return {engine:'livekit' as const,url:config.url,room:g.room,identity:g.identity,userId:uid,generation:g.generation,token:await token.toJwt(),expiresAt:Date.now()+60000};
}
export async function receiveAudioWebhook(body:string,authorization:string){
 const config=liveKitConfig(),event=await new WebhookReceiver(config.apiKey,config.apiSecret).receive(body,authorization);
 if(!event.id||!event.room?.name?.startsWith('cb-audio-'))return;
 const db=database();
 if(db.prepare('SELECT 1 FROM live_audio_webhooks WHERE id=?').get(event.id))return;
 const identity=event.participant?.identity,room=event.room.name;
 if(identity){
  let g:Admission|null=null;try{g=authorizeAudioIdentity(room,identity);}catch{/* Reconciler removes revoked participants. */}
  if(g){
   if(event.event==='participant_joined'){
    db.prepare('INSERT INTO live_audio_status VALUES(?,1,1) ON CONFLICT(identity) DO UPDATE SET ready=1').run(identity);
    db.prepare("UPDATE live_call_members SET state='connected',seen_at=? WHERE call_id=? AND user_id=? AND instance=?").run(Date.now(),g.call_id,g.user_id,g.instance);
    const count=(db.prepare("SELECT COUNT(*) n FROM live_call_members WHERE call_id=? AND state='connected'").get(g.call_id) as {n:number}).n;
    if(count>1)db.prepare('UPDATE calls SET connected_at=COALESCE(connected_at,?),updated_at=? WHERE id=?').run(new Date().toISOString(),new Date().toISOString(),g.call_id);
   }else if(event.event==='participant_left'||event.event==='participant_connection_aborted'){
    // A delayed departure from a replaced connection must not erase a new join.
    // The authoritative presence reconciliation below decides current readiness.
   }else if(event.event==='track_published'||event.event==='track_unpublished'){
    db.prepare('INSERT INTO live_audio_status VALUES(?,1,?) ON CONFLICT(identity) DO UPDATE SET muted=excluded.muted').run(identity,event.event==='track_unpublished'?1:0);
   }
  }
 }
 db.prepare('INSERT OR IGNORE INTO live_audio_webhooks VALUES(?,?)').run(event.id,Date.now());
 db.prepare('DELETE FROM live_audio_webhooks WHERE received_at<?').run(Date.now()-86400000);
}
/** Called by the private gateway, never by an arbitrary user request. */
export async function reconcileAudio(){
 const config=liveKitConfig();if(!config.apiKey||!config.apiSecret)return {rooms:0};
 const db=database(),client=new RoomServiceClient(config.internalUrl,config.apiKey,config.apiSecret,{requestTimeout:4,failover:false});
 const rooms=(await client.listRooms()).filter(r=>r.name.startsWith('cb-audio-'));
 for(const room of rooms){
  const call=db.prepare("SELECT id FROM live_calls WHERE id=? AND ended_at IS NULL AND audio_engine='livekit'").get(room.name.slice('cb-audio-'.length)) as {id:string}|undefined;
  if(!call){await client.deleteRoom(room.name);continue;}
  const participants=await client.listParticipants(room.name);
  const present=new Set(participants.map(p=>p.identity));
  for(const participant of participants){
   let g:Admission;try{g=authorizeAudioIdentity(room.name,participant.identity);}catch{await client.removeParticipant(room.name,participant.identity);continue;}
   const permission=participant.permission;
   if(permission?.canPublish!==g.canSpeak||permission.canPublishData||permission.canUpdateMetadata||permission.canPublishSources.some(source=>source!==TrackSource.MICROPHONE))await client.updateParticipant(room.name,participant.identity,{permission:{canSubscribe:true,canPublish:g.canSpeak,canPublishData:false,canUpdateMetadata:false,canPublishSources:[TrackSource.MICROPHONE]}});
   const active=participant.tracks.some(t=>t.source===TrackSource.MICROPHONE&&!t.muted);
   db.prepare('INSERT INTO live_audio_status VALUES(?,1,?) ON CONFLICT(identity) DO UPDATE SET ready=1,muted=excluded.muted').run(g.identity,active?0:1);
   db.prepare("UPDATE live_call_members SET state='connected' WHERE call_id=? AND user_id=? AND instance=? AND session_id=?").run(g.call_id,g.user_id,g.instance,g.session_id);
  }
  const grants=db.prepare('SELECT identity FROM live_audio_grants WHERE room=?').all(room.name) as {identity:string}[];
  for(const grant of grants)if(!present.has(grant.identity)){
   db.prepare('UPDATE live_audio_status SET ready=0,muted=1 WHERE identity=?').run(grant.identity);
   db.prepare("UPDATE live_call_members SET state='joined' WHERE state='connected' AND EXISTS(SELECT 1 FROM live_audio_grants g WHERE g.identity=? AND g.call_id=live_call_members.call_id AND g.user_id=live_call_members.user_id AND g.instance=live_call_members.instance AND g.session_id=live_call_members.session_id)").run(grant.identity);
  }
  // Webhooks can be delayed or retried after a restart. Reconciliation must
  // also repair call history instead of leaving an established call uncounted.
  const connected=(db.prepare("SELECT COUNT(*) n FROM live_call_members WHERE call_id=? AND state='connected'").get(call.id) as {n:number}).n;
  if(connected>1){const now=new Date().toISOString();db.prepare('UPDATE calls SET connected_at=COALESCE(connected_at,?),updated_at=? WHERE id=?').run(now,now,call.id);}
 }
 return {rooms:rooms.length};
}
