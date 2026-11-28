import {createHash} from 'node:crypto';
import {getDbConnection} from './db';
const ready=new WeakSet<object>();
function db(){const value=getDbConnection();if(!ready.has(value)){value.exec('CREATE TABLE IF NOT EXISTS native_session_deliveries(session_id TEXT PRIMARY KEY,expires INTEGER NOT NULL)');ready.add(value);}return value;}
const hash=(token:string)=>createHash('sha256').update(token).digest('hex');
export function stageNativeSession(token:string,expires:number,notBefore:number){const d=db(),session=d.prepare('SELECT id,created_at FROM sessions WHERE token_hash=?').get(hash(token)) as {id:string;created_at:string}|undefined;if(session&&Date.parse(session.created_at)>=notBefore-1000)d.prepare('INSERT OR REPLACE INTO native_session_deliveries VALUES(?,?)').run(session.id,expires);}
export function confirmNativeSession(sessionId:string){db().prepare('DELETE FROM native_session_deliveries WHERE session_id=?').run(sessionId);}
export function confirmNativeToken(token:string){const d=db(),session=d.prepare('SELECT id FROM sessions WHERE token_hash=?').get(hash(token)) as {id:string}|undefined;if(session)confirmNativeSession(session.id);}
export function discardUndeliveredNativeSession(token:string){const d=db(),session=d.prepare('SELECT s.id FROM sessions s JOIN native_session_deliveries n ON n.session_id=s.id WHERE s.token_hash=?').get(hash(token)) as {id:string}|undefined;if(session)discard(session.id);}
function discard(id:string){const d=db();d.transaction(()=>{d.prepare('DELETE FROM login_alerts WHERE new_session_id=?').run(id);d.prepare('DELETE FROM sessions WHERE id=?').run(id);d.prepare('DELETE FROM native_session_deliveries WHERE session_id=?').run(id);})();}
export function undeliveredNativeSessions(now=Date.now()){const d=db();for(const row of d.prepare('SELECT session_id FROM native_session_deliveries WHERE expires<=?').all(now) as {session_id:string}[])discard(row.session_id);return new Set((d.prepare('SELECT session_id FROM native_session_deliveries').all() as {session_id:string}[]).map(row=>row.session_id));}
