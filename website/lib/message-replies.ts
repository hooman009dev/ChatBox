import {getDbConnection,decryptStoredText} from './db';
const ready=new WeakSet<object>();
export function replyDb(){const db=getDbConnection();if(!ready.has(db)){db.exec('CREATE TABLE IF NOT EXISTS message_reply_metadata(message_id TEXT PRIMARY KEY,target_id TEXT)');ready.add(db);}return db;}
export function validateReply(userId:string,chatId:string,targetId?:string){if(!targetId)return;const db=replyDb();if(targetId.length>150||!db.prepare('SELECT 1 FROM messages m JOIN chat_members c ON c.chat_id=m.chat_id AND c.user_id=? WHERE m.id=? AND m.chat_id=? AND NOT EXISTS(SELECT 1 FROM message_deletions d WHERE d.message_id=m.id AND d.user_id=?)').get(userId,targetId,chatId,userId))throw Error('The reply target is no longer available in this chat.');}
export function recordReply(messageId:string,targetId?:string){replyDb().prepare('INSERT INTO message_reply_metadata VALUES(?,?)').run(messageId,targetId||null);}
export function replyMetadata(messageId:string,userId:string,chatId:string,names:Map<string,{displayName:string}>){
 const db=replyDb(),meta=db.prepare('SELECT target_id FROM message_reply_metadata WHERE message_id=?').get(messageId) as {target_id:string|null}|undefined;
 if(!meta)return {legacyReply:true};if(!meta.target_id)return {legacyReply:false};
 const target=db.prepare('SELECT sender_id,text_ciphertext,text_iv,text_tag,kind FROM messages m WHERE id=? AND chat_id=? AND NOT EXISTS(SELECT 1 FROM message_deletions d WHERE d.message_id=m.id AND d.user_id=?)').get(meta.target_id,chatId,userId) as {sender_id:string;text_ciphertext:Buffer|null;text_iv:Buffer|null;text_tag:Buffer|null;kind:string}|undefined;
 return {legacyReply:false,replyTo:{messageId:meta.target_id,author:target?names.get(target.sender_id)?.displayName||'Message':'',preview:target?(decryptStoredText(target.text_ciphertext,target.text_iv,target.text_tag)||target.kind).slice(0,160):'',deleted:!target}};
}
export function legacyReplyParts(text?:string){const m=text?.match(/^(\?\s*[^:\n]+:\s*[^\n]*\n)([\s\S]*)$/);return m?{header:m[1],body:m[2]}:null;}
export function editedReplyBody(messageId:string,text:string|undefined,newBody:string){return replyDb().prepare('SELECT 1 FROM message_reply_metadata WHERE message_id=?').get(messageId)?newBody:(legacyReplyParts(text)?.header||'')+newBody;}
