import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {getDbConnection,encryptStoredText,decryptStoredText} from './db';
type DB=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<DB>();
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
function seal(text:string){const field=encryptStoredText(text)!;return JSON.stringify({c:field.ciphertext.toString('base64'),i:field.iv.toString('base64'),t:field.tag.toString('base64')});}
function unseal(text:string){const field=JSON.parse(text);return decryptStoredText(Buffer.from(field.c,'base64'),Buffer.from(field.i,'base64'),Buffer.from(field.t,'base64'))||'';}
export function ensureSupportSchema(db:DB){
 if(ready.has(db))return;
 const userColumns=db.prepare('PRAGMA table_info(users)').all() as {name:string}[];
 for(const name of ['banned_at','ban_reason','banned_by_admin_id'])if(!userColumns.some(c=>c.name===name))db.exec(`ALTER TABLE users ADD COLUMN ${name} TEXT`);
 db.exec(`CREATE TABLE IF NOT EXISTS chat_moderators(user_id TEXT PRIMARY KEY,granted_by TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ban_presentation(user_id TEXT PRIMARY KEY,show_reason INTEGER NOT NULL DEFAULT 0);
 CREATE TABLE IF NOT EXISTS user_warnings(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,admin_id TEXT NOT NULL,message TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS appeal_access(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ban_appeals(id TEXT PRIMARY KEY,user_id TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS ban_appeal_messages(id TEXT PRIMARY KEY,appeal_id TEXT NOT NULL,sender_id TEXT NOT NULL,from_staff INTEGER NOT NULL,body TEXT NOT NULL,created_at TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS ban_appeal_messages_thread ON ban_appeal_messages(appeal_id,created_at,id);
 CREATE TABLE IF NOT EXISTS chat_moderation_actions(id TEXT PRIMARY KEY,user_id TEXT NOT NULL,action TEXT NOT NULL,target_id TEXT NOT NULL,created_at TEXT NOT NULL);`);
 const columns=db.prepare('PRAGMA table_info(ban_appeals)').all() as {name:string}[];
 if(!columns.some(c=>c.name==='cleared_through'))db.exec('ALTER TABLE ban_appeals ADD COLUMN cleared_through INTEGER NOT NULL DEFAULT 0');
 db.exec('CREATE TABLE IF NOT EXISTS appeal_visibility(user_id TEXT NOT NULL,appeal_id TEXT NOT NULL,hidden_through INTEGER NOT NULL,PRIMARY KEY(user_id,appeal_id));');
 ready.add(db);
}
export function hasChatModeration(userId:string,db=getDbConnection()){
 ensureSupportSchema(db);
 return Boolean(db.prepare('SELECT 1 FROM chat_moderators m JOIN users u ON u.id=m.user_id WHERE m.user_id=? AND u.banned_at IS NULL AND u.account_deletion_requested_at IS NULL').get(userId));
}
export function logChatOverride(userId:string,action:string,targetId:string,db=getDbConnection()){
 ensureSupportSchema(db);db.prepare('INSERT INTO chat_moderation_actions VALUES(?,?,?,?,?)').run(randomUUID(),userId,action,targetId,new Date().toISOString());
}
export class AccountSuspendedError extends Error {
 constructor(readonly userId:string,reason:string){super(reason);}
}
export function suspendedAccount(userId:string,db=getDbConnection()){
 ensureSupportSchema(db);
 const row=db.prepare('SELECT u.ban_reason,p.show_reason FROM users u LEFT JOIN ban_presentation p ON p.user_id=u.id WHERE u.id=? AND u.banned_at IS NOT NULL').get(userId) as {ban_reason:string|null;show_reason:number}|undefined;
 if(row)throw new AccountSuspendedError(userId,row.show_reason&&row.ban_reason?row.ban_reason:'Your account is suspended. You can contact support to appeal.');
}
// A separate, short-lived credential permits only an appeal; never normal chat.
export function createAppealAccess(userId:string){
 const db=getDbConnection();ensureSupportSchema(db);const token=randomBytes(32).toString('hex');
 db.prepare("DELETE FROM appeal_access WHERE expires_at < ? OR user_id=?").run(new Date().toISOString(),userId);
 db.prepare('INSERT INTO appeal_access VALUES(?,?,?)').run(hash(token),userId,new Date(Date.now()+3600000).toISOString());return token;
}
export function appealUser(token:string|undefined){
 if(!token||!/^[a-f0-9]{64}$/.test(token))return null;
 const db=getDbConnection();ensureSupportSchema(db);
 const row=db.prepare('SELECT a.user_id FROM appeal_access a JOIN users u ON u.id=a.user_id WHERE a.token_hash=? AND a.expires_at>? AND u.banned_at IS NOT NULL').get(hash(token),new Date().toISOString()) as {user_id:string}|undefined;
 return row?.user_id||null;
}
export function appealThreads(staffId:string){
 const db=getDbConnection();if(!hasChatModeration(staffId,db))throw Error('Forbidden');
 return db.prepare(`SELECT a.id,a.created_at,a.updated_at,u.username,u.display_name FROM ban_appeals a JOIN users u ON u.id=a.user_id
 LEFT JOIN appeal_visibility v ON v.appeal_id=a.id AND v.user_id=?
 WHERE EXISTS(SELECT 1 FROM ban_appeal_messages m WHERE m.appeal_id=a.id AND m.rowid>MAX(a.cleared_through,COALESCE(v.hidden_through,0))) ORDER BY a.updated_at DESC LIMIT 100`).all(staffId);
}
export function readAppeal(userId:string,staff:boolean,threadId?:string){
 const db=getDbConnection();ensureSupportSchema(db);
 if(staff&&!hasChatModeration(userId,db))throw Error('Forbidden');
 const thread=staff?db.prepare('SELECT * FROM ban_appeals WHERE id=?').get(threadId||''):db.prepare('SELECT * FROM ban_appeals WHERE user_id=?').get(userId);
 if(!thread)return {thread:null,messages:[]};
 const id=(thread as {id:string}).id;
 const cutoff=db.prepare('SELECT MAX(a.cleared_through,COALESCE(v.hidden_through,0)) n FROM ban_appeals a LEFT JOIN appeal_visibility v ON v.appeal_id=a.id AND v.user_id=? WHERE a.id=?').get(userId,id) as {n:number};
 const rows=db.prepare('SELECT id,sender_id,from_staff,body,created_at FROM ban_appeal_messages WHERE appeal_id=? AND rowid>? ORDER BY rowid DESC LIMIT 100').all(id,cutoff.n) as Array<{id:string;sender_id:string;from_staff:number;body:string;created_at:string}>;
 return {thread,messages:rows.reverse().map(row=>({...row,body:unseal(row.body)}))};
}
export function sendAppeal(userId:string,staff:boolean,text:string,threadId?:string){
 const db=getDbConnection();ensureSupportSchema(db);
 if(staff&&!hasChatModeration(userId,db))throw Error('Forbidden');
 const body=text.trim();if(!body||body.length>4000)throw Error('Write a message of up to 4000 characters.');
 return db.transaction(()=>{
  if(!staff&&!db.prepare('SELECT 1 FROM users WHERE id=? AND banned_at IS NOT NULL').get(userId))throw Error('This account is not suspended.');
  let thread=(staff?db.prepare('SELECT id FROM ban_appeals WHERE id=?').get(threadId||''):db.prepare('SELECT id FROM ban_appeals WHERE user_id=?').get(userId)) as {id:string}|undefined;
  if(staff&&!thread)throw Error('Conversation not found.');
  const now=new Date().toISOString();
  const recent=db.prepare('SELECT COUNT(*) n FROM ban_appeal_messages WHERE sender_id=? AND created_at>?').get(userId,new Date(Date.now()-60000).toISOString()) as {n:number};
  if(recent.n>=10)throw Error('Please wait before sending another message.');
  if(!thread){thread={id:randomUUID()};db.prepare('INSERT INTO ban_appeals(id,user_id,created_at,updated_at) VALUES(?,?,?,?)').run(thread.id,userId,now,now);}
  db.prepare('INSERT INTO ban_appeal_messages VALUES(?,?,?,?,?,?)').run(randomUUID(),thread.id,userId,staff?1:0,seal(body),now);
  db.prepare('UPDATE ban_appeals SET updated_at=? WHERE id=?').run(now,thread.id);
  return {ok:true,threadId:thread.id};
 })();
}
export function deleteAppeal(staffId:string,id:string,scope:'self'|'both'){
 const db=getDbConnection();if(!hasChatModeration(staffId,db))throw Error('Forbidden');
 if(!['self','both'].includes(scope))throw Error('Invalid deletion scope.');
 if(!db.prepare('SELECT 1 FROM ban_appeals WHERE id=?').get(id))throw Error('Conversation not found.');
 db.transaction(()=>{
  const cutoff=(db.prepare('SELECT COALESCE(MAX(rowid),0) n FROM ban_appeal_messages WHERE appeal_id=?').get(id) as {n:number}).n;
  if(scope==='both')db.prepare('UPDATE ban_appeals SET cleared_through=? WHERE id=?').run(cutoff,id);
  else db.prepare('INSERT INTO appeal_visibility VALUES(?,?,?) ON CONFLICT(user_id,appeal_id) DO UPDATE SET hidden_through=excluded.hidden_through').run(staffId,id,cutoff);
  logChatOverride(staffId,'delete_appeal_'+scope,id,db);
 })();return {ok:true};
}
