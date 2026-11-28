import {createHash,randomBytes,randomUUID} from 'node:crypto';
import type {NextRequest,NextResponse} from 'next/server';
import {getDbConnection} from './db';
import {sessionCapabilities,primarySessionId} from './session-authority';
import {delegatedSession} from './admin-delegation';
import {sessionDeviceRelation} from './session-device-policy';
import {requestIp,browserFromUserAgent} from './request-meta';
import {ensureSupportSchema} from './support-service';
import {cleanDeviceSignals,normalizeUsernameStem,scoreDeviceMatch,DEVICE_RULES,DEVICE_POLICY,type DeviceSignals} from './device-ban-policy';
type Db=ReturnType<typeof getDbConnection>;
type Row=Record<string,any>;
export const DEVICE_COOKIE='chatbox_device';
const ready=new WeakSet<Db>();
const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
export type DeviceContext={id:string;token:string;signals:DeviceSignals;phase:string;committed?:boolean;attemptId?:string};
export class DeviceBanError extends Error{readonly status=403;constructor(message='Access from this device is blocked. Contact support.'){super(message);}}
export function ensureDeviceSchema(db:Db){
  if(ready.has(db))return;
  db.exec(`CREATE TABLE IF NOT EXISTS device_registry(id TEXT PRIMARY KEY,token_hash TEXT UNIQUE NOT NULL,created_at TEXT NOT NULL,last_seen_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS device_observations(user_id TEXT NOT NULL,device_id TEXT NOT NULL,username TEXT NOT NULL,signals_json TEXT NOT NULL,observed_at TEXT NOT NULL,PRIMARY KEY(user_id,device_id));
    CREATE INDEX IF NOT EXISTS device_observations_user ON device_observations(user_id,observed_at);
    CREATE TABLE IF NOT EXISTS device_bans(id TEXT PRIMARY KEY,user_id TEXT,username TEXT NOT NULL,display_name TEXT,reason TEXT NOT NULL,source TEXT NOT NULL,actor_id TEXT,created_at TEXT NOT NULL,lifted_at TEXT,lifted_by TEXT,active INTEGER NOT NULL DEFAULT 1,trigger_ban_id TEXT,profiles_json TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS device_bans_user ON device_bans(user_id,active);
    CREATE TABLE IF NOT EXISTS device_ban_markers(ban_id TEXT NOT NULL,device_id TEXT NOT NULL,PRIMARY KEY(ban_id,device_id));
    CREATE INDEX IF NOT EXISTS device_ban_markers_device ON device_ban_markers(device_id,ban_id);
    CREATE TABLE IF NOT EXISTS device_ban_signals(ban_id TEXT NOT NULL,key TEXT NOT NULL,value TEXT NOT NULL,weight INTEGER NOT NULL,PRIMARY KEY(ban_id,key,value));
    CREATE INDEX IF NOT EXISTS device_ban_signals_lookup ON device_ban_signals(key,value,ban_id);
    CREATE TABLE IF NOT EXISTS device_ban_attempts(id TEXT PRIMARY KEY,ban_id TEXT NOT NULL,device_id TEXT NOT NULL,user_id TEXT,claimed_username TEXT NOT NULL,phase TEXT NOT NULL,level TEXT NOT NULL,score INTEGER NOT NULL,evidence_json TEXT NOT NULL,signals_json TEXT NOT NULL,review_status TEXT NOT NULL,reviewed_by TEXT,reviewed_at TEXT,review_note TEXT,created_at TEXT NOT NULL,last_seen_at TEXT NOT NULL,hit_count INTEGER NOT NULL DEFAULT 1,dedupe TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS device_ban_attempts_recent ON device_ban_attempts(last_seen_at DESC,id);
    CREATE INDEX IF NOT EXISTS device_ban_attempts_dedupe ON device_ban_attempts(dedupe,last_seen_at);
    CREATE INDEX IF NOT EXISTS device_ban_attempts_review ON device_ban_attempts(review_status,level);
    CREATE TABLE IF NOT EXISTS device_ban_exceptions(ban_id TEXT NOT NULL,subject TEXT NOT NULL,created_at TEXT NOT NULL,admin_id TEXT NOT NULL,PRIMARY KEY(ban_id,subject));`);
  db.exec('CREATE TABLE IF NOT EXISTS device_session_bindings(session_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,device_id TEXT NOT NULL);CREATE INDEX IF NOT EXISTS device_session_device ON device_session_bindings(device_id);');
  db.prepare('DELETE FROM device_session_bindings WHERE session_id NOT IN (SELECT id FROM sessions)').run();
  const columns=new Set((db.prepare('PRAGMA table_info(users)').all() as {name:string}[]).map(row=>row.name));
  for(const column of ['banned_at','ban_reason','banned_by_admin_id'])if(!columns.has(column))db.exec(`ALTER TABLE users ADD COLUMN ${column} TEXT`);
  // Existing account bans remain enforced. No invented historical device data.
  db.prepare(`INSERT OR IGNORE INTO device_bans(id,user_id,username,display_name,reason,source,actor_id,created_at,profiles_json)
    SELECT 'legacy:'||u.id,u.id,u.username,u.display_name,COALESCE(u.ban_reason,'Existing account ban'),'legacy',u.banned_by_admin_id,u.banned_at,'[]'
    FROM users u WHERE u.banned_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM device_bans b WHERE b.user_id=u.id)`).run();
  db.exec(`CREATE TABLE IF NOT EXISTS account_device_blocks(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,device_id TEXT NOT NULL,source_session_id TEXT,created_by TEXT NOT NULL,device_name TEXT,browser TEXT,ip_address TEXT,created_at TEXT NOT NULL,lifted_at TEXT,UNIQUE(user_id,device_id));`);
  // Repair older user reports that accidentally became global device bans.
  db.prepare(`INSERT OR IGNORE INTO account_device_blocks(id,user_id,device_id,created_by,device_name,created_at)
    SELECT 'migrated:'||a.id,a.user_id,a.device_id,a.user_id,'Reported device',a.created_at FROM device_ban_attempts a JOIN device_bans b ON b.id=a.ban_id WHERE b.source='user_report' AND b.active=1 AND a.user_id IS NOT NULL`).run();
  db.prepare("UPDATE device_bans SET active=0,lifted_at=COALESCE(lifted_at,?) WHERE source='user_report' AND active=1").run(new Date().toISOString());
  db.prepare("UPDATE device_ban_attempts SET review_status='account_scoped',reviewed_at=? WHERE review_status='pending' AND ban_id IN (SELECT id FROM device_bans WHERE source='user_report')").run(new Date().toISOString());
  db.prepare("UPDATE device_bans SET active=0,lifted_at=COALESCE(lifted_at,?) WHERE active=1 AND NOT EXISTS(SELECT 1 FROM users u WHERE u.id=device_bans.user_id AND u.banned_at IS NOT NULL)").run(new Date().toISOString());
  db.prepare("DELETE FROM device_ban_signals WHERE key IN ('language','timeZone')").run();
  // Re-score old evidence once so removed signals cannot keep an old row strong.
  const outdated=db.prepare("SELECT id,level,score,evidence_json,signals_json FROM device_ban_attempts WHERE json_valid(evidence_json) AND COALESCE(json_extract(evidence_json,'$.policy.version'),0)<2").all() as Row[];
  for(const row of outdated){
    const evidence=JSON.parse(row.evidence_json);if(!evidence||!Array.isArray(evidence.signals))continue;
    const removed=evidence.signals.filter((item:Row)=>['language','timeZone'].includes(item.key));
    evidence.signals=evidence.signals.filter((item:Row)=>!['language','timeZone'].includes(item.key));
    const score=row.level==='known'?100:Math.max(0,row.score-removed.reduce((n:number,item:Row)=>n+Number(item.points||0),0));
    evidence.available=Math.max(0,Number(evidence.available||0)-removed.filter((item:Row)=>item.state!=='unknown').length);
    evidence.policy=DEVICE_POLICY;
    const level=row.level==='known'?'known':score>=DEVICE_POLICY.high&&evidence.available>=6&&evidence.hardwareFamilies>=2?'high':score>=DEVICE_POLICY.suspect?'suspect':'weak';
    let signals:Row={};try{signals=JSON.parse(row.signals_json);}catch{}
    delete signals.language;delete signals.timeZone;
    db.prepare("UPDATE device_ban_attempts SET level=?,score=?,evidence_json=?,signals_json=?,review_status=CASE WHEN ?='weak' AND review_status='pending' THEN 'none' ELSE review_status END WHERE id=?").run(level,score,JSON.stringify(evidence),JSON.stringify(signals),level,row.id);
  }
  ready.add(db);
}
export function bindDeviceSession(sessionId:string,userId:string,context:DeviceContext|undefined){
  if(!context?.committed)return;const db=getDbConnection();ensureDeviceSchema(db);
  db.prepare('INSERT OR REPLACE INTO device_session_bindings(session_id,user_id,device_id) VALUES(?,?,?)').run(sessionId,userId,context.id);
}
export function enforceBoundSessionDevice(sessionId:string,userId:string){
  const db=getDbConnection();ensureDeviceSchema(db);
  const row=db.prepare('SELECT device_id FROM device_session_bindings WHERE session_id=? AND user_id=?').get(sessionId,userId) as {device_id:string}|undefined;
  if(!row)return;
  const blocked=Boolean(db.prepare('SELECT 1 FROM account_device_blocks WHERE user_id=? AND device_id=? AND lifted_at IS NULL').get(userId,row.device_id)||db.prepare(`SELECT 1 FROM device_ban_markers m JOIN device_bans b ON b.id=m.ban_id WHERE m.device_id=? AND b.active=1 AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=b.user_id AND owner.banned_at IS NOT NULL) AND NOT EXISTS(SELECT 1 FROM device_ban_exceptions e WHERE e.ban_id=b.id AND e.subject IN (?,?))`).get(row.device_id,'user:'+userId,'device:'+row.device_id));
  if(blocked){db.prepare('DELETE FROM sessions WHERE id=? AND user_id=? AND id NOT IN (SELECT session_id FROM admin_delegations)').run(sessionId,userId);throw new DeviceBanError();}
}
export function reportCompromisedSession(db:Db,userId:string,sessionId:string,currentSessionId:string){
  ensureDeviceSchema(db);
  return db.transaction(()=>{
    const access=sessionCapabilities(db,userId,currentSessionId);
    if(!access.canReportDevices)throw Error('Only a primary or trusted session can report another device.');
    const target=db.prepare('SELECT * FROM sessions WHERE id=? AND user_id=?').get(sessionId,userId) as Row|undefined;
    if(!target)throw Error('Session not found.');
    if(delegatedSession(sessionId,db))throw Error('Admin account access cannot be reported or signed out.');
    if(sessionId===primarySessionId(db,userId)||target.trusted===1)throw Error('A primary or trusted device cannot be reported.');
    const relation=sessionDeviceRelation(db,userId,currentSessionId,sessionId);
    if(relation.sameDeviceAsCurrent||relation.highDeviceSimilarity)throw Error('This device matches your current device. You cannot report your own device.');
    const binding=db.prepare('SELECT device_id FROM device_session_bindings WHERE session_id=? AND user_id=?').get(sessionId,userId) as Row|undefined;
    if(!binding)throw Error('This device has not been identified yet. You can sign out the session without reporting it.');
    // Do not revoke a protected session sharing the same browser marker.
    if(db.prepare("SELECT 1 FROM device_session_bindings b JOIN sessions s ON s.id=b.session_id WHERE b.user_id=? AND b.device_id=? AND (s.trusted=1 OR s.id=? OR s.id IN (SELECT session_id FROM admin_delegations))").get(userId,binding.device_id,primarySessionId(db,userId)||''))throw Error('A primary or trusted device cannot be reported.');
    db.prepare(`INSERT INTO account_device_blocks(id,user_id,device_id,source_session_id,created_by,device_name,browser,ip_address,created_at) VALUES(?,?,?,?,?,?,?,?,?)
      ON CONFLICT(user_id,device_id) DO UPDATE SET source_session_id=excluded.source_session_id,created_by=excluded.created_by,device_name=excluded.device_name,browser=excluded.browser,ip_address=excluded.ip_address,created_at=excluded.created_at,lifted_at=NULL`).run(randomUUID(),userId,binding.device_id,sessionId,currentSessionId,target.device_name,target.browser,target.ip_address,new Date().toISOString());
    db.prepare('DELETE FROM sessions WHERE user_id=? AND id IN (SELECT session_id FROM device_session_bindings WHERE user_id=? AND device_id=?) AND id NOT IN (SELECT session_id FROM admin_delegations)').run(userId,userId,binding.device_id);
    return true;
  })();
}
export function listAccountDeviceBlocks(userId:string){const db=getDbConnection();ensureDeviceSchema(db);return db.prepare('SELECT id,device_name AS deviceName,browser,ip_address AS ipAddress,created_at AS createdAt FROM account_device_blocks WHERE user_id=? AND lifted_at IS NULL ORDER BY created_at DESC').all(userId);}
export function liftReportedDevice(userId:string,currentSessionId:string,id:string){const db=getDbConnection();ensureDeviceSchema(db);if(!sessionCapabilities(db,userId,currentSessionId).canReportDevices)throw Error('Only a primary or trusted session can restore a reported device.');const result=db.prepare('UPDATE account_device_blocks SET lifted_at=? WHERE id=? AND user_id=? AND lifted_at IS NULL').run(new Date().toISOString(),id,userId);if(!result.changes)throw Error('Reported device not found.');}
export function deviceContextForRequest(req:NextRequest,raw:unknown,phase:string):DeviceContext{
  const db=getDbConnection();ensureDeviceSchema(db);
  const cookie=req.cookies.get(DEVICE_COOKIE)?.value||'';
  const found=/^[a-f0-9]{64}$/.test(cookie)?db.prepare('SELECT id FROM device_registry WHERE token_hash=?').get(hash(cookie)) as {id:string}|undefined:undefined;
  const signals=cleanDeviceSignals(raw),ua=req.headers.get('user-agent')||'';
  // Prefer the server-observed browser family; JSON cannot supply network tags.
  const family=browserFromUserAgent(ua).toLowerCase();if(family!=='unknown browser')signals.browser=family;
  const ip=requestIp(req);if(ip&&!['unknown ip','local'].includes(ip.toLowerCase()))signals.network=hash('chatbox-device-network:'+ip);
  return {id:found?.id||randomUUID(),token:found?cookie:randomBytes(32).toString('hex'),signals,phase};
}
function commitContext(db:Db,context:DeviceContext){
  const now=new Date().toISOString();
  db.prepare('INSERT INTO device_registry(id,token_hash,created_at,last_seen_at) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET last_seen_at=excluded.last_seen_at').run(context.id,hash(context.token),now,now);context.committed=true;
}
export function setDeviceCookie(response:NextResponse,context:DeviceContext|undefined,request:NextRequest){
  if(!context?.committed)return;
  const secure=process.env.SESSION_COOKIE_SECURE==='false'?false:process.env.NODE_ENV==='production'||request.nextUrl.protocol==='https:';
  response.cookies.set(DEVICE_COOKIE,context.token,{httpOnly:true,secure,sameSite:'lax',path:'/',maxAge:31536000});
}
/** Existing authenticated sessions are checked only when their opaque browser marker is already known as blocked. */
export function enforceKnownDeviceCookie(request:NextRequest,userId:string,username:string){
  const cookie=request.cookies.get(DEVICE_COOKIE)?.value||'';
  if(!/^[a-f0-9]{64}$/.test(cookie))return;
  const db=getDbConnection();ensureDeviceSchema(db);const device=db.prepare('SELECT id FROM device_registry WHERE token_hash=?').get(hash(cookie)) as {id:string}|undefined;
  if(!device)return;
  if(!db.prepare('SELECT 1 FROM device_ban_markers m JOIN device_bans b ON b.id=m.ban_id WHERE m.device_id=? AND b.active=1 AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=b.user_id AND owner.banned_at IS NOT NULL) LIMIT 1').get(device.id)&&!db.prepare('SELECT 1 FROM account_device_blocks WHERE user_id=? AND device_id=? AND lifted_at IS NULL').get(userId,device.id))return;
  // If this browser is already authenticated, revoke only the compromised
  // session represented by this cookie; the account being targeted is not banned.
  const sessionToken=request.cookies.get('chatbox_session')?.value||'';
  try{enforceDeviceReturn({id:device.id,token:cookie,signals:{},phase:'session',committed:true},username,userId);}catch(error){if(error instanceof DeviceBanError&&sessionToken)db.prepare('DELETE FROM sessions WHERE token_hash=? AND user_id=? AND id NOT IN (SELECT session_id FROM admin_delegations)').run(hash(sessionToken),userId);throw error;}
}
function profiles(db:Db,userId:string){return (db.prepare('SELECT device_id,signals_json,observed_at FROM device_observations WHERE user_id=? ORDER BY observed_at DESC LIMIT 20').all(userId) as Row[]).map(row=>({deviceId:row.device_id,signals:JSON.parse(row.signals_json),observedAt:row.observed_at}));}
function indexBan(db:Db,id:string,items:Row[],username:string,source:string){
  const insert=db.prepare('INSERT OR IGNORE INTO device_ban_signals(ban_id,key,value,weight) VALUES(?,?,?,?)');
  for(const item of items){
    if(item.deviceId)db.prepare('INSERT OR IGNORE INTO device_ban_markers(ban_id,device_id) VALUES(?,?)').run(id,item.deviceId);
    if(source==='automatic')continue; // Never propagate fuzzy bans into new fuzzy seeds.
    for(const rule of DEVICE_RULES){const value=item.signals?.[rule.key];if(value!==undefined)insert.run(id,rule.key,hash(String(value)),rule.weight);}
  }
  const stem=normalizeUsernameStem(username);if(source!=='automatic'&&stem.length>=4)insert.run(id,'username',hash(stem),4);
}
export function banAccountWithDevices(db:Db,userId:string,reason:string,actorId:string|null,source='manual',triggerBanId:string|null=null){
  ensureDeviceSchema(db);ensureSupportSchema(db);
  const user=db.prepare('SELECT username,display_name FROM users WHERE id=?').get(userId) as Row|undefined;if(!user)throw Error('User not found.');
  const id=randomUUID(),now=new Date().toISOString(),items=profiles(db,userId);
  db.transaction(()=>{
    db.prepare('INSERT OR REPLACE INTO ban_presentation VALUES(?,0)').run(userId);
    db.prepare('INSERT INTO device_bans(id,user_id,username,display_name,reason,source,actor_id,created_at,trigger_ban_id,profiles_json) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id,userId,user.username,user.display_name,reason,source,actorId,now,triggerBanId,JSON.stringify(items));
    indexBan(db,id,items,user.username,source);
    db.prepare(`UPDATE users
      SET banned_at=?,ban_reason=?,banned_by_admin_id=?
      WHERE id=?`).run(now,reason,actorId,userId);
    db.prepare('DELETE FROM sessions WHERE user_id=? AND id NOT IN (SELECT session_id FROM admin_delegations)').run(userId);
  })();return id;
}
export function liftAccountDeviceBan(db:Db,userId:string,adminId:string){
  ensureDeviceSchema(db);const now=new Date().toISOString();
  db.transaction(()=>{
    const attempts=db.prepare("SELECT DISTINCT ban_id,device_id FROM device_ban_attempts WHERE user_id=? AND review_status IN ('automatic','confirmed')").all(userId) as Row[];
    for(const item of attempts)db.prepare('INSERT OR REPLACE INTO device_ban_exceptions VALUES(?,?,?,?)').run(item.ban_id,'user:'+userId,now,adminId);
    db.prepare('UPDATE device_bans SET active=0,lifted_at=?,lifted_by=? WHERE user_id=? AND active=1').run(now,adminId,userId);
    db.prepare('UPDATE users SET banned_at=NULL,ban_reason=NULL,banned_by_admin_id=NULL WHERE id=?').run(userId);
  })();
}
function observe(db:Db,context:DeviceContext,userId:string,username:string){
  const old=db.prepare('SELECT signals_json FROM device_observations WHERE user_id=? AND device_id=?').get(userId,context.id) as {signals_json:string}|undefined;
  const signals={...(old?JSON.parse(old.signals_json):{}),...context.signals};
  db.prepare('INSERT INTO device_observations(user_id,device_id,username,signals_json,observed_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,device_id) DO UPDATE SET username=excluded.username,signals_json=excluded.signals_json,observed_at=excluded.observed_at').run(userId,context.id,username,JSON.stringify(signals),new Date().toISOString());
}
function bestCandidate(db:Db,context:DeviceContext,username:string,userId?:string){
  const marker=db.prepare('SELECT b.* FROM device_bans b JOIN device_ban_markers m ON m.ban_id=b.id WHERE m.device_id=? AND b.active=1 AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=b.user_id AND owner.banned_at IS NOT NULL) ORDER BY b.created_at DESC').all(context.id) as Row[];
  const predicates:string[]=[],args:(string|number)[]=[];
  for(const rule of DEVICE_RULES)if(context.signals[rule.key]!==undefined){predicates.push('(s.key=? AND s.value=?)');args.push(rule.key,hash(String(context.signals[rule.key])));}
  const stem=normalizeUsernameStem(username);if(stem.length>=4){predicates.push('(s.key=? AND s.value=?)');args.push('username',hash(stem));}
  const fuzzy=predicates.length?db.prepare(`SELECT b.* FROM device_bans b JOIN device_ban_signals s ON s.ban_id=b.id WHERE b.active=1 AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=b.user_id AND owner.banned_at IS NOT NULL) AND b.source!='automatic' AND (${predicates.join(' OR ')}) GROUP BY b.id ORDER BY SUM(s.weight) DESC,b.created_at DESC LIMIT 300`).all(...args) as Row[]:[];
  const own=userId?db.prepare('SELECT b.* FROM device_bans b WHERE b.user_id=? AND b.active=1 AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=b.user_id AND owner.banned_at IS NOT NULL) ORDER BY b.created_at DESC LIMIT 1').all(userId) as Row[]:[];
  const known=new Set(marker.map(row=>row.id)),seen=new Set<string>();let best:Row|undefined;
  for(const ban of [...own,...marker,...fuzzy]){
    if(seen.has(ban.id))continue;seen.add(ban.id);
    if(ban.user_id!==userId&&db.prepare('SELECT 1 FROM device_ban_exceptions WHERE ban_id=? AND subject IN (?,?)').get(ban.id,userId?'user:'+userId:'','device:'+context.id))continue;
    const items=JSON.parse(ban.profiles_json) as Row[];
    let result=scoreDeviceMatch({},context.signals,ban.username,username);
    for(const item of items){const score=scoreDeviceMatch(item.signals||{},context.signals,ban.username,username);if(score.score>result.score)result=score;}
    const exact=known.has(ban.id)||Boolean(userId&&ban.user_id===userId);
    const candidate={ban,...result,score:exact?100:result.score,level:exact?'known':result.level,exact};
    if(!best||candidate.score>best.score)best=candidate;
  }
  return best;
}
export function enforceDeviceReturn(context:DeviceContext|undefined,username:string,userId?:string){
  if(!context)return;
  const db=getDbConnection();ensureDeviceSchema(db);commitContext(db,context);
  if(userId)observe(db,context,userId,username);
  if(userId&&db.prepare('SELECT 1 FROM account_device_blocks WHERE user_id=? AND device_id=? AND lifted_at IS NULL').get(userId,context.id))throw new DeviceBanError('This device is blocked from this account. The account owner can restore access in Reported devices.');
  const result=bestCandidate(db,context,username,userId);
  if(!result||result.score<=0)return;
  const blocked=result.level==='known',now=new Date().toISOString();
  const evidence={policy:DEVICE_POLICY,exact:result.exact,available:result.available,hardwareFamilies:result.hardwareFamilies,signals:result.evidence,username:result.username};
  const dedupe=hash([context.id,userId||'',username.toLowerCase(),context.phase,result.ban.id,result.level,JSON.stringify(context.signals)].join('|'));
  db.transaction(()=>{
    const existing=db.prepare("SELECT id FROM device_ban_attempts WHERE dedupe=? AND julianday(last_seen_at)>julianday('now','-30 minutes') ORDER BY last_seen_at DESC LIMIT 1").get(dedupe) as {id:string}|undefined;
    if(existing){context.attemptId=existing.id;db.prepare('UPDATE device_ban_attempts SET hit_count=hit_count+1,last_seen_at=? WHERE id=?').run(now,existing.id);}
    else{const id=randomUUID();context.attemptId=id;db.prepare('INSERT INTO device_ban_attempts(id,ban_id,device_id,user_id,claimed_username,phase,level,score,evidence_json,signals_json,review_status,created_at,last_seen_at,dedupe) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id,result.ban.id,context.id,userId||null,username.slice(0,80),context.phase,result.level,result.score,JSON.stringify(evidence),JSON.stringify(context.signals),blocked?'automatic':['suspect','high'].includes(result.level)?'pending':'none',now,now,dedupe);}
    if(blocked){
      // A match to someone else's ban blocks this login attempt only. Never
      // propagate the original user's ban onto the account being targeted.
      // The already-authenticated session is rejected by enforceKnownDeviceCookie.
      db.prepare('INSERT OR IGNORE INTO device_ban_markers(ban_id,device_id) VALUES(?,?)').run(result.ban.id,context.id);
      // A verified sign-in attempt against an older account ban can teach the
      // system that account's first real device without inventing past data.
      if(userId&&result.ban.user_id===userId&&result.ban.source!=='automatic'){
        const existing=JSON.parse(result.ban.profiles_json||'[]') as Row[];
        if(!existing.some(item=>item.deviceId===context.id)){
          const observation=db.prepare('SELECT signals_json,observed_at FROM device_observations WHERE user_id=? AND device_id=?').get(userId,context.id) as Row|undefined;
          const item={deviceId:context.id,signals:observation?JSON.parse(observation.signals_json):context.signals,observedAt:observation?.observed_at||now};
          existing.push(item);db.prepare('UPDATE device_bans SET profiles_json=? WHERE id=?').run(JSON.stringify(existing.slice(-20)),result.ban.id);indexBan(db,result.ban.id,[item],result.ban.username,result.ban.source);
        }
      }
    }
  })();
  if(blocked)throw new DeviceBanError();
}
export function attachRegisteredDevice(context:DeviceContext|undefined,userId:string,username:string){
  if(!context)return;const db=getDbConnection();ensureDeviceSchema(db);observe(db,context,userId,username);
  if(context.attemptId)db.prepare('UPDATE device_ban_attempts SET user_id=? WHERE id=? AND user_id IS NULL').run(userId,context.attemptId);
}
const activeSeed="b.active=1 AND EXISTS(SELECT 1 FROM users owner WHERE owner.id=b.user_id AND owner.banned_at IS NOT NULL)";
export function deviceBanAlerts(db:Db){ensureDeviceSchema(db);return db.prepare(`SELECT COUNT(*) pending,MAX(a.last_seen_at) latest FROM device_ban_attempts a JOIN device_bans b ON b.id=a.ban_id WHERE ${activeSeed} AND a.level IN ('suspect','high') AND a.review_status='pending'`).get();}
export function deviceBanRecords(db:Db,params:URLSearchParams){
  ensureDeviceSchema(db);const page=Math.max(1,Math.min(100000,Math.floor(Number(params.get('page'))||1))),offset=(page-1)*30;
  if(params.get('view')==='bans'){
    const active=params.get('active')||params.get('status')||'all';
    if(!['all','active','lifted'].includes(active))throw Error('Invalid ban state.');
    const where=active==='active'?activeSeed:active==='lifted'?`NOT (${activeSeed})`:'1';
    const total=(db.prepare(`SELECT COUNT(*) n FROM device_bans b WHERE ${where}`).get() as {n:number}).n;
    const rows=db.prepare(`SELECT b.*,(CASE WHEN ${activeSeed} THEN 1 ELSE 0 END) active,(SELECT SUM(hit_count) FROM device_ban_attempts a WHERE a.ban_id=b.id) attempts FROM device_bans b WHERE ${where} ORDER BY b.created_at DESC,b.id LIMIT 30 OFFSET ?`).all(offset);
    return {rows,total,page,pageSize:30,alerts:deviceBanAlerts(db),policy:DEVICE_POLICY};
  }
  const raw=params.get('levels')||params.get('level')||params.get('status')||'all';
  if(raw==='none')return {rows:[],total:0,page,pageSize:30,alerts:deviceBanAlerts(db),policy:DEVICE_POLICY};
  const levels=raw==='all'?[]:Array.from(new Set(raw.split(',').filter(Boolean)));
  if(levels.some(level=>!['weak','suspect','high','known'].includes(level)))throw Error('Invalid match level.');
  const where=activeSeed+(levels.length?` AND a.level IN (${levels.map(()=>'?').join(',')})`:'');
  const total=(db.prepare(`SELECT COUNT(*) n FROM device_ban_attempts a JOIN device_bans b ON b.id=a.ban_id WHERE ${where}`).get(...levels) as {n:number}).n;
  const rows=db.prepare(`SELECT a.*,b.username original_username,b.display_name original_display_name,b.created_at original_banned_at,b.active original_active,b.reason original_reason FROM device_ban_attempts a JOIN device_bans b ON b.id=a.ban_id WHERE ${where} ORDER BY a.last_seen_at DESC,a.id LIMIT 30 OFFSET ?`).all(...levels,offset);
  return {rows,total,page,pageSize:30,alerts:deviceBanAlerts(db),policy:DEVICE_POLICY};
}
export function reviewDeviceAttempt(db:Db,id:string,decision:'ban'|'dismiss',adminId:string,note:string){
  ensureDeviceSchema(db);const attempt=db.prepare('SELECT * FROM device_ban_attempts WHERE id=?').get(id) as Row|undefined;
  if(!attempt)throw Error('Attempt not found.');
  if(!db.prepare(`SELECT 1 FROM device_bans b WHERE b.id=? AND ${activeSeed}`).get(attempt.ban_id))throw Error('This ban is no longer active.');
  const userReported=attempt.phase==='user_report';
  if((!userReported&&!['suspect','high'].includes(attempt.level))||attempt.review_status!=='pending')throw Error('This attempt is no longer pending review.');
  db.transaction(()=>{
    const now=new Date().toISOString();
    if(decision==='dismiss'){
      db.prepare('INSERT OR REPLACE INTO device_ban_exceptions VALUES(?,?,?,?)').run(attempt.ban_id,userReported?'device:'+attempt.device_id:attempt.user_id?'user:'+attempt.user_id:'device:'+attempt.device_id,now,adminId);
      if(userReported)db.prepare('UPDATE device_bans SET active=0,lifted_at=?,lifted_by=? WHERE id=?').run(now,adminId,attempt.ban_id);
    }
    else if(!userReported&&attempt.user_id)banAccountWithDevices(db,attempt.user_id,note||'Device match confirmed by administrator',adminId,'confirmed',attempt.ban_id);
    else db.prepare('INSERT OR IGNORE INTO device_ban_markers(ban_id,device_id) VALUES(?,?)').run(attempt.ban_id,attempt.device_id);
    db.prepare('UPDATE device_ban_attempts SET review_status=?,reviewed_by=?,reviewed_at=?,review_note=? WHERE id=?').run(decision==='ban'?'confirmed':'dismissed',adminId,now,note.slice(0,1000)||null,id);
  })();
}
