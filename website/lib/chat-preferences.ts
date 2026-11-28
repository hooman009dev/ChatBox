import {getDbConnection,withDbTransaction} from './db';
import {MUTE_MINUTES} from './mute-policy';
export async function setChatMute(userId:string,chatId:string,minutes:number|null) {
  if(minutes!==null&&minutes!==0&&!MUTE_MINUTES.includes(minutes as typeof MUTE_MINUTES[number]))throw new Error('Invalid mute duration.');
  return withDbTransaction(db=>{
    if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,userId))throw new Error('Chat not found.');
    const mutedUntil=minutes===null?'forever':minutes===0?null:new Date(Date.now()+minutes*60000).toISOString();
    db.prepare('INSERT INTO chat_notification_preferences(user_id,chat_id,muted_until) VALUES (?,?,?) ON CONFLICT(user_id,chat_id) DO UPDATE SET muted_until=excluded.muted_until').run(userId,chatId,mutedUntil);
    // Discard pending alerts, without changing the messages' read state.
    db.prepare("UPDATE notification_events SET is_read=1 WHERE user_id=? AND chat_id=? AND kind IN ('message','mention')").run(userId,chatId);
    return {mutedUntil};
  });
}
export function chatMuteMap(userId:string) {
  return Object.fromEntries((getDbConnection().prepare('SELECT chat_id,muted_until FROM chat_notification_preferences WHERE user_id=?').all(userId) as {chat_id:string;muted_until:string|null}[]).map(r=>[r.chat_id,r.muted_until]));
}
