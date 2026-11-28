import {conversationDb} from './conversation-privacy';
import {ensureUserFeatures} from './user-features';
import {createHash} from 'node:crypto';
import {getDbConnection} from './db';
import {ensureSupportSchema} from './support-service';
const revisions=new WeakMap<ReturnType<typeof getDbConnection>,{stamp:string;values:Map<string,string>}>();
/** Only a digest is streamed. All content remains behind the normal authenticated APIs. */
export function liveRevision(userId:string,chatId?:string){
  const db=conversationDb();ensureSupportSchema(db);ensureUserFeatures(db);
  const stamp=String((db.prepare('SELECT total_changes() n').get() as {n:number}).n)+':'+String(db.pragma('data_version',{simple:true}));
  let cache=revisions.get(db);if(!cache||cache.stamp!==stamp){cache={stamp,values:new Map()};revisions.set(db,cache);}
  const key=userId+':'+(chatId||'');const existing=cache.values.get(key);if(existing)return existing;
  const all=(sql:string,...args:string[])=>db.prepare(sql).all(...args);
  const data:unknown[]=[
    all('SELECT DISTINCT u.id,u.avatar_url,u.profile_visibility,f.premium,f.profile_locked FROM users u LEFT JOIN user_features f ON f.user_id=u.id WHERE u.id=? OR u.id IN (SELECT m.user_id FROM chat_members m JOIN chat_members mine ON mine.chat_id=m.chat_id WHERE mine.user_id=?) ORDER BY u.id',userId,userId),
    all('SELECT user_id,created_at FROM chat_moderators WHERE user_id=?',userId),
    all('SELECT id,status,updated_at FROM friend_requests WHERE from_user_id=? OR to_user_id=? ORDER BY id',userId,userId),
    all('SELECT id,status,resolved_at,code_issued_at,trusted_session_id FROM login_alerts WHERE user_id=? ORDER BY id',userId),
    all('SELECT id,verified_state,expires_at FROM sessions WHERE user_id=? ORDER BY id',userId),
    all('SELECT id,is_read,target_session_id FROM notification_events WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 100',userId),
    all('SELECT id,is_read,type,created_at,message FROM notifications WHERE user_id=? ORDER BY created_at DESC,id DESC LIMIT 50',userId),
    all('SELECT notification_id,created_at FROM notification_dismissals WHERE user_id=? ORDER BY created_at DESC LIMIT 50',userId),
    all('SELECT COUNT(*) count FROM private_message_reads WHERE user_id=?',userId),
    all('SELECT chat_id FROM account_chat_archives WHERE user_id=? ORDER BY chat_id',userId),
    all('SELECT c.chat_id,COUNT(m.id) n,MAX(m.created_at) latest,MAX(m.edited_at) edit FROM chat_members c LEFT JOIN messages m ON m.chat_id=c.chat_id WHERE c.user_id=? GROUP BY c.chat_id',userId),
  ];
  if(chatId&&db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,userId)){
    data.push(all('SELECT r.* FROM message_reactions r JOIN messages m ON m.id=r.message_id WHERE m.chat_id=? ORDER BY r.rowid DESC LIMIT 300',chatId));
    data.push(all('SELECT * FROM message_seen WHERE message_id IN (SELECT id FROM messages WHERE chat_id=? ORDER BY created_at DESC LIMIT 100)',chatId));
  }
  const revision=createHash('sha256').update(JSON.stringify(data)).digest('hex');
  if(cache.values.size>=512)cache.values.clear();cache.values.set(key,revision);return revision;
}
