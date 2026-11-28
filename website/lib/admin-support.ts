import {randomUUID} from 'node:crypto';
import {getDbConnection,withDbTransaction} from './db';
import {ensureSupportSchema,hasChatModeration} from './support-service';
type DB=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<DB>();
export function supportDb(){const db=getDbConnection();if(ready.has(db))return db;ensureSupportSchema(db);db.exec(`CREATE TABLE IF NOT EXISTS admin_support_threads(chat_id TEXT PRIMARY KEY,customer_id TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL);` );
 // Legacy snapshot writes replace chat rows; additive support identity must survive them.
 if((db.prepare('PRAGMA foreign_key_list(admin_support_threads)').all() as unknown[]).length)db.transaction(()=>{db.exec('ALTER TABLE admin_support_threads RENAME TO admin_support_threads_previous; CREATE TABLE admin_support_threads(chat_id TEXT PRIMARY KEY,customer_id TEXT NOT NULL UNIQUE,created_at TEXT NOT NULL); INSERT INTO admin_support_threads SELECT * FROM admin_support_threads_previous; DROP TABLE admin_support_threads_previous;');})();
 db.exec('CREATE TABLE IF NOT EXISTS admin_support_staff_messages(message_id TEXT PRIMARY KEY,customer_id TEXT NOT NULL);');
 ready.add(db);return db;}
export function adminSupportThread(chatId:string){return supportDb().prepare("SELECT t.chat_id,t.customer_id FROM admin_support_threads t JOIN chats c ON c.id=t.chat_id AND c.kind='group' AND c.owner_id=t.customer_id WHERE t.chat_id=?").get(chatId) as {chat_id:string;customer_id:string}|undefined;}
export function assertAdminSupportAccess(userId:string,chatId:string){const thread=adminSupportThread(chatId);if(thread&&thread.customer_id!==userId&&!hasChatModeration(userId))throw Error('Access denied.');return thread;}
/** The customer owns one support conversation; staff membership follows current grants. */
export function syncAdminSupport(userId:string){
 const db=supportDb();return db.transaction(()=>{
  db.prepare("DELETE FROM admin_support_threads WHERE NOT EXISTS(SELECT 1 FROM users WHERE id=customer_id) OR NOT EXISTS(SELECT 1 FROM chats WHERE id=chat_id AND kind='group' AND owner_id=customer_id)").run();
  let own=db.prepare('SELECT chat_id FROM admin_support_threads WHERE customer_id=?').get(userId) as {chat_id:string}|undefined;
  if(!own){const id=randomUUID(),now=new Date().toISOString();db.prepare("INSERT INTO chats(id,kind,title,avatar_url,owner_id,created_at) VALUES(?,'group','Admin','/icons/cuptalk-support.svg',?,?)").run(id,userId,now);db.prepare('INSERT INTO admin_support_threads VALUES(?,?,?)').run(id,userId,now);db.prepare('INSERT INTO chat_members(chat_id,user_id) VALUES(?,?)').run(id,userId);own={chat_id:id};}
  const staff=db.prepare('SELECT m.user_id FROM chat_moderators m JOIN users u ON u.id=m.user_id WHERE u.banned_at IS NULL AND u.account_deletion_requested_at IS NULL').all() as {user_id:string}[];
  const threads=hasChatModeration(userId,db)?db.prepare('SELECT chat_id,customer_id FROM admin_support_threads').all() as {chat_id:string;customer_id:string}[]:[{chat_id:own.chat_id,customer_id:userId}];
  for(const thread of threads){
   const allowed=new Set([thread.customer_id,...staff.map(s=>s.user_id)]);
   for(const member of db.prepare('SELECT user_id FROM chat_members WHERE chat_id=?').all(thread.chat_id) as {user_id:string}[])if(!allowed.has(member.user_id))db.prepare('DELETE FROM chat_members WHERE chat_id=? AND user_id=?').run(thread.chat_id,member.user_id);
   for(const id of allowed){const result=db.prepare('INSERT OR IGNORE INTO chat_members(chat_id,user_id) VALUES(?,?)').run(thread.chat_id,id);if(result.changes)db.prepare("INSERT OR IGNORE INTO notification_events(id,user_id,kind,entity_id,actor_id,chat_id,message_id,created_at) SELECT 'message:'||id||':'||?,?,'message',id,sender_id,chat_id,id,created_at FROM messages WHERE chat_id=? AND sender_id<>? ORDER BY created_at DESC LIMIT 100").run(id,id,thread.chat_id,id);}
  }
  return own.chat_id;
 })();
}
/** Serialize support creation with legacy account snapshot writes. */
export async function ensureAdminSupport(userId:string){
 return withDbTransaction(()=>syncAdminSupport(userId));
}
export function adminSupportRequestAllowed(userId:string,pathname:string){
 const parts=pathname.split('/').filter(Boolean).map(v=>{try{return decodeURIComponent(v);}catch{return v;}});
 if(parts[0]!=='api'||parts[1]!=='chats'||!parts[2])return true;
 const id=['group','channel'].includes(parts[2])?parts[3]:parts[2];if(!id)return true;
 const thread=adminSupportThread(id);if(!thread)return true;
 if(thread.customer_id!==userId&&!hasChatModeration(userId))return false;
 // Support is a conversation, not a user-manageable group or call room.
 if(['group','channel'].includes(parts[2])||!['messages','shared-media','seen','mute'].includes(parts[3]))return false;
 return true;
}
export function maskSupportStaff(chatId:string,viewerId:string,users:Map<string,{displayName:string;username:string;avatarUrl?:string}>){const thread=adminSupportThread(chatId);if(thread&&thread.customer_id===viewerId)for(const [id] of users)if(id!==viewerId)users.set(id,{displayName:'Admin',username:'Admin',avatarUrl:'/icons/cuptalk-support.svg'});}

export function isSupportStaffMessage(messageId:string){const db=supportDb();if(db.prepare('SELECT 1 FROM admin_support_staff_messages WHERE message_id=?').get(messageId))return true;const row=db.prepare('SELECT t.customer_id FROM messages m JOIN admin_support_threads t ON t.chat_id=m.chat_id WHERE m.id=? AND m.sender_id<>t.customer_id').get(messageId) as {customer_id:string}|undefined;if(row){db.prepare('INSERT OR IGNORE INTO admin_support_staff_messages VALUES(?,?)').run(messageId,row.customer_id);return true;}return false;}
