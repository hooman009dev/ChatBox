/** Shared call identity and admission. These additive tables intentionally have no
 * cascading FKs: legacy snapshot writers replace users/chats/calls in one transaction. */
import {createHash, randomBytes, randomUUID, timingSafeEqual} from 'crypto';
import fs from 'fs';
import path from 'path';
import {getDbConnection, withDbTransaction} from './db';
import {userFeatures, ensureUserFeatures} from './user-features';
import {validDelegation} from './admin-delegation';
import {allowAccountPath} from './identity-store';
import {isUserSuspended} from './auth';
import {assertGroupCallEnabled} from './group-call-policy';
import {liveKitConfig,liveKitEnabledForCall} from './livekit-config';

type DB=ReturnType<typeof getDbConnection>;
export type LiveMember={user_id:string;state:string;joined_at:number;seen_at:number;instance:string|null;session_id:string|null;can_speak:number;can_control:number;can_source:number;name?:string;avatar?:string};
type LiveCall={id:string;origin_chat_id:string;chat_id:string;owner_id:string;created_at:number;ended_at:number|null;shared:number;owner_missing_at:number|null;audio_engine:'mediasoup'|'livekit';audio_locked:number};
const ready=new WeakSet<DB>();
export function ensureLiveCalls(db=getDbConnection()) {
 if(ready.has(db))return; ensureUserFeatures(db);
 db.exec(`CREATE TABLE IF NOT EXISTS live_calls(id TEXT PRIMARY KEY,origin_chat_id TEXT NOT NULL,chat_id TEXT NOT NULL,owner_id TEXT NOT NULL,created_at INTEGER NOT NULL,ended_at INTEGER,shared INTEGER NOT NULL DEFAULT 0,owner_missing_at INTEGER);
 CREATE TABLE IF NOT EXISTS live_call_members(call_id TEXT NOT NULL,user_id TEXT NOT NULL,state TEXT NOT NULL,joined_at INTEGER NOT NULL,seen_at INTEGER NOT NULL,instance TEXT,session_id TEXT,can_speak INTEGER NOT NULL DEFAULT 1,can_control INTEGER NOT NULL DEFAULT 0,can_source INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(call_id,user_id));
 CREATE INDEX IF NOT EXISTS live_member_user ON live_call_members(user_id,state);
 CREATE TABLE IF NOT EXISTS live_call_invites(call_id TEXT NOT NULL,user_id TEXT NOT NULL,inviter_id TEXT NOT NULL,expires_at INTEGER NOT NULL,state TEXT NOT NULL,PRIMARY KEY(call_id,user_id));
 CREATE TABLE IF NOT EXISTS live_call_tickets(hash TEXT PRIMARY KEY,call_id TEXT NOT NULL,user_id TEXT NOT NULL,session_id TEXT NOT NULL,instance TEXT NOT NULL,expires_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS live_cinema(call_id TEXT PRIMARY KEY,snapshot TEXT NOT NULL,updated_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS live_call_requests(call_id TEXT NOT NULL,user_id TEXT NOT NULL,permission TEXT NOT NULL,requested_at INTEGER NOT NULL,PRIMARY KEY(call_id,user_id,permission));`);
 const columns=db.prepare('PRAGMA table_info(live_calls)').all() as {name:string}[];
 if(!columns.some(c=>c.name==='audio_engine'))db.exec("ALTER TABLE live_calls ADD COLUMN audio_engine TEXT NOT NULL DEFAULT 'mediasoup'");
 if(!columns.some(c=>c.name==='audio_locked'))db.exec('ALTER TABLE live_calls ADD COLUMN audio_locked INTEGER NOT NULL DEFAULT 1');
 db.exec(`CREATE TABLE IF NOT EXISTS live_audio_clients(session_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,supported INTEGER NOT NULL,seen_at INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS live_audio_grants(call_id TEXT NOT NULL,user_id TEXT NOT NULL,session_id TEXT NOT NULL,instance TEXT NOT NULL,generation TEXT NOT NULL,room TEXT NOT NULL,identity TEXT NOT NULL UNIQUE,PRIMARY KEY(call_id,user_id));
 CREATE TABLE IF NOT EXISTS live_audio_status(identity TEXT PRIMARY KEY,ready INTEGER NOT NULL DEFAULT 0,muted INTEGER NOT NULL DEFAULT 1);`);
 if(!db.inTransaction)ready.add(db);
}
export function registerLiveAudioClient(uid:string,sid:string,supported:boolean){const db=getDbConnection();ensureLiveCalls(db);liveSession(uid,sid,db);db.prepare('INSERT INTO live_audio_clients VALUES(?,?,?,?) ON CONFLICT(session_id) DO UPDATE SET user_id=excluded.user_id,supported=excluded.supported,seen_at=excluded.seen_at').run(sid,uid,supported?1:0,Date.now());return {ok:true};}
function supportsLiveAudio(db:DB,uid:string,sid?:string):boolean{
 const cutoff=Date.now()-90000;
 if(sid)return !!db.prepare('SELECT 1 FROM live_audio_clients WHERE user_id=? AND session_id=? AND supported=1 AND seen_at>?').get(uid,sid,cutoff);
 const recent=db.prepare("SELECT s.id FROM sessions s WHERE s.user_id=? AND s.verified_state<>'denied' AND julianday(s.expires_at)>julianday('now') AND julianday(COALESCE(s.last_seen_at,s.created_at))>julianday(?)").all(uid,new Date(cutoff).toISOString()) as {id:string}[];
 return recent.length>0&&recent.every(s=>supportsLiveAudio(db,uid,s.id));
}
function fail(message:string):never{throw new Error(message);}
function premium(id:string,db:DB){if(!userFeatures(id,db).premium)fail('Premium is required.');}
function callRow(db:DB,id:string){const c=db.prepare('SELECT * FROM live_calls WHERE id=? AND ended_at IS NULL').get(id) as LiveCall|undefined;return c??fail('Call has ended.');}
function member(db:DB,id:string,uid:string){return db.prepare("SELECT * FROM live_call_members WHERE call_id=? AND user_id=? AND state IN ('joined','connected')").get(id,uid) as LiveMember|undefined;}
function assertMember(db:DB,id:string,uid:string){callRow(db,id);premium(uid,db);return member(db,id,uid)??fail('Not a call participant.');}
function blocked(db:DB,a:string,b:string){return !!db.prepare('SELECT 1 FROM block_relations WHERE (user_id=? AND blocked_user_id=?) OR (user_id=? AND blocked_user_id=?)').get(a,b,b,a);}
function contact(db:DB,a:string,b:string){return !!db.prepare("SELECT 1 FROM personal_contacts WHERE user_id=? AND contact_user_id=? UNION SELECT 1 FROM friend_requests WHERE status='accepted' AND ((from_user_id=? AND to_user_id=?) OR (from_user_id=? AND to_user_id=?))").get(a,b,a,b,b,a)||!!db.prepare("SELECT 1 FROM chats c JOIN chat_members a ON a.chat_id=c.id JOIN chat_members b ON b.chat_id=c.id WHERE c.kind='direct' AND a.user_id=? AND b.user_id=?").get(a,b);}
function inviteAllowed(db:DB,a:string,b:string){
 if(a===b||!db.prepare('SELECT 1 FROM users WHERE id=?').get(b))fail('Invalid contact.');premium(b,db);
 if(blocked(db,a,b))fail('Invitation is not allowed.');
 // A ringing call requires acceptance. Group auto-add privacy never governs it.
}
function busy(db:DB,uid:string,except=''){
 if(db.prepare("SELECT 1 FROM live_call_members m JOIN live_calls c ON c.id=m.call_id WHERE m.user_id=? AND m.call_id<>? AND c.ended_at IS NULL AND m.state IN ('joined','connected') AND m.seen_at>?").get(uid,except,Date.now()-45000))fail('Call busy.');
 if(db.prepare("SELECT 1 FROM calls c JOIN call_participants p ON p.call_id=c.id WHERE p.user_id=? AND c.id<>? AND c.offer_sdp<>'sfu:v1' AND c.status IN ('ringing','active') AND julianday(c.updated_at)>julianday('now','-120 seconds')").get(uid,except))fail('Call busy.');
}
function expire(db:DB){
 db.prepare('DELETE FROM live_call_requests WHERE requested_at<?').run(Date.now()-600000);
 db.prepare("UPDATE live_call_invites SET state='expired' WHERE state='ringing' AND expires_at<=?").run(Date.now());db.prepare('DELETE FROM live_call_tickets WHERE expires_at<=?').run(Date.now());
 db.prepare("UPDATE live_call_members SET state='left',instance=NULL WHERE state IN ('joined','connected') AND seen_at<?").run(Date.now()-45000);
 const ended=db.prepare("SELECT c.id FROM live_calls c WHERE c.ended_at IS NULL AND (NOT EXISTS(SELECT 1 FROM live_call_members m WHERE m.call_id=c.id AND m.state IN ('joined','connected')) OR (c.created_at<? AND NOT EXISTS(SELECT 1 FROM live_call_invites i WHERE i.call_id=c.id AND i.state='ringing') AND NOT EXISTS(SELECT 1 FROM live_call_members m WHERE m.call_id=c.id AND m.user_id<>c.owner_id AND m.state IN ('joined','connected')) AND EXISTS(SELECT 1 FROM calls h WHERE h.id=c.id AND h.status='ringing')))").all(Date.now()-45000) as {id:string}[];
 for(const c of ended)endLiveCall(db,c.id);
 // An answered private call cannot survive as a permanent one-person busy
 // session after a browser disappears or its login is revoked.
 const abandoned=db.prepare("SELECT c.id FROM live_calls c JOIN chats chat ON chat.id=c.origin_chat_id JOIN calls h ON h.id=c.id WHERE c.ended_at IS NULL AND c.shared=0 AND chat.kind='direct' AND h.answered_at IS NOT NULL AND (SELECT COUNT(*) FROM live_call_members m WHERE m.call_id=c.id AND m.state IN ('joined','connected'))<2").all() as {id:string}[];
 for(const c of abandoned)endLiveCall(db,c.id);
}
function occupied(db:DB,id:string){return (db.prepare("SELECT COUNT(*) n FROM (SELECT user_id FROM live_call_members WHERE call_id=? AND state IN ('joined','connected') UNION SELECT user_id FROM live_call_invites WHERE call_id=? AND state='ringing' AND expires_at>?)").get(id,id,Date.now()) as {n:number}).n;}
function addInvite(db:DB,c:LiveCall,uid:string,target:string,requireContact=true){
 assertMember(db,c.id,uid);if(c.owner_id!==uid&&db.prepare("SELECT 1 FROM live_call_members WHERE call_id=? AND user_id=? AND state='kicked'").get(c.id,target))fail('Only the manager can invite this participant again.');if(requireContact&&!contact(db,uid,target))fail('Choose one of your contacts.');inviteAllowed(db,uid,target);busy(db,target,c.id);
 if(c.audio_engine==='livekit'&&c.audio_locked&&!supportsLiveAudio(db,target))fail('This participant needs to update CupTalk before joining this call.');
 if(member(db,c.id,target)||db.prepare("SELECT 1 FROM live_call_invites WHERE call_id=? AND user_id=? AND state='ringing' AND expires_at>?").get(c.id,target,Date.now()))return;
 if(occupied(db,c.id)>=8)fail('The call is full (8 participants).');
 db.prepare("INSERT INTO live_call_invites VALUES(?,?,?,?,'ringing') ON CONFLICT(call_id,user_id) DO UPDATE SET inviter_id=excluded.inviter_id,expires_at=excluded.expires_at,state='ringing'").run(c.id,target,uid,Date.now()+45000);
 db.prepare('INSERT OR IGNORE INTO call_participants VALUES(?,?)').run(c.id,target);
}
export async function createLiveCall(uid:string,chatId:string,sessionId?:string){return withDbTransaction(db=>{
 ensureLiveCalls(db);expire(db);premium(uid,db);busy(db,uid);
 const chat=db.prepare("SELECT * FROM chats WHERE id=? AND kind IN ('direct','group')").get(chatId) as {kind:string;title:string}|undefined;
 if(!chat||!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,uid))fail('Access denied.');
 if(chat.kind==='group')assertGroupCallEnabled(chatId,db);
 const ids=(db.prepare('SELECT user_id FROM chat_members WHERE chat_id=? AND user_id<>? ORDER BY joined_at').all(chatId,uid) as {user_id:string}[]).map(x=>x.user_id);
 const targets=ids.filter(id=>userFeatures(id,db).premium).slice(0,7);if(!targets.length)fail('No Premium participant is available.');
 const id=randomUUID(),now=Date.now(),iso=new Date(now).toISOString();
 db.prepare('INSERT INTO live_calls(id,origin_chat_id,chat_id,owner_id,created_at) VALUES(?,?,?,?,?)').run(id,chatId,chatId,uid,now);
 db.prepare("INSERT INTO calls(id,chat_id,initiator_id,media_intent,offer_sdp,status,created_at,updated_at) VALUES(?,?,?,'audio','sfu:v1','ringing',?,?)").run(id,chatId,uid,iso,iso);
 db.prepare("INSERT INTO live_call_members(call_id,user_id,state,joined_at,seen_at,can_control,can_source) VALUES(?,?,'joined',?,?,1,1)").run(id,uid,now,now);
 db.prepare('INSERT INTO call_participants VALUES(?,?)').run(id,uid);
 const c=callRow(db,id);for(const t of targets){if(chat.kind==='direct')addInvite(db,c,uid,t,false);else {try{addInvite(db,c,uid,t,false);}catch{ /* unavailable members do not block the other callers */ }}}
 if(!db.prepare("SELECT 1 FROM live_call_invites WHERE call_id=? AND state='ringing'").get(id))fail('No participant can accept this call.');
 const invited=db.prepare("SELECT user_id FROM live_call_invites WHERE call_id=? AND state='ringing'").all(id) as {user_id:string}[];
 const modern=!!sessionId&&liveKitEnabledForCall(liveKitConfig(),[uid,...invited.map(t=>t.user_id)])&&supportsLiveAudio(db,uid,sessionId)&&invited.every(t=>supportsLiveAudio(db,t.user_id));
 db.prepare('UPDATE live_calls SET audio_engine=?,audio_locked=0 WHERE id=?').run(modern?'livekit':'mediasoup',id);
 return liveSnapshot(uid,id,db);
});}
function commonChat(db:DB,c:LiveCall,uid:string){
 // Accepting a phone call grants call membership only. It must never auto-add
 // someone to a permanent group or expose the caller's private conversation.
 const count=(db.prepare("SELECT COUNT(*) n FROM live_call_members WHERE call_id=? AND state IN ('joined','connected')").get(c.id) as {n:number}).n;
 const outsider=!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(c.chat_id,uid);
 if(!c.shared&&(count>2||outsider))db.prepare('UPDATE live_calls SET shared=1 WHERE id=?').run(c.id);
}

export async function liveAction(uid:string,id:string,action:string,body:Record<string,unknown>,sessionId?:string){return withDbTransaction(db=>{
 ensureLiveCalls(db);expire(db);const c=callRow(db,id);premium(uid,db);
 if(action==='abandon'){
  const m=member(db,id,uid);if(!m||m.instance!==body.instance)return {ok:true};
  if(c.owner_id===uid||!c.shared&&(db.prepare('SELECT kind FROM chats WHERE id=?').get(c.origin_chat_id) as {kind:string})?.kind==='direct')endLiveCall(db,id,uid);
  else db.prepare("UPDATE live_call_members SET state='left',instance=NULL WHERE call_id=? AND user_id=?").run(id,uid);
  return {ok:true};
 }else if(action==='accept'){
  const inv=db.prepare("SELECT * FROM live_call_invites WHERE call_id=? AND user_id=? AND state='ringing' AND expires_at>?").get(id,uid,Date.now()) as {inviter_id:string}|undefined;
  if(!inv)fail('Invitation expired.');inviteAllowed(db,inv.inviter_id,uid);busy(db,uid,id);
  if(c.audio_engine==='livekit'&&(!sessionId||!supportsLiveAudio(db,uid,sessionId))){if(c.audio_locked)fail('Update CupTalk before joining this call.');db.prepare("UPDATE live_calls SET audio_engine='mediasoup' WHERE id=?").run(id);}
  db.prepare('UPDATE live_calls SET audio_locked=1 WHERE id=?').run(id);
  db.prepare("UPDATE live_call_invites SET state='accepted' WHERE call_id=? AND user_id=?").run(id,uid);
  const now=Date.now();db.prepare("INSERT INTO live_call_members(call_id,user_id,state,joined_at,seen_at) VALUES(?,?,'joined',?,?) ON CONFLICT(call_id,user_id) DO UPDATE SET state='joined',seen_at=excluded.seen_at,instance=NULL,session_id=NULL").run(id,uid,now,now);
  commonChat(db,c,uid);db.prepare("UPDATE calls SET status='active',answered_at=COALESCE(answered_at,?),updated_at=? WHERE id=?").run(new Date().toISOString(),new Date().toISOString(),id);
 }else if(action==='decline'){
  db.prepare("UPDATE live_call_invites SET state='declined' WHERE call_id=? AND user_id=? AND state='ringing'").run(id,uid);
  if(!db.prepare("SELECT 1 FROM live_call_invites WHERE call_id=? AND state='ringing' AND expires_at>?").get(id,Date.now())&&!db.prepare("SELECT 1 FROM live_call_members WHERE call_id=? AND user_id<>? AND state IN ('joined','connected')").get(id,c.owner_id))endLiveCall(db,id,uid);
 }else{
  const m=assertMember(db,id,uid);
  if(action==='invite'){if(m.state!=='connected')fail('Connect before inviting.');const targets=Array.isArray(body.targets)?body.targets.map(String):[String(body.target||'')];if(!targets.length||targets.length>7||new Set(targets).size!==targets.length)fail('Choose up to seven participants.');for(const target of targets)addInvite(db,c,uid,target);}
  else if(action==='cancel-invite'){const target=String(body.target||'');const inv=db.prepare("SELECT inviter_id FROM live_call_invites WHERE call_id=? AND user_id=? AND state='ringing'").get(id,target) as {inviter_id:string}|undefined;if(!inv||c.owner_id!==uid&&inv.inviter_id!==uid)fail('Only the host or inviter can cancel this invitation.');db.prepare("UPDATE live_call_invites SET state='cancelled' WHERE call_id=? AND user_id=? AND state='ringing'").run(id,target);}
  else if(action==='leave'||action==='end'){
   if(action==='end'&&c.owner_id!==uid)fail('Only the call manager can end this call.');
   db.prepare("UPDATE live_call_members SET state='left',instance=NULL WHERE call_id=? AND user_id=?").run(id,uid);
   const privateAnswered=!c.shared&&(db.prepare('SELECT kind FROM chats WHERE id=?').get(c.origin_chat_id) as {kind?:string})?.kind==='direct'&&!!(db.prepare('SELECT answered_at FROM calls WHERE id=?').get(id) as {answered_at?:string})?.answered_at;
   const remaining=(db.prepare("SELECT COUNT(*) n FROM live_call_members WHERE call_id=? AND state IN ('joined','connected')").get(id) as {n:number}).n;
   if(action==='end'||c.owner_id===uid||!remaining||privateAnswered&&remaining<2&&!db.prepare("SELECT 1 FROM live_call_invites WHERE call_id=? AND state='ringing' AND expires_at>?").get(id,Date.now()))endLiveCall(db,id,uid);
  }else if(action==='permissions'){
   if(c.owner_id!==uid)fail('Only the call manager can change permissions.');const target=String(body.target||'');assertMember(db,id,target);
   if(target===c.owner_id)fail('Transfer management before changing your own permissions.');
   for(const [key,column] of [['speak','can_speak'],['control','can_control'],['source','can_source']])if(typeof body[key]==='boolean')db.prepare(`UPDATE live_call_members SET ${column}=? WHERE call_id=? AND user_id=?`).run(body[key]?1:0,id,target);
  }else if(action==='request-permission'){
   const permission=String(body.permission||'');if(!['speak','control','source'].includes(permission))fail('Invalid permission request.');const column=({speak:'can_speak',control:'can_control',source:'can_source'} as const)[permission as 'speak'|'control'|'source'];
   if(!column||c.owner_id===uid)fail('Invalid permission request.');if(m[column])fail('Permission is already granted.');
   db.prepare('INSERT INTO live_call_requests VALUES(?,?,?,?) ON CONFLICT(call_id,user_id,permission) DO NOTHING').run(id,uid,permission,Date.now());
  }else if(action==='resolve-request'){
   if(c.owner_id!==uid)fail('Only the call manager can change permissions.');
   const target=String(body.target||''),permission=String(body.permission||''),column=({speak:'can_speak',control:'can_control',source:'can_source'} as const)[permission as 'speak'|'control'|'source'];
   if(!['speak','control','source'].includes(permission)||!column||typeof body.approved!=='boolean')fail('Invalid permission request.');assertMember(db,id,target);
   if(!db.prepare('SELECT 1 FROM live_call_requests WHERE call_id=? AND user_id=? AND permission=?').get(id,target,permission))fail('Request expired.');
   if(body.approved)db.prepare(`UPDATE live_call_members SET ${column}=1 WHERE call_id=? AND user_id=?`).run(id,target);
   db.prepare('DELETE FROM live_call_requests WHERE call_id=? AND user_id=? AND permission=?').run(id,target,permission);
  }else if(action==='kick'){
   if(c.owner_id!==uid)fail('Only the call manager can remove a participant.');const target=String(body.target||'');assertMember(db,id,target);
   if(target===c.owner_id)fail('Use leave or transfer management.');
   db.prepare("UPDATE live_call_members SET state='kicked',instance=NULL,session_id=NULL WHERE call_id=? AND user_id=?").run(id,target);
   db.prepare('DELETE FROM live_call_tickets WHERE call_id=? AND user_id=?').run(id,target);
   db.prepare('DELETE FROM live_call_requests WHERE call_id=? AND user_id=?').run(id,target);
  }else if(action==='transfer'){
   if(c.owner_id!==uid)fail('Only the manager can transfer management.');const target=String(body.target||'');const t=assertMember(db,id,target);if(t.state!=='connected')fail('Choose a connected participant.');db.prepare('UPDATE live_calls SET owner_id=?,owner_missing_at=NULL WHERE id=?').run(target,id);db.prepare('UPDATE live_call_members SET can_speak=1,can_control=1,can_source=1 WHERE call_id=? AND user_id=?').run(id,target);
  }else fail('Unknown call action.');
 }
 return action==='decline'||action==='leave'||action==='end'?{ok:true}:liveSnapshot(uid,id,db);
});}
function endLiveCall(db:DB,id:string,uid?:string){db.prepare('UPDATE live_calls SET ended_at=? WHERE id=? AND ended_at IS NULL').run(Date.now(),id);db.prepare("UPDATE calls SET status='ended',updated_at=?,ended_by_user_id=? WHERE id=?").run(new Date().toISOString(),uid??null,id);db.prepare("UPDATE live_call_invites SET state='cancelled' WHERE call_id=? AND state='ringing'").run(id);db.prepare("UPDATE live_call_members SET state='left',instance=NULL WHERE call_id=?").run(id);db.prepare('DELETE FROM live_call_tickets WHERE call_id=?').run(id);}
export function liveSnapshot(uid:string,id:string,db=getDbConnection()){
 ensureLiveCalls(db);const c=callRow(db,id);assertMember(db,id,uid);
 const history=db.prepare('SELECT answered_at,connected_at FROM calls WHERE id=?').get(id) as {answered_at:string|null;connected_at:string|null}|undefined;
 const members=db.prepare("SELECT m.*,u.display_name name,u.avatar_url avatar FROM live_call_members m JOIN users u ON u.id=m.user_id WHERE m.call_id=? AND m.state IN ('joined','connected') ORDER BY m.joined_at,m.user_id").all(id) as LiveMember[];
 const audioMembers=members.map(m=>{if(c.audio_engine!=='livekit')return m;const status=db.prepare('SELECT s.ready,s.muted FROM live_audio_status s JOIN live_audio_grants g ON g.identity=s.identity WHERE g.call_id=? AND g.user_id=? AND g.instance=? AND g.session_id=?').get(id,m.user_id,m.instance,m.session_id) as {ready:number;muted:number}|undefined;return {...m,audio_state:status?.ready?(status.muted?'muted':'active'):'pending'};});
 return {...c,snapshot_at:Date.now(),chat_access:!!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(c.chat_id,uid),answered_at:history?.answered_at?Date.parse(history.answered_at):null,connected_at:history?.connected_at?Date.parse(history.connected_at):null,requests:c.owner_id===uid?db.prepare('SELECT r.*,u.display_name name FROM live_call_requests r JOIN users u ON u.id=r.user_id WHERE r.call_id=? AND r.requested_at>?').all(id,Date.now()-600000):[],members:audioMembers.map(({session_id,instance,...m})=>m),invites:db.prepare("SELECT i.user_id,i.inviter_id,i.state,i.expires_at,u.display_name name,u.avatar_url avatar FROM live_call_invites i JOIN users u ON u.id=i.user_id WHERE call_id=? AND i.state='ringing' AND i.expires_at>?").all(id,Date.now())};
}
/** An ended call is readable only by its own members/invitees, so a closed
 * media socket can distinguish decline, no answer and normal hangup. */
export function liveCallState(uid:string,id:string){const db=getDbConnection();ensureLiveCalls(db);expire(db);
 const c=db.prepare('SELECT * FROM live_calls WHERE id=?').get(id) as LiveCall|undefined;if(!c)fail('Call not found.');
 if(!db.prepare('SELECT 1 FROM live_call_members WHERE call_id=? AND user_id=? UNION SELECT 1 FROM live_call_invites WHERE call_id=? AND user_id=?').get(id,uid,id,uid))fail('Access denied.');
 if(c.ended_at===null)return liveSnapshot(uid,id,db);
 const h=db.prepare('SELECT initiator_id,answered_at,connected_at,ended_by_user_id FROM calls WHERE id=?').get(id) as {initiator_id:string;answered_at:string|null;connected_at:string|null;ended_by_user_id:string|null};
 const outcome=h.connected_at||h.answered_at?'ended':h.ended_by_user_id?(h.ended_by_user_id===h.initiator_id?'cancelled':'declined'):'no-answer';
 return {id,status:'ended' as const,outcome,ended_at:c.ended_at};
}
export function listLiveCalls(uid:string){const db=getDbConnection();ensureLiveCalls(db);expire(db);return {
 active:db.prepare("SELECT c.id,c.chat_id FROM live_calls c JOIN live_call_members m ON m.call_id=c.id WHERE m.user_id=? AND m.state IN ('joined','connected') AND c.ended_at IS NULL").all(uid),
 incoming:db.prepare("SELECT c.id,c.chat_id,u.display_name name,u.avatar_url avatar,i.expires_at FROM live_calls c JOIN live_call_invites i ON i.call_id=c.id JOIN users u ON u.id=i.inviter_id WHERE i.user_id=? AND i.state='ringing' AND i.expires_at>? AND c.ended_at IS NULL").all(uid,Date.now()),
 contacts:db.prepare("SELECT u.id,u.display_name name,u.avatar_url avatar FROM users u JOIN user_features f ON f.user_id=u.id AND f.premium=1 WHERE u.id<>? AND (EXISTS(SELECT 1 FROM personal_contacts p WHERE p.user_id=? AND p.contact_user_id=u.id) OR EXISTS(SELECT 1 FROM friend_requests r WHERE r.status='accepted' AND ((r.from_user_id=? AND r.to_user_id=u.id) OR (r.to_user_id=? AND r.from_user_id=u.id))) OR EXISTS(SELECT 1 FROM chats c JOIN chat_members a ON a.chat_id=c.id JOIN chat_members b ON b.chat_id=c.id WHERE c.kind='direct' AND a.user_id=? AND b.user_id=u.id)) AND NOT EXISTS(SELECT 1 FROM block_relations b WHERE (b.user_id=? AND b.blocked_user_id=u.id) OR (b.user_id=u.id AND b.blocked_user_id=?)) ORDER BY u.display_name").all(uid,uid,uid,uid,uid,uid,uid)
};}
export function liveSession(uid:string,sid:string,db=getDbConnection()){
 // A signed-in session awaiting the user's trust decision may use ordinary
 // chat/call features, just like messages. Denied and expired sessions cannot.
 const row=db.prepare("SELECT * FROM sessions WHERE id=? AND user_id=? AND verified_state<>'denied' AND julianday(expires_at)>julianday('now')").get(sid,uid);
 if(!row||!validDelegation(sid,db)||isUserSuspended(uid)||!allowAccountPath(uid,'/api/calls/live','POST'))fail('Session is no longer authorized.');premium(uid,db);
}
export async function issueLiveTicket(uid:string,sid:string,id:string,instance:string,transfer:boolean){
 if(!/^[\w-]{16,100}$/.test(instance))fail('Invalid browser instance.');
 return withDbTransaction(db=>{ensureLiveCalls(db);expire(db);liveSession(uid,sid,db);const m=assertMember(db,id,uid);
 if(m.instance&&m.instance!==instance&&m.seen_at>Date.now()-15000&&!transfer)fail('This call is already open in another tab. Transfer control to continue.');
 db.prepare('UPDATE live_call_members SET instance=?,session_id=?,seen_at=? WHERE call_id=? AND user_id=?').run(instance,sid,Date.now(),id,uid);
 if(m.instance!==instance||m.session_id!==sid)db.prepare('DELETE FROM live_audio_grants WHERE call_id=? AND user_id=?').run(id,uid);
 const ticket=randomBytes(32).toString('base64url');db.prepare('INSERT INTO live_call_tickets VALUES(?,?,?,?,?,?)').run(createHash('sha256').update(ticket).digest('hex'),id,uid,sid,instance,Date.now()+30000);
 return {ticket,url:'/call-live',callId:id};});
}
export function liveInternalSecret(){const p=path.join(process.cwd(),'.chatbox-ops','media-secret');const ops=path.dirname(p);if(fs.lstatSync(ops).isSymbolicLink())fail('Linked operations path.');if(fs.existsSync(p)&&!fs.lstatSync(p).isSymbolicLink())return fs.readFileSync(p,'utf8').trim();fail('Media service is not configured.');}
export function assertLiveSecret(value:string){const secret=liveInternalSecret();if(value.length!==secret.length||!timingSafeEqual(Buffer.from(value),Buffer.from(secret)))fail('Access denied.');}
export async function internalLive(body:Record<string,unknown>){return withDbTransaction(db=>{
 ensureLiveCalls(db);expire(db);let uid=String(body.userId||''),id=String(body.callId||''),sid=String(body.sessionId||''),instance=String(body.instance||'');
 if(body.action==='redeem'){
  const hash=createHash('sha256').update(String(body.ticket||'')).digest('hex');const t=db.prepare('SELECT * FROM live_call_tickets WHERE hash=? AND expires_at>?').get(hash,Date.now()) as {user_id:string;call_id:string;session_id:string;instance:string}|undefined;
  if(!t)fail('Ticket expired or already used.');db.prepare('DELETE FROM live_call_tickets WHERE hash=?').run(hash);uid=t.user_id;id=t.call_id;sid=t.session_id;instance=t.instance;
 }
 liveSession(uid,sid,db);const c=callRow(db,id),m=assertMember(db,id,uid);if(m.instance!==instance||m.session_id!==sid)fail('Call control was transferred.');
 if(body.action==='departed'){
  if(m.state!=='joined')return {ok:true};
  if(c.owner_id===uid||!c.shared&&(db.prepare('SELECT kind FROM chats WHERE id=?').get(c.origin_chat_id) as {kind:string})?.kind==='direct')endLiveCall(db,id,uid);
  else db.prepare("UPDATE live_call_members SET state='left',instance=NULL WHERE call_id=? AND user_id=?").run(id,uid);
  return {ok:true};
 }else if(body.action==='disconnected'){
  db.prepare("UPDATE live_call_members SET state='joined',seen_at=? WHERE call_id=? AND user_id=?").run(Date.now(),id,uid);
 }else if(body.action==='connected'||body.action==='presence'){
  if(body.action==='connected'&&c.audio_engine!=='livekit')db.prepare("UPDATE live_call_members SET state='connected',seen_at=? WHERE call_id=? AND user_id=?").run(Date.now(),id,uid);
  else db.prepare('UPDATE live_call_members SET seen_at=? WHERE call_id=? AND user_id=?').run(Date.now(),id,uid);
  if(body.action==='connected'&&db.prepare("SELECT 1 FROM live_call_members WHERE call_id=? AND user_id<>? AND state='connected'").get(id,uid))db.prepare("UPDATE calls SET status='active',connected_at=COALESCE(connected_at,?),updated_at=? WHERE id=?").run(new Date().toISOString(),new Date().toISOString(),id);
 }else db.prepare('UPDATE live_call_members SET seen_at=? WHERE call_id=? AND user_id=?').run(Date.now(),id,uid);
 // Graceful owner transfer and abandoned-call cleanup use server time only.
 db.prepare("UPDATE live_call_members SET state='left',instance=NULL WHERE call_id=? AND seen_at<?").run(id,Date.now()-45000);
 const owner=db.prepare("SELECT state,seen_at FROM live_call_members WHERE call_id=? AND user_id=?").get(id,c.owner_id) as {state:string;seen_at:number}|undefined;
 if(!owner||owner.state!=='connected'||owner.seen_at<Date.now()-6000){
  if(c.owner_missing_at===null)db.prepare('UPDATE live_calls SET owner_missing_at=? WHERE id=?').run(Date.now(),id);
  else if(Date.now()-c.owner_missing_at>=30000){const next=db.prepare("SELECT m.user_id FROM live_call_members m JOIN user_features f ON f.user_id=m.user_id AND f.premium=1 WHERE m.call_id=? AND m.state='connected' AND m.seen_at>? ORDER BY m.joined_at,m.user_id LIMIT 1").get(id,Date.now()-6000) as {user_id:string}|undefined;if(next){db.prepare('UPDATE live_calls SET owner_id=?,owner_missing_at=NULL WHERE id=?').run(next.user_id,id);db.prepare('UPDATE live_call_members SET can_speak=1,can_control=1,can_source=1 WHERE call_id=? AND user_id=?').run(id,next.user_id);}}
 }else if(c.owner_missing_at!==null)db.prepare('UPDATE live_calls SET owner_missing_at=NULL WHERE id=?').run(id);
 const saved=db.prepare('SELECT snapshot FROM live_cinema WHERE call_id=?').get(id) as {snapshot:string}|undefined;
 if(body.action==='save-cinema'){
  const snapshot=JSON.stringify(body.snapshot);if(snapshot.length>32000)fail('Cinema snapshot too large.');db.prepare('INSERT INTO live_cinema VALUES(?,?,?) ON CONFLICT(call_id) DO UPDATE SET snapshot=excluded.snapshot,updated_at=excluded.updated_at').run(id,snapshot,Date.now());
 }
 return {userId:uid,callId:id,sessionId:sid,instance,call:liveSnapshot(uid,id,db),cinema:saved?JSON.parse(saved.snapshot):null};
});}
