import {adminSupportThread} from './admin-support';
import {randomUUID} from 'node:crypto';
import {getDbConnection,withDbTransaction} from './db';
import {hasChatModeration} from './support-service';
type DB=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<DB>();
export function ensureGroupInvitations(db=getDbConnection()){
 if(ready.has(db))return;
 db.exec("CREATE TABLE IF NOT EXISTS group_join_offers(id TEXT PRIMARY KEY,chat_id TEXT NOT NULL,actor_id TEXT NOT NULL,target_id TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,UNIQUE(chat_id,target_id)); CREATE INDEX IF NOT EXISTS group_offer_target ON group_join_offers(target_id,state)");ready.add(db);
}
function blocked(db:DB,a:string,b:string){return !!db.prepare('SELECT 1 FROM block_relations WHERE (user_id=? AND blocked_user_id=?) OR (user_id=? AND blocked_user_id=?)').get(a,b,b,a);}
function group(db:DB,id:string,actor:string){if(adminSupportThread(id))throw Error('Support conversation cannot be managed as a group.');const chat=db.prepare("SELECT * FROM chats WHERE id=? AND kind='group'").get(id) as {id:string;title:string;owner_id:string}|undefined;if(!chat)throw Error('Group is no longer available.');if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(id,actor)||chat.owner_id!==actor&&!hasChatModeration(actor))throw Error('Only the group owner can invite members.');return chat;}
export async function sendGroupInvitations(actor:string,chatId:string,targets:string[]){return withDbTransaction(db=>{
 ensureGroupInvitations(db);group(db,chatId,actor);let count=0;
 for(const target of new Set(targets)){
  if(actor===target||!db.prepare('SELECT 1 FROM users WHERE id=?').get(target)||blocked(db,actor,target))continue;
  if(db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,target))continue;
  const old=db.prepare('SELECT * FROM group_join_offers WHERE chat_id=? AND target_id=?').get(chatId,target) as {id:string;state:string;expires_at:number;created_at:number}|undefined;
  if(old?.state==='pending'&&old.expires_at>Date.now()){count++;continue;}
  if(old&&old.created_at>Date.now()-30*60000)continue;
  const id=randomUUID(),now=Date.now();db.prepare("INSERT INTO group_join_offers VALUES(?,?,?,?,'pending',?,?) ON CONFLICT(chat_id,target_id) DO UPDATE SET id=excluded.id,actor_id=excluded.actor_id,state='pending',created_at=excluded.created_at,expires_at=excluded.expires_at").run(id,chatId,actor,target,now,now+7*86400000);
  db.prepare("INSERT INTO notification_events(id,user_id,kind,entity_id,actor_id,chat_id,created_at) VALUES(?,?,'group-invite',?,?,?,?)").run('group-invite:'+id,target,id,actor,chatId,new Date(now).toISOString());count++;
 }
 return count;
});}
export function pendingGroupInvitations(target:string,db=getDbConnection()){
 ensureGroupInvitations(db);
 return (db.prepare("SELECT o.id,o.chat_id,o.actor_id,c.title FROM group_join_offers o JOIN chats c ON c.id=o.chat_id AND c.kind='group' JOIN users u ON u.id=o.actor_id JOIN chat_members m ON m.chat_id=c.id AND m.user_id=o.actor_id WHERE o.target_id=? AND o.state='pending' AND o.expires_at>? AND NOT EXISTS(SELECT 1 FROM chat_members joined WHERE joined.chat_id=c.id AND joined.user_id=?)").all(target,Date.now(),target) as {id:string;chat_id:string;actor_id:string;title:string}[]).filter(o=>!blocked(db,target,o.actor_id));
}
export async function respondGroupInvitation(target:string,id:string,accept:boolean){return withDbTransaction(db=>{
 ensureGroupInvitations(db);const offer=db.prepare("SELECT * FROM group_join_offers WHERE id=? AND target_id=? AND state='pending' AND expires_at>?").get(id,target,Date.now()) as {chat_id:string;actor_id:string}|undefined;if(!offer)throw Error('Invitation expired or already answered.');
 if(accept){group(db,offer.chat_id,offer.actor_id);if(blocked(db,target,offer.actor_id))throw Error('This invitation is no longer available.');db.prepare('INSERT OR IGNORE INTO chat_members(chat_id,user_id,joined_at) VALUES(?,?,?)').run(offer.chat_id,target,Date.now());}
 db.prepare('UPDATE group_join_offers SET state=? WHERE id=?').run(accept?'accepted':'declined',id);db.prepare('UPDATE notification_events SET is_read=1 WHERE user_id=? AND entity_id=?').run(target,id);
 return {ok:true,chatId:offer.chat_id};
});}
