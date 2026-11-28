import {delegatedSession} from './admin-delegation';
import type { getDbConnection } from "@/lib/db";
type Database = ReturnType<typeof getDbConnection>;

export function primarySessionId(db: Database, userId: string): string | undefined {
  db.exec("CREATE TABLE IF NOT EXISTS session_authority (user_id TEXT PRIMARY KEY, session_id TEXT NOT NULL)");
  const saved = db.prepare("SELECT a.session_id FROM session_authority a JOIN sessions s ON s.id=a.session_id AND s.user_id=a.user_id WHERE a.user_id = ? AND s.verified_state='approved' AND s.id NOT IN (SELECT session_id FROM admin_delegations)").get(userId) as {session_id:string} | undefined;
  if (saved) return saved.session_id;
  db.prepare('DELETE FROM session_authority WHERE user_id=?').run(userId);
  // Existing accounts retain their earliest approved trusted session. A new
  // secondary session never becomes primary merely by being approved.
  const first = db.prepare("SELECT id FROM sessions WHERE user_id = ? AND trusted = 1 AND verified_state = 'approved' AND expires_at > ? AND id NOT IN (SELECT session_id FROM admin_delegations) ORDER BY created_at ASC, rowid ASC LIMIT 1").get(userId, new Date().toISOString()) as {id:string} | undefined;
  if (first) db.prepare("INSERT OR IGNORE INTO session_authority (user_id, session_id) VALUES (?, ?)").run(userId, first.id);
  return first?.id;
}

export function setPrimarySession(db: Database, userId: string, sessionId: string) {
  if(delegatedSession(sessionId,db))throw Error('Admin access sessions cannot become primary.');
  if (!db.prepare("SELECT 1 FROM sessions WHERE id=? AND user_id=? AND verified_state='approved'").get(sessionId,userId)) throw new Error('Approved session not found.');
  db.exec("CREATE TABLE IF NOT EXISTS session_authority (user_id TEXT PRIMARY KEY, session_id TEXT NOT NULL)");
  db.prepare("INSERT INTO session_authority (user_id, session_id) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET session_id = excluded.session_id").run(userId, sessionId);
  db.prepare("UPDATE sessions SET expires_at='9999-12-31T23:59:59.999Z',trusted=1 WHERE id=? AND user_id=?").run(sessionId,userId);
}

export function sessionCapabilities(db:Database,userId:string,sessionId:string) {
  if(delegatedSession(sessionId,db))return {isPrimary:false,trusted:true,approved:true,canManageSecurity:true,canReportDevices:true,canGrantTrust:false};
  const primary=primarySessionId(db,userId);
  const session=db.prepare('SELECT created_at,trusted,verified_state,expires_at FROM sessions WHERE id=? AND user_id=?').get(sessionId,userId) as {created_at:string;trusted:number;verified_state:string;expires_at:string}|undefined;
  const approved=Boolean(session&&session.verified_state==='approved'&&(sessionId===primary||Date.parse(session.expires_at)>Date.now()));
  const isPrimary=approved&&primary===sessionId;
  const trusted=approved&&session?.trusted===1;
  const oldEnough=Boolean(session&&Date.now()-Date.parse(session.created_at)>=48*60*60*1000);
  return {isPrimary,trusted,approved,canManageSecurity:approved&&(isPrimary||trusted||oldEnough),canReportDevices:approved&&(isPrimary||trusted),canGrantTrust:approved&&(isPrimary||trusted)};
}
