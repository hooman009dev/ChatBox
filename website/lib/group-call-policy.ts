import {getDbConnection} from './db';
import {ensureUserFeatures} from './user-features';
import {ensureSupportSchema} from './support-service';
/** Groups currently have one transferable owner; chat moderators also have management rights. */
export function groupCallEnabled(chatId:string,db=getDbConnection()){
 ensureUserFeatures(db);ensureSupportSchema(db);
 return Boolean(db.prepare(`SELECT 1 FROM chats c JOIN chat_members m ON m.chat_id=c.id JOIN users u ON u.id=m.user_id JOIN user_features f ON f.user_id=u.id AND f.premium=1 WHERE c.id=? AND c.kind='group' AND u.banned_at IS NULL AND u.account_deletion_requested_at IS NULL AND (u.id=c.owner_id OR EXISTS(SELECT 1 FROM chat_moderators a WHERE a.user_id=u.id)) LIMIT 1`).get(chatId));
}
export function assertGroupCallEnabled(chatId:string,db=getDbConnection()){if(!groupCallEnabled(chatId,db))throw Error('Group calls require a Premium group owner or manager.');}
