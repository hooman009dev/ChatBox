import fs from 'node:fs';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {moderationFlags} from './moderation-flags';
import {getDbConnection,decryptStoredText} from './db';

type Db=ReturnType<typeof getDbConnection>;
type Row=Record<string,unknown>;
const initialized=new WeakSet<Db>();
const assetRoot=()=>path.join(process.cwd(),'.chatbox-ops','evidence','assets');
export class ModerationError extends Error{constructor(message:string,public status=400){super(message);}}
export function ensureModerationSchema(db:Db){
  if(initialized.has(db)&&db.prepare("SELECT 1 FROM sqlite_master WHERE name='moderation_messages'").get())return;
  db.exec(`CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,type TEXT NOT NULL,reporter_id TEXT,target_user_id TEXT,
    reason TEXT NOT NULL,context TEXT,status TEXT NOT NULL DEFAULT 'pending',created_at TEXT NOT NULL,
    resolved_at TEXT,admin_notes TEXT,resolved_by_admin_id TEXT);
    CREATE TABLE IF NOT EXISTS moderation_messages (
      message_id TEXT PRIMARY KEY,chat_id TEXT NOT NULL,sender_id TEXT NOT NULL,created_at TEXT NOT NULL,
      payload TEXT NOT NULL,captured_at TEXT NOT NULL,asset_name TEXT,preview_name TEXT);
    CREATE INDEX IF NOT EXISTS moderation_messages_chat ON moderation_messages(chat_id,created_at,message_id);
    CREATE TABLE IF NOT EXISTS moderation_deletions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,message_id TEXT NOT NULL,chat_id TEXT NOT NULL,
      actor_id TEXT NOT NULL,actor_name TEXT,scope TEXT NOT NULL,at TEXT);
    CREATE INDEX IF NOT EXISTS moderation_deletions_message ON moderation_deletions(message_id);
    CREATE TABLE IF NOT EXISTS moderation_case_messages (report_id INTEGER NOT NULL,message_id TEXT NOT NULL,PRIMARY KEY(report_id,message_id));
    CREATE TABLE IF NOT EXISTS moderation_case_reviews (report_id INTEGER PRIMARY KEY,admin_id TEXT NOT NULL,reviewed_at TEXT NOT NULL);`);
  const columns=new Set((db.prepare('PRAGMA table_info(reports)').all() as {name:string}[]).map(row=>row.name));
  for(const [name,definition] of Object.entries({chat_id:'TEXT',context_chat_id:'TEXT',reporter_snapshot:'TEXT',target_snapshot:'TEXT',chat_title:'TEXT',context:'TEXT',admin_notes:'TEXT',resolved_at:'TEXT',categories_json:"TEXT NOT NULL DEFAULT '[]'",include_chat:'INTEGER NOT NULL DEFAULT 0',reviewer_message:'TEXT'})){
    if(!columns.has(name))db.exec(`ALTER TABLE reports ADD COLUMN ${name} ${definition}`);
  }
  db.prepare('UPDATE reports SET include_chat=1,context_chat_id=chat_id WHERE chat_id IS NOT NULL AND include_chat=0').run();
  db.exec('CREATE INDEX IF NOT EXISTS reports_chat ON reports(chat_id);CREATE INDEX IF NOT EXISTS reports_reporter_created ON reports(reporter_id,created_at);CREATE INDEX IF NOT EXISTS reports_open_target ON reports(reporter_id,target_user_id,status);');
  initialized.add(db);
}
function userSnapshot(db:Db,id:string){return db.prepare('SELECT id,username,display_name,avatar_url FROM users WHERE id=?').get(id)??{id,username:'Deleted user',display_name:'Deleted user'};}
function privateAssets(){
  let current=process.cwd();
  for(const segment of ['.chatbox-ops','evidence','assets']){
    current=path.join(current,segment);
    if(fs.existsSync(current)&&(!fs.lstatSync(current).isDirectory()||fs.lstatSync(current).isSymbolicLink()))throw new ModerationError('Evidence directory is not safe.',500);
    fs.mkdirSync(current,{recursive:true,mode:0o700});
  }
  return current;
}
function preserveAsset(chatId:string,name:unknown){
  if(typeof name!=='string'||!name||path.basename(name)!==name)return null;
  const source=path.join(process.cwd(),'public','uploads','chats',chatId,name);
  // Source layout is checked against the actual message storage helper below.
  const candidates=[source,path.join(process.cwd(),'public','uploads',chatId,name)];
  const existing=candidates.find(file=>fs.existsSync(file)&&fs.lstatSync(file).isFile()&&!fs.lstatSync(file).isSymbolicLink());
  if(!existing)return null;
  const stored=randomUUID();const target=path.join(privateAssets(),stored);
  try{fs.linkSync(existing,target);}catch(error){if((error as NodeJS.ErrnoException).code!=='EXDEV')throw error;fs.copyFileSync(existing,target);}
  return stored;
}
function archiveRow(db:Db,row:Row,preserveMedia:boolean){
  const id=String(row.id),chatId=String(row.chat_id);
  const payload=JSON.stringify({...row,sender:userSnapshot(db,String(row.sender_id))});
  db.prepare('INSERT OR IGNORE INTO moderation_messages(message_id,chat_id,sender_id,created_at,payload,captured_at) VALUES(?,?,?,?,?,?)').run(id,chatId,String(row.sender_id),String(row.created_at),payload,new Date().toISOString());
  if(preserveMedia){
    const saved=db.prepare('SELECT asset_name,preview_name FROM moderation_messages WHERE message_id=?').get(id) as {asset_name:string|null;preview_name:string|null};
    if(!saved.asset_name){const asset=preserveAsset(chatId,row.storage_file_name);if(asset)db.prepare('UPDATE moderation_messages SET asset_name=? WHERE message_id=?').run(asset,id);}
    if(!saved.preview_name){const preview=preserveAsset(chatId,row.preview_storage_file_name);if(preview)db.prepare('UPDATE moderation_messages SET preview_name=? WHERE message_id=?').run(preview,id);}
  }
}
/** Keep encrypted tombstones for later reports; content is never exposed without a case. */
export function recordModerationDeletion(db:Db,chatId:string,messageId:string,actorId:string,scope:'self'|'everyone'){
  ensureModerationSchema(db);
  const row=db.prepare('SELECT * FROM messages WHERE id=? AND chat_id=?').get(messageId,chatId) as Row|undefined;
  if(!row)return;
  const hasCase=Boolean(db.prepare('SELECT 1 FROM reports WHERE chat_id=? LIMIT 1').get(chatId));
  if(scope==='self'&&db.prepare("SELECT 1 FROM moderation_deletions WHERE message_id=? AND actor_id=? AND scope='self'").get(messageId,actorId))return;
  archiveRow(db,row,hasCase);
  const actor=userSnapshot(db,actorId) as {display_name?:string;username?:string};
  db.prepare('INSERT INTO moderation_deletions(message_id,chat_id,actor_id,actor_name,scope,at) VALUES(?,?,?,?,?,?)').run(messageId,chatId,actorId,actor.display_name||actor.username||actorId,scope,new Date().toISOString());
  db.prepare('INSERT OR IGNORE INTO moderation_case_messages(report_id,message_id) SELECT id,? FROM reports WHERE chat_id=?').run(messageId,chatId);
}
function captureChat(db:Db,reportId:number,chatId:string){
  // Release each read statement before writing; SQLite iterators hold a busy
  // statement. Keyset batches keep memory bounded even for a long conversation.
  let after='',afterId='';
  const batch=db.prepare('SELECT m.* FROM messages m LEFT JOIN moderation_messages a ON a.message_id=m.id WHERE m.chat_id=? AND (a.message_id IS NULL OR (a.asset_name IS NULL AND m.storage_file_name IS NOT NULL) OR (a.preview_name IS NULL AND m.preview_storage_file_name IS NOT NULL)) AND (m.created_at>? OR (m.created_at=? AND m.id>?)) ORDER BY m.created_at,m.id LIMIT 200');
  while(true){
    const rows=batch.all(chatId,after,after,afterId) as Row[];if(!rows.length)break;
    for(const row of rows)archiveRow(db,row,true);
    const last=rows[rows.length-1];after=String(last.created_at);afterId=String(last.id);
  }
  db.prepare('INSERT OR IGNORE INTO moderation_case_messages(report_id,message_id) SELECT ?,message_id FROM moderation_messages WHERE chat_id=?').run(reportId,chatId);
  for(const row of db.prepare('SELECT d.message_id,d.user_id FROM message_deletions d JOIN messages m ON m.id=d.message_id WHERE m.chat_id=?').all(chatId) as {message_id:string;user_id:string}[]){
    if(!db.prepare("SELECT 1 FROM moderation_deletions WHERE message_id=? AND actor_id=? AND scope='self'").get(row.message_id,row.user_id)){
      const actor=userSnapshot(db,row.user_id) as {display_name?:string};
      db.prepare("INSERT INTO moderation_deletions(message_id,chat_id,actor_id,actor_name,scope,at) VALUES(?,?,?,?,'self',NULL)").run(row.message_id,chatId,row.user_id,actor.display_name||row.user_id);
    }
  }
}
function captureReportedMessage(db:Db,reportId:number,chatId:string,messageId:unknown){
  if(typeof messageId!=='string'||!messageId)return;
  const row=db.prepare('SELECT * FROM messages WHERE id=? AND chat_id=?').get(messageId,chatId) as Row|undefined;
  if(!row)return;
  archiveRow(db,row,true);
  db.prepare('INSERT OR IGNORE INTO moderation_case_messages(report_id,message_id) VALUES(?,?)').run(reportId,messageId);
  for(const event of db.prepare("SELECT d.user_id FROM message_deletions d WHERE d.message_id=?").all(messageId) as {user_id:string}[]){
    if(db.prepare("SELECT 1 FROM moderation_deletions WHERE message_id=? AND actor_id=? AND scope='self'").get(messageId,event.user_id))continue;
    const actor=userSnapshot(db,event.user_id) as {display_name?:string};
    db.prepare("INSERT INTO moderation_deletions(message_id,chat_id,actor_id,actor_name,scope,at) VALUES(?,?,?,?,'self',NULL)").run(messageId,chatId,event.user_id,actor.display_name||event.user_id);
  }
}
export function submitModerationReport(userId:string,input:Record<string,unknown>){
  const db=getDbConnection();ensureModerationSchema(db);
  if(!['bug','user','channel'].includes(String(input.type)))throw new ModerationError('نوع گزارش معتبر نیست.');
  const reason=typeof input.reason==='string'?input.reason.trim():'';
  if(!reason||reason.length>2000)throw new ModerationError('دلیل گزارش باید بین ۱ تا ۲۰۰۰ کاراکتر باشد.');
  const count=db.prepare("SELECT COUNT(*) n FROM reports WHERE reporter_id=? AND julianday(created_at)>julianday('now','-10 minutes')").get(userId) as {n:number};
  if(count.n>=10)throw new ModerationError('تعداد گزارش‌ها زیاد است. چند دقیقه بعد تلاش کن.',429);
  let target:Row|undefined,chatId:string|null=null,channelSnapshot:Row|null=null;
  if(input.type==='channel'){
    const item=db.prepare("SELECT id,title,channel_id,owner_id FROM chats WHERE id=? AND kind='channel'").get(String(input.chatId||'')) as Row|undefined;
    if(!item)throw new ModerationError('کانال پیدا نشد.',404);
    if(item.owner_id===userId)throw new ModerationError('کانال خودت قابل گزارش نیست.');
    if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(item.id,userId))throw new ModerationError('فقط کانالی را که عضو آن هستی می‌توانی گزارش کنی.',403);
    chatId=String(item.id);target={id:item.owner_id};channelSnapshot={id:item.id,display_name:item.title,username:item.channel_id?'#'+item.channel_id:'Private channel',kind:'channel'};
  }
  if(input.type==='user'){
    target=input.targetUserId?db.prepare('SELECT id FROM users WHERE id=?').get(String(input.targetUserId)) as Row|undefined:db.prepare("SELECT id FROM users WHERE lower(ltrim(username,'@'))=lower(ltrim(?,'@'))").get(String(input.targetUsername||'')) as Row|undefined;
    if(!target||target.id===userId)throw new ModerationError('کاربر مورد گزارش معتبر نیست.');
    chatId=typeof input.chatId==='string'?input.chatId:null;
    if(!chatId){const direct=db.prepare("SELECT c.id FROM chats c JOIN chat_members a ON a.chat_id=c.id AND a.user_id=? JOIN chat_members b ON b.chat_id=c.id AND b.user_id=? WHERE c.kind='direct' LIMIT 1").get(userId,target.id) as {id:string}|undefined;chatId=direct?.id??null;}
    if(chatId){
      const membership=db.prepare('SELECT COUNT(*) n FROM chat_members WHERE chat_id=? AND user_id IN (?,?)').get(chatId,userId,target.id) as {n:number};
      if(membership.n!==2)throw new ModerationError('گزارش فقط برای چتی که عضو آن هستی مجاز است.',403);
      if(input.messageId&&!db.prepare('SELECT 1 FROM messages WHERE id=? AND chat_id=? AND sender_id=?').get(String(input.messageId),chatId,target.id))throw new ModerationError('پیام مورد گزارش معتبر نیست.');
    }
  }
  const categories=Array.isArray(input.categories)?input.categories.filter((v):v is string=>typeof v==='string'&&v.length<=40).slice(0,12):[];
  const includeChat=input.includeChat===true;
  if(includeChat&&!chatId)throw new ModerationError('برای بررسی چت، ابتدا باید چت با این کاربر وجود داشته باشد.');
  return db.transaction(()=>{
    if(input.type==='channel'&&db.prepare("SELECT 1 FROM reports WHERE reporter_id=? AND context_chat_id=? AND type='channel' AND status IN ('pending','in_review')").get(userId,chatId))throw new ModerationError('گزارش قبلی این کانال هنوز در حال بررسی است.',409);
    if(input.type==='user' && target && db.prepare("SELECT 1 FROM reports WHERE reporter_id=? AND target_user_id=? AND type='user' AND status IN ('pending','in_review') LIMIT 1").get(userId,target.id))throw new ModerationError('گزارش قبلی تو دربارهٔ این کاربر هنوز در حال بررسی است.',409);
    const title=chatId?(db.prepare('SELECT title FROM chats WHERE id=?').get(chatId) as {title:string}|undefined)?.title:null;
    const result=db.prepare("INSERT INTO reports(type,reporter_id,target_user_id,reason,context,status,created_at,chat_id,context_chat_id,reporter_snapshot,target_snapshot,chat_title,categories_json,include_chat) VALUES(?,?,?,?,?,'pending',?,?,?,?,?,?,?,?)").run(String(input.type),userId,target?.id??null,reason,String(input.context||'').slice(0,3000)||null,new Date().toISOString(),includeChat?chatId:null,chatId,JSON.stringify(userSnapshot(db,userId)),channelSnapshot?JSON.stringify(channelSnapshot):target?JSON.stringify(userSnapshot(db,String(target.id))):null,includeChat?(title??null):null,JSON.stringify(categories),includeChat?1:0);
    const id=Number(result.lastInsertRowid);
    if(includeChat&&chatId)captureChat(db,id,chatId);
    else if(chatId&&input.messageId)captureReportedMessage(db,id,chatId,input.messageId);
    db.prepare("INSERT INTO notifications(id,user_id,type,title,message,related_report_id,is_read,created_at) VALUES(?,?,?,?,?,?,0,?)").run(`report:${id}`,userId,'report','گزارشت دریافت شد','گزارشت به تیم پشتیبانی رسید. توضیحات و مدارکی که فرستادی بررسی می‌شن و نتیجه رو همین‌جا در اعلان‌ها بهت می‌گیم.',id,new Date().toISOString());
    return id;
  }).immediate();
}
export function pendingUserReport(reporterId:string,targetId:string){
  const db=getDbConnection();ensureModerationSchema(db);
  return Boolean(db.prepare("SELECT 1 FROM reports WHERE reporter_id=? AND target_user_id=? AND type='user' AND status IN ('pending','in_review') LIMIT 1").get(reporterId,targetId));
}
function buffer(value:unknown):Buffer|null{return value&&typeof value==='object'&&'data' in value?Buffer.from((value as {data:number[]}).data):null;}
export function getCaseEvidence(reportId:number,page=1){
  const db=getDbConnection();ensureModerationSchema(db);
  const report=db.prepare('SELECT * FROM reports WHERE id=?').get(reportId) as Row|undefined;
  if(!report)throw new ModerationError('پرونده پیدا نشد.',404);
  if(report.chat_id&&Number(report.include_chat)!==0)db.transaction(()=>captureChat(db,reportId,String(report.chat_id)))();
  const total=(db.prepare('SELECT COUNT(*) n FROM moderation_case_messages WHERE report_id=?').get(reportId) as {n:number}).n;
  const rows=db.prepare('SELECT m.* FROM moderation_messages m JOIN moderation_case_messages c ON c.message_id=m.message_id WHERE c.report_id=? ORDER BY m.created_at,m.message_id LIMIT 80 OFFSET ?').all(reportId,(Math.max(1,page)-1)*80) as Row[];
  return {report,total,page,messages:rows.map(row=>{
    const raw=JSON.parse(String(row.payload)) as Row;
    const text=decryptStoredText(buffer(raw.text_ciphertext),buffer(raw.text_iv),buffer(raw.text_tag))||'';
    return {id:row.message_id,sender:raw.sender,senderId:row.sender_id,kind:raw.kind,createdAt:row.created_at,capturedAt:row.captured_at,
      text,reviewFlags:moderationFlags(text),
      fileName:decryptStoredText(buffer(raw.file_name_ciphertext),buffer(raw.file_name_iv),buffer(raw.file_name_tag))||'',
      forwarded:Boolean(raw.forwarded_from_user_id),forwardedFrom:raw.forwarded_from_user_id?userSnapshot(db,String(raw.forwarded_from_user_id)):null,
      mediaAvailable:Boolean(row.asset_name),mimeType:raw.mime_type,availableInChat:Boolean(db.prepare('SELECT 1 FROM messages WHERE id=?').get(row.message_id)),
      deletions:db.prepare('SELECT actor_id,actor_name,scope,at FROM moderation_deletions WHERE message_id=? ORDER BY id').all(row.message_id)};
  })};
}
export function caseAsset(reportId:number,messageId:string){
  const db=getDbConnection();ensureModerationSchema(db);
  const row=db.prepare('SELECT m.asset_name,m.payload FROM moderation_messages m JOIN moderation_case_messages c ON c.message_id=m.message_id JOIN reports r ON r.id=c.report_id WHERE c.report_id=? AND m.message_id=?').get(reportId,messageId) as {asset_name:string|null;payload:string}|undefined;
  if(!row?.asset_name)throw new ModerationError('فایل شواهد در دسترس نیست.',404);
  return {path:path.join(assetRoot(),row.asset_name),mimeType:String(JSON.parse(row.payload).mime_type||'application/octet-stream')};
}
export function purgeCase(db:Db,id:number){
  ensureModerationSchema(db);
  const row=db.prepare('SELECT chat_id,context_chat_id FROM reports WHERE id=?').get(id) as {chat_id:string|null;context_chat_id:string|null}|undefined;
  if(!row)throw new ModerationError('پرونده پیدا نشد.',404);
  const assets:string[]=[];
  db.transaction(()=>{
    db.prepare('UPDATE notifications SET related_report_id=NULL WHERE related_report_id=?').run(id);
    db.prepare('DELETE FROM moderation_case_messages WHERE report_id=?').run(id);db.prepare('DELETE FROM moderation_case_reviews WHERE report_id=?').run(id);db.prepare('DELETE FROM reports WHERE id=?').run(id);
    const evidenceChatId=row.chat_id||row.context_chat_id;
    if(evidenceChatId&&!db.prepare('SELECT 1 FROM reports WHERE chat_id=? OR context_chat_id=?').get(evidenceChatId,evidenceChatId)){
      for(const item of db.prepare('SELECT asset_name,preview_name FROM moderation_messages WHERE chat_id=?').all(evidenceChatId) as {asset_name:string|null;preview_name:string|null}[])for(const value of [item.asset_name,item.preview_name])if(value)assets.push(value);
      db.prepare('DELETE FROM moderation_deletions WHERE chat_id=?').run(evidenceChatId);db.prepare('DELETE FROM moderation_messages WHERE chat_id=?').run(evidenceChatId);
    }
  })();
  for(const asset of assets){try{fs.unlinkSync(path.join(assetRoot(),asset));}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')console.error('Evidence file cleanup failed.');}}
}

export function pendingChannelReport(reporterId:string,chatId:string){const db=getDbConnection();ensureModerationSchema(db);return Boolean(db.prepare("SELECT 1 FROM reports WHERE reporter_id=? AND context_chat_id=? AND type='channel' AND status IN ('pending','in_review')").get(reporterId,chatId));}
