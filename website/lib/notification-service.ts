import {adminSupportThread} from './admin-support';
import {hasChatModeration} from './support-service';
import {conversationDb,conversationIsVisible,archivedConversations,canAccessArchive} from './conversation-privacy';
import {pendingGroupInvitations} from './group-invitations';
import { getDbConnection, decryptStoredText } from "@/lib/db";
import { getLoginAlerts } from "@/lib/security-service";
import {chatMuteMap} from './chat-preferences';
import {isChatMuted} from './mute-policy';
import type { MessageReference, AppNotification } from "@/lib/types";

type DB = ReturnType<typeof getDbConnection>;
type Profile = { id:string; username:string; display_name:string; avatar_url:string|null; discoverable_by_link_only:number; profile_visibility:string; profile_visibility_selected_user_ids:string|null };
function blocked(db:DB,a:string,b:string) {
  return Boolean(db.prepare("SELECT 1 FROM block_relations WHERE (user_id=? AND blocked_user_id=?) OR (user_id=? AND blocked_user_id=?)").get(a,b,b,a));
}
function visibleProfile(db:DB, viewer:string, target:string, publicOnly=false): Profile | null {
  const p=db.prepare("SELECT id,username,display_name,avatar_url,discoverable_by_link_only,profile_visibility,profile_visibility_selected_user_ids FROM users WHERE id=?").get(target) as Profile|undefined;
  if (!p || blocked(db,viewer,target) || (publicOnly && p.discoverable_by_link_only)) return null;
  if (viewer===target || p.profile_visibility==='everyone') return p;
  if (p.profile_visibility==='friends' && db.prepare("SELECT 1 FROM friend_requests WHERE status='accepted' AND ((from_user_id=? AND to_user_id=?) OR (from_user_id=? AND to_user_id=?))").get(viewer,target,target,viewer)) return p;
  if (p.profile_visibility==='selected') { try { if (JSON.parse(p.profile_visibility_selected_user_ids||'[]').includes(viewer)) return p; } catch {} }
  return null;
}

// Offsets refer to the original Unicode string, including UTF-16 surrogate pairs.
// Mask rather than remove exclusions so stored ranges never drift.
export function usernameTokens(text:string) {
  const masked=text.replace(/```[\s\S]*?(?:```|(?![\s\S]))|`[^`\n]*`|https?:\/\/\S+|www\.\S+|^[ \t]*>[^\n]*|^\?\s*[^:\n]+:[^\n]*|\[[^\]\n]*\]\([^\n)]*\)/gm, m=>' '.repeat(m.length));
  return Array.from(masked.matchAll(/(?<![\p{L}\p{N}_@./:+-])@([a-zA-Z0-9_]{5,32})(?![a-zA-Z0-9_])/gu),m=>({start:m.index!,length:m[0].length,username:m[1].toLowerCase()}));
}
export function recordMessageEvents(db:DB, input:{id:string;chatId:string;senderId:string;text?:string;createdAt:string;forwarded?:boolean}) {
  const members=db.prepare("SELECT user_id FROM chat_members WHERE chat_id=?").all(input.chatId) as {user_id:string}[];
  const memberIds=new Set(members.map(m=>m.user_id));
  const mentioned=new Set<string>();
  if (!input.forwarded) for (const token of usernameTokens(input.text||'')) {
    const target=db.prepare("SELECT id FROM users WHERE username_lower=?").get(token.username) as {id:string}|undefined;
    if (!target || blocked(db,input.senderId,target.id)) continue;
    const member=memberIds.has(target.id);
    if (!member && !visibleProfile(db,input.senderId,target.id,true)) continue;
    db.prepare("INSERT OR IGNORE INTO message_references VALUES (?,?,?,?,?)").run(input.id,token.start,token.length,target.id,member?'mention':'contact');
    if(member) mentioned.add(target.id);
  }
  for (const member of members) {
    if(member.user_id===input.senderId || blocked(db,input.senderId,member.user_id)) continue;
    db.prepare("INSERT OR IGNORE INTO notification_events (id,user_id,kind,entity_id,actor_id,chat_id,message_id,created_at) VALUES (?,?,?,?,?,?,?,?)")
      .run(`message:${input.id}:${member.user_id}`,member.user_id,mentioned.has(member.user_id)?'mention':'message',input.id,input.senderId,input.chatId,input.id,input.createdAt);
  }
}
export function messageReferences(messageId:string,viewer:string,text:string):MessageReference[] {
  const db=getDbConnection();
  if(!db.prepare("SELECT 1 FROM messages m JOIN chat_members cm ON cm.chat_id=m.chat_id WHERE m.id=? AND cm.user_id=?").get(messageId,viewer)) return [];
  const rows=db.prepare("SELECT * FROM message_references WHERE message_id=? ORDER BY start_offset").all(messageId) as {start_offset:number;token_length:number;target_user_id:string;kind:'mention'|'contact'}[];
  return rows.flatMap(r=>{
    const p=visibleProfile(db,viewer,r.target_user_id,r.kind==='contact');
    if(!p) return [];
    return [{start:r.start_offset,length:r.token_length,text:text.slice(r.start_offset,r.start_offset+r.token_length),userId:p.id,kind:r.kind,username:p.username,displayName:p.display_name,avatarUrl:p.avatar_url?.startsWith('/uploads/avatars/')?`/api/users/${p.id}/avatar`:p.avatar_url||''}];
  });
}
export function addPersonalContact(viewer:string,target:string) {
  const db=getDbConnection();
  const p=visibleProfile(db,viewer,target,true);
  if(!p || viewer===target) throw new Error('This public profile is no longer available.');
  db.prepare("INSERT OR IGNORE INTO personal_contacts VALUES (?,?,?)").run(viewer,target,new Date().toISOString());
  return {id:p.id,username:p.username,displayName:p.display_name,avatarUrl:p.avatar_url||''};
}
export function listPersonalContacts(viewer:string) {
  const db=getDbConnection();
  return (db.prepare("SELECT contact_user_id FROM personal_contacts WHERE user_id=?").all(viewer) as {contact_user_id:string}[]).flatMap(r=>{
    const p=visibleProfile(db,viewer,r.contact_user_id,true);
    return p?[{id:p.id,username:p.username,displayName:p.display_name,avatarUrl:p.avatar_url||''}]:[];
  });
}
export async function listNotifications(userId:string,sessionId:string,limit=50,inboxLimit=4) {
  const db=getDbConnection();
  const mutes=chatMuteMap(userId);
  const hiddenArchives=new Set(canAccessArchive(userId,sessionId)?[]:archivedConversations(userId));
  const alerts=await getLoginAlerts(userId,sessionId);
  for(const a of alerts) db.prepare("INSERT INTO notification_events (id,user_id,kind,entity_id,target_session_id,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET target_session_id=excluded.target_session_id").run(`security:${a.id}`,userId,'security',a.id,sessionId,a.created_at);
  const requests=db.prepare("SELECT id,from_user_id,created_at FROM friend_requests WHERE to_user_id=? AND status='pending' AND created_at>=?").all(userId,new Date(Date.now()-20*60*1000).toISOString()) as {id:string;from_user_id:string;created_at:string}[];
  for(const r of requests) db.prepare("INSERT OR IGNORE INTO notification_events (id,user_id,kind,entity_id,actor_id,created_at) VALUES (?,?,?,?,?,?)").run(`friend:${r.id}`,userId,'friend',r.id,r.from_user_id,r.created_at);
  conversationDb();
  // Private reading also clears the owner's alerts without publishing receipts.
  db.prepare("UPDATE notification_events SET is_read=1 WHERE user_id=? AND message_id IN (SELECT message_id FROM private_message_reads WHERE user_id=?)").run(userId,userId);
  // A message read in its conversation must never reappear as an unread alert.
  db.prepare("UPDATE notification_events SET is_read=1 WHERE user_id=? AND message_id IN (SELECT message_id FROM message_seen WHERE user_id=?)").run(userId,userId);
  const rows=db.prepare("SELECT * FROM notification_events WHERE user_id=? AND (target_session_id IS NULL OR target_session_id=?) ORDER BY created_at DESC").all(userId,sessionId) as {id:string;kind:string;entity_id:string;actor_id:string;chat_id:string;message_id:string;is_read:number;created_at:string}[];
  const groupOffers=pendingGroupInvitations(userId,db);
  const events=rows.flatMap<AppNotification>(r=>{
    if(r.chat_id&&hiddenArchives.has(r.chat_id))return [];
    const support=r.chat_id?adminSupportThread(r.chat_id):undefined;
    if(support&&support.customer_id!==userId&&!hasChatModeration(userId,db))return [];
    const base={id:r.id,kind:r.kind,is_read:r.is_read,created_at:r.created_at,muted:Boolean(r.chat_id&&(isChatMuted(mutes[r.chat_id])||conversationIsVisible(userId,r.chat_id)))};
    if(r.kind==='security') {const alert=alerts.find(a=>a.id===r.entity_id && (a.status==='pending'||a.informationOnly)); return alert?[{...base,alert}]:[];}
    if(r.kind==='friend' && !requests.some(q=>q.id===r.entity_id)) return [];
    const groupOffer=r.kind==='group-invite'?groupOffers.find(o=>o.id===r.entity_id):undefined;if(r.kind==='group-invite'&&!groupOffer)return [];
    const message=r.message_id?db.prepare("SELECT m.text_ciphertext,m.text_iv,m.text_tag,m.kind FROM messages m JOIN chat_members cm ON cm.chat_id=m.chat_id LEFT JOIN message_deletions md ON md.message_id=m.id AND md.user_id=? WHERE m.id=? AND cm.user_id=? AND md.user_id IS NULL").get(userId,r.message_id,userId) as {text_ciphertext:Buffer|null;text_iv:Buffer|null;text_tag:Buffer|null;kind:string}|undefined:undefined;
    if(r.message_id && !message)return [];
    if(r.actor_id && blocked(db,userId,r.actor_id)) return [];
    let actor=r.actor_id?visibleProfile(db,userId,r.actor_id):null;
    if(support&&support.customer_id===userId&&r.actor_id!==userId)actor={...(actor||{id:r.actor_id,discoverable_by_link_only:1,profile_visibility:'everyone',profile_visibility_selected_user_ids:null}),id:'admin-support',username:'Admin',display_name:'Admin',avatar_url:'/icons/cuptalk-support.svg'};
    const preview=message?decryptStoredText(message.text_ciphertext,message.text_iv,message.text_tag)?.replace(/^\?\s*[^:\n]+:[^\n]*\n/,'').slice(0,140):undefined;
    return [{...base,preview,groupInviteId:groupOffer?.id,groupTitle:groupOffer?.title,requestId:r.kind==='friend'?r.entity_id:undefined,chatId:r.chat_id,messageId:r.message_id,actor:actor?{id:actor.id,username:actor.username,displayName:actor.display_name,avatarUrl:actor.avatar_url?.startsWith('/uploads/avatars/')?`/api/users/${actor.id}/avatar`:actor.avatar_url||''}:undefined}];
  });
  // Fold older releases' separate receipt/result rows into one report card.
  const historical=db.prepare("SELECT id,related_report_id,type,created_at FROM notifications WHERE user_id=? AND type LIKE 'report%' AND related_report_id IS NOT NULL ORDER BY CASE WHEN type IN ('report_accepted','report_rejected') THEN 0 ELSE 1 END,created_at DESC,id DESC").all(userId) as {id:string;related_report_id:number;type:string;created_at:string}[];
  const reports=new Set<number>();
  db.transaction(()=>{for(const row of historical){
    if(reports.has(row.related_report_id))continue;
    reports.add(row.related_report_id);
    const canonical=`report:${row.related_report_id}`;
    db.prepare('DELETE FROM notifications WHERE user_id=? AND related_report_id=? AND id<>?').run(userId,row.related_report_id,row.id);
    if(row.id!==canonical)db.prepare('UPDATE notifications SET id=? WHERE id=? AND user_id=?').run(canonical,row.id,userId);
  }})();
  const dismissed=new Set((db.prepare('SELECT notification_id FROM notification_dismissals WHERE user_id=?').all(userId) as {notification_id:string}[]).map(r=>r.notification_id));
  const legacy=(db.prepare("SELECT *, CASE WHEN type LIKE 'report%' THEN 'report' ELSE 'system' END AS kind FROM notifications WHERE user_id=? ORDER BY created_at DESC").all(userId) as AppNotification[]).map(n=>({...n,reportState:n.type==='report_accepted'?'accepted':n.type==='report_rejected'?'rejected':'received',created_at:n.created_at.includes('T')?n.created_at:n.created_at.replace(' ','T')+'Z'}));
  const all=[...events,...legacy].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)||(a.id<b.id?-1:a.id>b.id?1:0));
  // Rank dismissed cards too: acknowledging a result must not refill its slot
  // with an older report. Only the latest four inbox entries are eligible.
  const slots=Math.min(4,Math.max(3,inboxLimit)),candidates=all.filter(n=>n.kind!=='message'&&n.kind!=='mention');
  const boundary=candidates[slots-1];
  if(boundary)db.prepare('INSERT INTO notification_inbox_windows(user_id,slot_limit,cutoff_time,cutoff_id) VALUES(?,?,?,?) ON CONFLICT(user_id,slot_limit) DO UPDATE SET cutoff_time=excluded.cutoff_time,cutoff_id=excluded.cutoff_id WHERE excluded.cutoff_time>cutoff_time OR (excluded.cutoff_time=cutoff_time AND excluded.cutoff_id<cutoff_id)').run(userId,slots,Date.parse(boundary.created_at),boundary.id);
  const cutoff=db.prepare('SELECT cutoff_time,cutoff_id FROM notification_inbox_windows WHERE user_id=? AND slot_limit=?').get(userId,slots) as {cutoff_time:number;cutoff_id:string}|undefined;
  const inbox=candidates.filter(n=>!cutoff||Date.parse(n.created_at)>cutoff.cutoff_time||(Date.parse(n.created_at)===cutoff.cutoff_time&&n.id<=cutoff.cutoff_id)).slice(0,slots).filter(n=>!dismissed.has(n.id));
  const visible=all.filter(n=>!dismissed.has(n.id));
  return {notifications:visible.slice(0,limit),unreadCount:visible.filter(n=>!n.is_read&&!n.muted).length,inboxNotifications:inbox,inboxUnreadCount:inbox.filter(n=>!n.is_read&&!n.muted).length};
}
export function dismissReportNotification(userId:string,id:string){
  const db=getDbConnection();
  const notice=db.prepare("SELECT id FROM notifications WHERE user_id=? AND id=? AND type IN ('report_accepted','report_rejected')").get(userId,id);
  if(!notice)return false;
  db.prepare('INSERT OR IGNORE INTO notification_dismissals(user_id,notification_id,created_at) VALUES(?,?,?)').run(userId,id,new Date().toISOString());
  db.prepare('UPDATE notifications SET is_read=1 WHERE user_id=? AND id=?').run(userId,id);
  return true;
}
export async function readNotifications(userId:string,sessionId:string,ids?:string[]) {
  const db=getDbConnection();
  const visible=await listNotifications(userId,sessionId,Number.MAX_SAFE_INTEGER);
  const allowed=visible.notifications.filter(n=>!ids || ids.includes(n.id));
  db.transaction(()=>{ for(const n of allowed) {
    db.prepare("UPDATE notification_events SET is_read=1 WHERE id=? AND user_id=? AND (target_session_id IS NULL OR target_session_id=?)").run(n.id,userId,sessionId);
    db.prepare("UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?").run(n.id,userId);
  }})();
}
