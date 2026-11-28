import {adminSupportRequestAllowed} from './admin-support';
import {getDbConnection} from './db';
import {sessionCapabilities} from './session-authority';
const initialized=new WeakSet<object>();
export function conversationDb(){
 const db=getDbConnection();if(initialized.has(db))return db;
 // Separate from public receipts; snapshot compatibility writes must not erase
 // the owner's private reading position or foreground leases.
 db.exec(`CREATE TABLE IF NOT EXISTS private_message_reads(message_id TEXT NOT NULL,user_id TEXT NOT NULL,PRIMARY KEY(message_id,user_id));
 CREATE INDEX IF NOT EXISTS private_reads_owner ON private_message_reads(user_id,message_id);
 CREATE TABLE IF NOT EXISTS conversation_views(session_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,chat_id TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS conversation_views_owner ON conversation_views(user_id,chat_id,expires);
 CREATE TABLE IF NOT EXISTS account_chat_archives(user_id TEXT NOT NULL,chat_id TEXT NOT NULL,archived_at TEXT NOT NULL,PRIMARY KEY(user_id,chat_id));`);
 initialized.add(db);return db;
}
export function manuallyOffline(userId:string){return (conversationDb().prepare('SELECT presence_mode FROM users WHERE id=?').get(userId) as {presence_mode:string}|undefined)?.presence_mode==='offline';}
export function recordConversationRead(userId:string,chatId:string,messageIds?:string[]){
 const db=conversationDb();if(!db.prepare('SELECT 1 FROM chat_members WHERE user_id=? AND chat_id=?').get(userId,chatId))throw Error('Chat not found.');
 const ids=Array.from(new Set((messageIds||[]).filter(Boolean))),filter=ids.length?` AND m.id IN (${ids.map(()=>'?').join(',')})`:'';
 const read=(table:string)=>db.prepare(`INSERT OR IGNORE INTO ${table}(message_id,user_id) SELECT m.id,? FROM messages m WHERE m.chat_id=? AND m.sender_id<>? AND NOT EXISTS(SELECT 1 FROM message_deletions d WHERE d.message_id=m.id AND d.user_id=?)${filter}`).run(userId,chatId,userId,userId,...ids);
 db.transaction(()=>{read('private_message_reads');if(!manuallyOffline(userId))read('message_seen');})();
}
export function privatelyRead(messageId:string,userId:string){return Boolean(conversationDb().prepare('SELECT 1 FROM private_message_reads WHERE message_id=? AND user_id=?').get(messageId,userId));}
export function setConversationView(userId:string,sessionId:string,chatId:string|null,now=Date.now()){
 const db=conversationDb();db.prepare('DELETE FROM conversation_views WHERE expires<=?').run(now);
 const session=db.prepare("SELECT 1 FROM sessions WHERE id=? AND user_id=? AND verified_state='approved' AND expires_at>?").get(sessionId,userId,new Date(now).toISOString());
 if(!session)throw Error('Session unavailable.');
 if(!chatId){db.prepare('DELETE FROM conversation_views WHERE session_id=? AND user_id=?').run(sessionId,userId);return;}
 if(!db.prepare('SELECT 1 FROM chat_members WHERE user_id=? AND chat_id=?').get(userId,chatId))throw Error('Chat not found.');
 db.prepare('INSERT INTO conversation_views VALUES(?,?,?,?) ON CONFLICT(session_id) DO UPDATE SET chat_id=excluded.chat_id,expires=excluded.expires').run(sessionId,userId,chatId,now+15000);
}
export function conversationIsVisible(userId:string,chatId:string,now=Date.now()){
 if(manuallyOffline(userId))return false;
 return Boolean(conversationDb().prepare("SELECT 1 FROM conversation_views v JOIN sessions s ON s.id=v.session_id AND s.user_id=v.user_id WHERE v.user_id=? AND v.chat_id=? AND v.expires>? AND s.verified_state='approved' AND s.expires_at>?").get(userId,chatId,now,new Date(now).toISOString()));
}
export function setConversationArchive(userId:string,chatId:string,archived:boolean){
 const db=conversationDb();if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,userId))throw Error('Chat not found.');
 if(archived)db.prepare('INSERT OR IGNORE INTO account_chat_archives VALUES(?,?,?)').run(userId,chatId,new Date().toISOString());else db.prepare('DELETE FROM account_chat_archives WHERE user_id=? AND chat_id=?').run(userId,chatId);
 return {chatId,archived:Boolean(db.prepare('SELECT 1 FROM account_chat_archives WHERE user_id=? AND chat_id=?').get(userId,chatId))};
}
export function archivedConversations(userId:string){return (conversationDb().prepare('SELECT a.chat_id FROM account_chat_archives a JOIN chat_members c ON c.chat_id=a.chat_id AND c.user_id=a.user_id WHERE a.user_id=?').all(userId) as {chat_id:string}[]).map(r=>r.chat_id);}

export function canAccessArchive(userId:string,sessionId:string){
 const access=sessionCapabilities(conversationDb(),userId,sessionId);
 return access.approved&&(access.isPrimary||access.trusted);
}
// Apply to cookie and native bearer authentication alike, including file and
// preview URLs. Knowing an archived conversation's ID does not grant access.
export function archiveRequestAllowed(userId:string,sessionId:string,pathname:string){
 if(!adminSupportRequestAllowed(userId,pathname))return false;
 const segments=pathname.split('/').filter(Boolean).map(value=>{try{return decodeURIComponent(value);}catch{return value;}});
 if(segments[0]!=='api'||segments[1]!=='chats')return true;
 const chatId=segments[2]==='group'||segments[2]==='channel'?segments[3]:segments[2];
 if(!chatId)return true;
 if(segments[3]==='archive')return canAccessArchive(userId,sessionId);
 return !archivedConversations(userId).includes(chatId)||canAccessArchive(userId,sessionId);
}
