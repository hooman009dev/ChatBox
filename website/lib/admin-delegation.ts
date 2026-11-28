import {getDbConnection} from './db';
type DB=ReturnType<typeof getDbConnection>;
export function ensureDelegationSchema(db:DB){db.exec('CREATE TABLE IF NOT EXISTS admin_delegations(session_id TEXT PRIMARY KEY,admin_id TEXT NOT NULL,panel_session_id TEXT NOT NULL)');}
export function delegatedSession(sessionId:string,db=getDbConnection()){
 ensureDelegationSchema(db);return db.prepare('SELECT * FROM admin_delegations WHERE session_id=?').get(sessionId) as {session_id:string;admin_id:string;panel_session_id:string}|undefined;
}
export function validDelegation(sessionId:string,db=getDbConnection()){
 const row=delegatedSession(sessionId,db);if(!row)return true;
 if(!db.prepare("SELECT 1 FROM sessions WHERE id=? AND verified_state='approved'").get(sessionId))return false;
 return Boolean(db.prepare("SELECT 1 FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.id=? AND s.admin_id=? AND a.role='super_admin' AND a.disabled_at IS NULL AND julianday(s.expires_at)>julianday('now')").get(row.panel_session_id,row.admin_id));
}
export function delegatedPathAllowed(pathname:string,method:string){
 if(pathname==='/api/me')return method==='GET';
 return !['/api/auth/','/api/privacy/','/api/account/','/api/mobile/'].some(prefix=>pathname.startsWith(prefix));
}
