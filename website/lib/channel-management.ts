import {getDbConnection,withDbTransaction} from './db';
import {hasChatModeration,logChatOverride,ensureSupportSchema} from './support-service';
import {recordModerationDeletion} from './moderation-service';
import {randomUUID} from 'node:crypto';
import {promises as fs} from 'node:fs';
import path from 'node:path';
type DB=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<DB>();
export function channelDescription(db:DB,id:string){if(!ready.has(db)){db.exec('CREATE TABLE IF NOT EXISTS channel_profiles(chat_id TEXT PRIMARY KEY,description TEXT NOT NULL DEFAULT \'\')');ready.add(db);}return (db.prepare('SELECT description FROM channel_profiles WHERE chat_id=?').get(id) as {description:string}|undefined)?.description||'';}
function channel(db:DB,userId:string,id:string,manage=false){ensureSupportSchema(db);const row=db.prepare("SELECT * FROM chats WHERE id=? AND kind='channel'").get(id) as {id:string;owner_id:string;avatar_url:string|null}|undefined;if(!row)throw Error('Channel not found.');if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(id,userId))throw Error('Access denied.');if(manage&&row.owner_id!==userId&&!hasChatModeration(userId,db))throw Error('Only channel owner can edit settings.');return row;}
export function saveChannelDescription(userId:string,id:string,description:string){const db=getDbConnection();channel(db,userId,id,true);if(description.length>500)throw Error('Description must be at most 500 characters.');channelDescription(db,id);db.prepare('INSERT OR REPLACE INTO channel_profiles VALUES(?,?)').run(id,description.trim());}
export async function setChannelAvatar(userId:string,id:string,file:File|null){
 const db=getDbConnection();channel(db,userId,id,true);let url='';
 if(file){
  if(file.size>8*1024*1024||file.size===0)throw Error('Choose an image of up to 8 MB.');
  const bytes=Buffer.from(await file.arrayBuffer());
  const png=bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])),jpg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP';
  const ext=png?'png':jpg?'jpg':webp?'webp':'';if(!ext)throw Error('Use a PNG, JPEG or WebP image.');
  const folder=path.join(process.cwd(),'public/uploads/channel-avatars');await fs.mkdir(folder,{recursive:true});
  const name=randomUUID()+'.'+ext;await fs.writeFile(path.join(folder,name),bytes,{flag:'wx',mode:0o644});url='/api/chats/channel/'+encodeURIComponent(id)+'/avatar?v='+name;
 }
 // Re-check authority after the upload read; a revoked permission cannot commit.
 try{await withDbTransaction(tx=>{channel(tx,userId,id,true);tx.prepare('UPDATE chats SET avatar_url=? WHERE id=?').run(url,id);});}catch(error){if(url)await fs.unlink(path.join(process.cwd(),'public/uploads/channel-avatars',new URL(url,'http://local').searchParams.get('v')!)).catch(()=>{});throw error;}
 return url;
}
export async function channelAction(userId:string,id:string,action:'leave'|'delete'|'transfer',targetUserId?:string){
 await withDbTransaction(db=>{
  const row=channel(db,userId,id,action!=='leave');
  const members=db.prepare('SELECT cm.user_id FROM chat_members cm JOIN users u ON u.id=cm.user_id WHERE cm.chat_id=? AND u.banned_at IS NULL AND u.account_deletion_requested_at IS NULL ORDER BY cm.joined_at ASC, cm.rowid ASC').all(id) as {user_id:string}[];
  if(action==='transfer'){
   if(row.owner_id!==userId)throw Error('Only the current owner can transfer ownership.');
   if(!targetUserId||targetUserId===userId||!members.some(m=>m.user_id===targetUserId)||!db.prepare('SELECT 1 FROM users WHERE id=? AND banned_at IS NULL AND account_deletion_requested_at IS NULL').get(targetUserId))throw Error('Choose an active member as the new owner.');
   db.prepare('UPDATE chats SET owner_id=? WHERE id=?').run(targetUserId,id);db.prepare('DELETE FROM channel_admins WHERE chat_id=? AND user_id=?').run(id,targetUserId);logChatOverride(userId,'transfer_channel',id,db);return;
  }
  if(action==='leave'&&row.owner_id===userId){const successor=members.find(m=>m.user_id!==userId);if(successor){db.prepare('UPDATE chats SET owner_id=? WHERE id=?').run(successor.user_id,id);db.prepare('DELETE FROM channel_admins WHERE chat_id=? AND user_id=?').run(id,successor.user_id);row.owner_id=successor.user_id;logChatOverride(userId,'transfer_channel_on_leave',id,db);}}
  if(action==='delete'||row.owner_id===userId){
   for(const m of db.prepare('SELECT id FROM messages WHERE chat_id=?').all(id) as {id:string}[])recordModerationDeletion(db,id,m.id,userId,'everyone');
   for(const table of ['user_activities','notification_events','chat_notification_preferences'])db.prepare(`DELETE FROM ${table} WHERE chat_id=?`).run(id);
   db.prepare('DELETE FROM message_references WHERE message_id IN (SELECT id FROM messages WHERE chat_id=?)').run(id);
   channelDescription(db,id);db.prepare('DELETE FROM channel_profiles WHERE chat_id=?').run(id);db.prepare('DELETE FROM chats WHERE id=?').run(id);logChatOverride(userId,'delete_channel',id,db);
  }else{
   db.prepare('DELETE FROM chat_members WHERE chat_id=? AND user_id=?').run(id,userId);db.prepare('DELETE FROM channel_admins WHERE chat_id=? AND user_id=?').run(id,userId);
   db.prepare('DELETE FROM notification_events WHERE chat_id=? AND user_id=?').run(id,userId);
   db.prepare('DELETE FROM chat_notification_preferences WHERE chat_id=? AND user_id=?').run(id,userId);
  }
 });return {ok:true};
}

export async function readChannelAvatar(userId:string,id:string){
 const db=getDbConnection();const row=db.prepare("SELECT avatar_url,channel_private FROM chats WHERE id=? AND kind='channel'").get(id) as {avatar_url:string;channel_private:number}|undefined;
 if(!row||row.channel_private&&!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(id,userId))throw Error('Image not found.');
 const url=row.avatar_url||'',name=url.startsWith('/uploads/channel-avatars/')?url.split('/').pop():new URL(url,'http://local').searchParams.get('v');
 if(!name||! /^[a-f0-9-]+\.(png|jpg|webp)$/.test(name))throw Error('Image not found.');
 return {bytes:await fs.readFile(path.join(process.cwd(),'public/uploads/channel-avatars',name)),mime:name.endsWith('.png')?'image/png':name.endsWith('.jpg')?'image/jpeg':'image/webp'};
}

export function channelAvatarUrl(id:string,url?:string){return url?.startsWith('/uploads/channel-avatars/')?'/api/chats/channel/'+encodeURIComponent(id)+'/avatar?v='+encodeURIComponent(url.split('/').pop()!):url||'';}
