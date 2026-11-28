import {assertPermanentEmail,isDisposableEmail} from './identity-policy';
import {createHash,randomBytes} from 'node:crypto';
import {getDbConnection} from './db';
export type EmailLoginPolicy='always'|'new_device'|'never';
type Db=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<Db>();
export const digest=(s:string)=>createHash('sha256').update(s).digest('hex');
export function identityDb(){
 const db=getDbConnection();if(ready.has(db))return db;
 // These extension tables deliberately have no cascade FK: compatibility snapshot
 // writes delete and recreate users. Ownership queries always join live users.
 db.exec(`CREATE TABLE IF NOT EXISTS account_emails(user_id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,verified_at TEXT,login_policy TEXT NOT NULL DEFAULT 'new_device');
 CREATE TABLE IF NOT EXISTS account_email_policies(user_id TEXT PRIMARY KEY,login_policy TEXT NOT NULL DEFAULT 'new_device');
 INSERT OR IGNORE INTO account_email_policies SELECT user_id,login_policy FROM account_emails;
 CREATE TABLE IF NOT EXISTS session_login_methods(session_id TEXT PRIMARY KEY,method TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS account_google(subject TEXT PRIMARY KEY,user_id TEXT NOT NULL UNIQUE);
 CREATE TABLE IF NOT EXISTS auth_site_policy(id INTEGER PRIMARY KEY CHECK(id=1),national INTEGER NOT NULL DEFAULT 0,epoch INTEGER NOT NULL DEFAULT 0);
 INSERT OR IGNORE INTO auth_site_policy(id) VALUES(1);
 CREATE TABLE IF NOT EXISTS email_devices(user_id TEXT NOT NULL,device_hash TEXT NOT NULL,created_at INTEGER NOT NULL,PRIMARY KEY(user_id,device_hash));
 CREATE TABLE IF NOT EXISTS identity_challenges(token_hash TEXT PRIMARY KEY,purpose TEXT NOT NULL,user_id TEXT,email TEXT NOT NULL,code_hash TEXT,payload TEXT NOT NULL,expires INTEGER NOT NULL,resend_at INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,epoch INTEGER NOT NULL,consumed INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS identity_rate_events(bucket TEXT NOT NULL,created_at INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS identity_rate_bucket ON identity_rate_events(bucket,created_at);
 CREATE TABLE IF NOT EXISTS google_flows(state_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,verifier TEXT NOT NULL,nonce TEXT NOT NULL,expires INTEGER NOT NULL,epoch INTEGER NOT NULL,link_user TEXT);
 CREATE TABLE IF NOT EXISTS google_setups(token_hash TEXT PRIMARY KEY,subject TEXT NOT NULL,email TEXT NOT NULL,name TEXT NOT NULL,expires INTEGER NOT NULL,epoch INTEGER NOT NULL);`);
 db.exec('DELETE FROM account_emails WHERE user_id NOT IN (SELECT id FROM users); DELETE FROM account_email_policies WHERE user_id NOT IN (SELECT id FROM users); DELETE FROM account_google WHERE user_id NOT IN (SELECT id FROM users); DELETE FROM email_devices WHERE user_id NOT IN (SELECT id FROM users);');
 ready.add(db);return db;
}
export function authPolicy(){return identityDb().prepare('SELECT national,epoch FROM auth_site_policy WHERE id=1').get() as {national:number;epoch:number};}
export function normalizeEmail(value:unknown){const email=String(value||'').trim().toLowerCase();if(email.length>254||email.split('@')[0].length>64||email.includes('..')||email.startsWith('.')||email.split('@')[0].endsWith('.')||!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(email))throw Error('Enter a valid email address.');return email;}
export function emailAccount(userId:string){return identityDb().prepare('SELECT e.*,COALESCE(p.login_policy,e.login_policy) login_policy FROM account_emails e JOIN users u ON u.id=e.user_id LEFT JOIN account_email_policies p ON p.user_id=e.user_id WHERE e.user_id=?').get(userId) as {user_id:string;email:string;verified_at:string|null;login_policy:EmailLoginPolicy}|undefined;}
export function emailLoginPolicy(userId:string):EmailLoginPolicy {const row=identityDb().prepare('SELECT login_policy FROM account_email_policies WHERE user_id=?').get(userId) as {login_policy:EmailLoginPolicy}|undefined;return row?.login_policy||emailAccount(userId)?.login_policy||(authPolicy().national?'never':'new_device');}
export function setEmailLoginPolicy(userId:string,policy:EmailLoginPolicy){const db=identityDb();db.transaction(()=>{db.prepare('INSERT INTO account_email_policies VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET login_policy=excluded.login_policy').run(userId,policy);db.prepare('UPDATE account_emails SET login_policy=? WHERE user_id=?').run(policy,userId);})();}
export function requiresEmail(userId:string){return !authPolicy().national&&!emailAccount(userId)?.verified_at;}
export function privateIdentity(userId:string){const row=emailAccount(userId),policy=authPolicy();return {email:row?.email||'',emailVerified:Boolean(row?.verified_at),emailLoginPolicy:emailLoginPolicy(userId),nationalMode:Boolean(policy.national),requiresEmail:requiresEmail(userId),emailReplacementSuggested:Boolean(row&&isDisposableEmail(row.email)),googleLinked:Boolean(identityDb().prepare('SELECT 1 FROM account_google WHERE user_id=?').get(userId))};}
export function emailOwner(email:string){return identityDb().prepare('SELECT e.user_id FROM account_emails e JOIN users u ON u.id=e.user_id WHERE e.email=?').get(email) as {user_id:string}|undefined;}
export function saveEmail(userId:string,email:string,verified:boolean){if(emailAccount(userId)?.email!==email)assertPermanentEmail(email);const db=identityDb(),owner=emailOwner(email);if(owner&&owner.user_id!==userId)throw Error('This email is already associated with an account. Sign in to that account.');db.prepare("INSERT INTO account_emails(user_id,email,verified_at,login_policy) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET email=excluded.email,verified_at=excluded.verified_at").run(userId,email,verified?new Date().toISOString():null,authPolicy().national?'never':'new_device');db.prepare('INSERT OR IGNORE INTO account_email_policies VALUES(?,?)').run(userId,authPolicy().national?'never':'new_device');}
export function setNationalMode(enabled:boolean,db=identityDb()){identityDb();db.transaction(()=>{db.prepare('UPDATE auth_site_policy SET national=?,epoch=epoch+1 WHERE id=1').run(enabled?1:0);db.prepare('DELETE FROM identity_challenges').run();db.prepare('DELETE FROM google_flows').run();db.prepare('DELETE FROM google_setups').run();if(enabled){db.exec("UPDATE account_emails SET login_policy='never'; INSERT OR REPLACE INTO account_email_policies SELECT id,'never' FROM users;");}})();}
export function allowAccountPath(userId:string,pathname:string,method:string){if(!requiresEmail(userId))return true;return pathname==='/api/me'&&method==='GET'||(pathname.startsWith('/api/auth/')||pathname.startsWith('/api/mobile/auth/'))||pathname==='/api/support';}
export function rateLimit(bucket:string,max=5,window=15*60*1000){const db=identityDb(),now=Date.now();db.prepare('DELETE FROM identity_rate_events WHERE created_at<?').run(now-86400000);const n=db.prepare('SELECT COUNT(*) n FROM identity_rate_events WHERE bucket=? AND created_at>?').get(bucket,now-window) as {n:number};if(n.n>=max)throw Error('Too many attempts. Please try again later.');db.prepare('INSERT INTO identity_rate_events VALUES(?,?)').run(bucket,now);}
export function newOpaqueToken(){return randomBytes(32).toString('base64url');}
export function rememberEmailDevice(userId:string,token:string){identityDb().prepare('INSERT OR REPLACE INTO email_devices VALUES(?,?,?)').run(userId,digest(token),Date.now());}
export function knownEmailDevice(userId:string,token:string){return Boolean(identityDb().prepare('SELECT 1 FROM email_devices WHERE user_id=? AND device_hash=?').get(userId,digest(token)));}
