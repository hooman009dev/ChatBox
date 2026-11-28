import {assertSelectableUsername} from './identity-policy';
import {delegatedSession} from './admin-delegation';
import {withDbTransaction} from './db';
import {authPolicy,setNationalMode,identityDb} from './identity-store';
import {ensureUserFeatures,userFeatures} from './user-features';
import {deviceNameFromUserAgent,browserFromUserAgent} from './request-meta';
import {ensureSupportSchema,hasChatModeration} from './support-service';
import {reportOutcomeNotice} from './report-notifications';
import {randomUUID} from 'node:crypto';
import {openAdminDb,logAdminActivity} from './admin-db';
import {getCaseEvidence,ensureModerationSchema,purgeCase,ModerationError} from './moderation-service';
import {hashPassword,assertUsernameOrThrow} from './auth';
import {hasRole,verifyAdminCredentials,canEndAdminSession,type AdminUser} from './admin-auth';
import {deviceBanAlerts,deviceBanRecords,reviewDeviceAttempt,banAccountWithDevices,liftAccountDeviceBan,ensureDeviceSchema} from './device-ban-service';
import {primarySessionId,setPrimarySession} from './session-authority';

const size=30;
export const positivePage=(value:unknown)=>Math.max(1,Math.min(100000,Math.floor(Number(value)||1)));
export function adminOverview(){
  const db=openAdminDb();ensureModerationSchema(db);ensureSupportSchema(db);ensureUserFeatures(db);
  try{
    const users=db.prepare("SELECT COUNT(*) total,SUM(CASE WHEN banned_at IS NOT NULL THEN 1 ELSE 0 END) banned,SUM(CASE WHEN julianday(last_seen_at)>julianday('now','-5 minutes') THEN 1 ELSE 0 END) online FROM users").get() as Record<string,number>;
    const reports=db.prepare("SELECT COUNT(*) total,SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) pending,SUM(CASE WHEN status='in_review' THEN 1 ELSE 0 END) reviewing FROM reports").get() as Record<string,number>;
    const sessions=(db.prepare("SELECT COUNT(*) n FROM sessions WHERE julianday(expires_at)>julianday('now')").get() as {n:number}).n;
    const messages=(db.prepare('SELECT COUNT(*) n FROM messages').get() as {n:number}).n;
    const chats=(db.prepare('SELECT COUNT(*) n FROM chats').get() as {n:number}).n;
    const recent=db.prepare('SELECT a.id,a.action,a.target_type,a.target_id,a.created_at,ad.username FROM admin_activities a LEFT JOIN admins ad ON ad.id=a.admin_id ORDER BY a.id DESC LIMIT 8').all();
    const queue=db.prepare("SELECT id,reason,status,created_at,target_snapshot FROM reports WHERE status IN ('pending','in_review') ORDER BY id DESC LIMIT 5").all();
    return {users,reports,sessions,messages,chats,recent,queue,deviceBans:deviceBanAlerts(db)};
  }finally{db.close();}
}
export function adminRecords(section:string,params:URLSearchParams,admin:AdminUser,currentSession:string|null=null){
  identityDb();
  const db=openAdminDb();ensureModerationSchema(db);ensureSupportSchema(db);ensureUserFeatures(db);
  const page=positivePage(params.get('page')),offset=(page-1)*size,q=(params.get('q')||'').trim().slice(0,100),like='%'+q+'%';
  try{
    if(section==='users'){
      const selected=params.get('id');
      if(selected){
        const user=db.prepare('SELECT id,username,display_name,avatar_url,created_at,last_seen_at,banned_at,ban_reason,discoverable_by_link_only FROM users WHERE id=?').get(selected) as Record<string,unknown>|undefined;
        if(!user)throw new ModerationError('کاربر پیدا نشد.',404);
        const sessions=db.prepare("SELECT id,device_name,browser,ip_address,trusted,verified_state,created_at,last_seen_at,expires_at FROM sessions WHERE user_id=? AND julianday(expires_at)>julianday('now') ORDER BY created_at DESC").all(selected) as Array<Record<string,unknown>>;
        const email=db.prepare('SELECT email,verified_at FROM account_emails WHERE user_id=?').get(selected) as {email:string;verified_at:string|null}|undefined;
        const google=!!db.prepare('SELECT 1 FROM account_google WHERE user_id=?').get(selected);
        for(const row of sessions){row.authMethod=(db.prepare('SELECT method FROM session_login_methods WHERE session_id=?').get(row.id) as {method:string}|undefined)?.method||'unknown';}
        return {user:{...user,email:email?.email||'',emailVerified:Boolean(email?.verified_at),googleLinked:google,...userFeatures(selected,db),chatModeration:hasChatModeration(selected,db)},sessions,primarySessionId:primarySessionId(db,selected)};
      }
      const total=(db.prepare('SELECT COUNT(*) n FROM users WHERE username LIKE ? OR display_name LIKE ?').get(like,like) as {n:number}).n;
      const rows=db.prepare('SELECT id,username,display_name,avatar_url,created_at,last_seen_at,banned_at,ban_reason FROM users WHERE username LIKE ? OR display_name LIKE ? ORDER BY created_at DESC,id LIMIT ? OFFSET ?').all(like,like,size,offset);
      return {rows:(rows as {id:string}[]).map(row=>({...row,...(hasRole(admin,'admin')?{email:(db.prepare('SELECT email FROM account_emails WHERE user_id=?').get(row.id) as {email:string}|undefined)?.email||''}:{}),...userFeatures(row.id,db)})),total,page,pageSize:size};
    }
    if(section==='bans'){
      if(!hasRole(admin,'admin'))throw new ModerationError('بخش بن‌ها برای مدیر و مدیر اصلی است.',403);
      return deviceBanRecords(db,params);
    }
    if(section==='admin-sessions'){
      if(!hasRole(admin,'admin'))throw new ModerationError('دسترسی مدیر لازم است.',403);
      const rows=db.prepare(`SELECT s.public_id id,s.id private_session_id,s.admin_id,s.ip_address,s.user_agent,s.created_at,s.last_activity_at,s.expires_at,s.chat_user_id,
        ad.username admin_username,ad.role,u.username chat_username,u.display_name chat_display_name,
        CASE WHEN cs.id IS NOT NULL AND julianday(cs.expires_at)>julianday('now') THEN 1 ELSE 0 END chat_active
        FROM admin_sessions s JOIN admins ad ON ad.id=s.admin_id LEFT JOIN users u ON u.id=s.chat_user_id
        LEFT JOIN sessions cs ON cs.id=s.chat_session_id AND cs.user_id=s.chat_user_id
        WHERE julianday(s.expires_at)>julianday('now') AND ad.disabled_at IS NULL ORDER BY s.last_activity_at DESC LIMIT 30 OFFSET ?`).all(offset) as Array<Record<string,any>>;
      const total=(db.prepare("SELECT COUNT(*) n FROM admin_sessions s JOIN admins ad ON ad.id=s.admin_id WHERE julianday(s.expires_at)>julianday('now') AND ad.disabled_at IS NULL").get() as {n:number}).n;
      return {rows:rows.map(({private_session_id,...row})=>({...row,device:deviceNameFromUserAgent(row.user_agent),browser:browserFromUserAgent(row.user_agent),canRevoke:canEndAdminSession(db,admin,private_session_id,currentSession)})),total,page};
    }
    if(section==='sessions'){
      if(!hasRole(admin,'admin'))throw new ModerationError('این بخش برای مدیر و مدیر اصلی است.',403);
      const total=(db.prepare("SELECT COUNT(*) n FROM sessions WHERE julianday(expires_at)>julianday('now')").get() as {n:number}).n;
      const rows=db.prepare("SELECT s.id,s.user_id,s.device_name,s.browser,s.ip_address,s.trusted,s.verified_state,s.created_at,s.last_seen_at,s.expires_at,u.username,u.display_name FROM sessions s JOIN users u ON u.id=s.user_id WHERE julianday(s.expires_at)>julianday('now') ORDER BY s.created_at DESC LIMIT ? OFFSET ?").all(size,offset);
      return {rows,total,page,pageSize:size};
    }
    if(section==='reports'){
      const status=params.get('status')||'all';
      if(!['all','pending','in_review','resolved','dismissed'].includes(status))throw new ModerationError('وضعیت معتبر نیست.');
      const where=status==='all'?'1':'status=?',args=status==='all'?[]:[status];
      const total=(db.prepare(`SELECT COUNT(*) n FROM reports WHERE ${where}`).get(...args) as {n:number}).n;
      const rows=db.prepare(`SELECT id,type,reason,status,created_at,chat_id,chat_title,reporter_snapshot,target_snapshot,admin_notes FROM reports WHERE ${where} ORDER BY CASE status WHEN 'pending' THEN 0 WHEN 'in_review' THEN 1 ELSE 2 END,id DESC LIMIT ? OFFSET ?`).all(...args,size,offset);
      return {rows,total,page,pageSize:size};
    }
    if(section==='activities'){
      const total=(db.prepare('SELECT COUNT(*) n FROM admin_activities').get() as {n:number}).n;
      const rows=db.prepare('SELECT a.id,a.action,a.target_type,a.target_id,a.details,a.created_at,ad.username FROM admin_activities a LEFT JOIN admins ad ON ad.id=a.admin_id ORDER BY a.id DESC LIMIT ? OFFSET ?').all(size,offset);
      return {rows,total,page,pageSize:size};
    }
    if(section==='national'){if(!hasRole(admin,'super_admin'))throw new ModerationError('دسترسی مدیر اصلی لازم است.',403);return {nationalMode:Boolean(authPolicy().national)};}
    if(section==='settings'){
      const admins=hasRole(admin,'super_admin')?db.prepare('SELECT id,username,email,role,created_at,last_login_at,disabled_at FROM admins ORDER BY created_at').all():[];
      return {admins,retention:'until_case_deleted',evidenceScope:'reported_chats_only'};
    }
    throw new ModerationError('بخش پیدا نشد.',404);
  }finally{db.close();}
}
export function readAdminCase(id:number,page:number,admin:AdminUser){
  const data=getCaseEvidence(id,page),db=openAdminDb();
  try{logAdminActivity(db,{adminId:admin.id,action:'case_evidence_view',targetType:'report',targetId:String(id),details:`page ${page}`});}finally{db.close();}
  return data;
}
export async function adminCommand(admin:AdminUser,input:Record<string,unknown>,currentSession:string|null){
  const action=String(input.action||''),id=String(input.id||''),db=openAdminDb();ensureModerationSchema(db);ensureSupportSchema(db);ensureUserFeatures(db);
  try{
    if(action==='revoke_panel_session'){
      if(!hasRole(admin,'admin'))throw new ModerationError('دسترسی مدیر لازم است.',403);
      const target=db.prepare('SELECT s.id,s.admin_id,ad.role FROM admin_sessions s JOIN admins ad ON ad.id=s.admin_id WHERE s.public_id=?').get(id) as {id:string;admin_id:string;role:string}|undefined;
      if(!target)throw new ModerationError('نشست پیدا نشد.',404);
      if(!canEndAdminSession(db,admin,target.id,currentSession))throw new ModerationError('نشست قدیمی مدیر اصلی از نشست جدید قابل بستن نیست.',403);
      db.transaction(()=>{db.prepare('DELETE FROM admin_sessions WHERE id=?').run(target.id);logAdminActivity(db,{adminId:admin.id,action:'revoke_admin_session',targetType:'admin_session',targetId:id});})();
      return {ok:true,signedOut:target.id===currentSession};
    }
    if(action==='rename_user'||action==='set_private_account'){
      if(!hasRole(admin,'super_admin'))throw new ModerationError('دسترسی مدیر اصلی لازم است.',403);
      const target=db.prepare('SELECT username FROM users WHERE id=?').get(id) as {username:string}|undefined;
      if(!target)throw new ModerationError('کاربر پیدا نشد.',404);
      if(action==='rename_user'){
        const username=assertUsernameOrThrow(String(input.username||'').replace(/^@+/,''));
        if(username!==target.username)assertSelectableUsername(username,db);
        if(db.prepare('SELECT 1 FROM users WHERE username_lower=? AND id<>?').get(username,id))throw new ModerationError('این یوزرنیم قبلاً استفاده شده است.');
        db.transaction(()=>{db.prepare('UPDATE users SET username=?,username_lower=? WHERE id=?').run(username,username,id);logAdminActivity(db,{adminId:admin.id,action,targetType:'user',targetId:id,details:JSON.stringify({before:target.username,after:username})});})();
      }else db.transaction(()=>{db.prepare('UPDATE users SET discoverable_by_link_only=? WHERE id=?').run(input.enabled===true?1:0,id);logAdminActivity(db,{adminId:admin.id,action,targetType:'user',targetId:id,details:input.enabled===true?'private':'public'});})();
      return {ok:true};
    }
    if(['set_premium','set_profile_lock','remove_user_avatar'].includes(action)){
      if(!hasRole(admin,'admin'))throw new ModerationError('دسترسی مدیر لازم است.',403);
      if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(id))throw new ModerationError('کاربر پیدا نشد.',404);
      ensureUserFeatures(db);
      db.transaction(()=>{
        db.prepare('INSERT OR IGNORE INTO user_features(user_id) VALUES(?)').run(id);
        if(action==='set_premium')db.prepare('UPDATE user_features SET premium=? WHERE user_id=?').run(input.enabled===true?1:0,id);
        if(action==='set_profile_lock'){db.prepare('UPDATE user_features SET profile_locked=? WHERE user_id=?').run(input.enabled===true?1:0,id);if(input.enabled===true)db.prepare("UPDATE users SET profile_visibility='nobody',profile_visibility_selected_user_ids='[]' WHERE id=?").run(id);}
        if(action==='remove_user_avatar'){db.exec('CREATE TABLE IF NOT EXISTS user_initial_appearance(user_id TEXT PRIMARY KEY,theme TEXT NOT NULL)');db.prepare("INSERT OR IGNORE INTO user_initial_appearance VALUES(?,'amethyst')").run(id);if(input.confirm!==true)throw new ModerationError('تأیید حذف لازم است.');db.prepare("UPDATE users SET avatar_url='' WHERE id=?").run(id);}
        logAdminActivity(db,{adminId:admin.id,action,targetType:'user',targetId:id,details:input.enabled===true?'enabled':'disabled'});
      })();return {ok:true};
    }
    if(action==='set_chat_moderation'||action==='warn_user'){
      if(!hasRole(admin,'admin'))throw new ModerationError('دسترسی مدیر لازم است.',403);
      if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(id))throw new ModerationError('کاربر پیدا نشد.',404);
      db.transaction(()=>{
        if(action==='set_chat_moderation'){
          if(input.enabled===true)db.prepare('INSERT OR REPLACE INTO chat_moderators VALUES(?,?,?)').run(id,admin.id,new Date().toISOString());
          else db.prepare('DELETE FROM chat_moderators WHERE user_id=?').run(id);
        }else{
          const message=String(input.reason||'').trim();if(!message||message.length>2000)throw new ModerationError('متن اخطار را بنویس.');
          const warningId=randomUUID(),now=new Date().toISOString();
          db.prepare('INSERT INTO user_warnings VALUES(?,?,?,?,?)').run(warningId,id,admin.id,message,now);
          db.prepare('INSERT INTO notifications(id,user_id,type,title,message,is_read,created_at) VALUES(?,?,?,?,?,0,?)').run('warning:'+warningId,id,'warning','اخطار مدیریت',message,now);
        }
        logAdminActivity(db,{adminId:admin.id,action,targetType:'user',targetId:id,details:action==='warn_user'?String(input.reason):input.enabled===true?'granted':'revoked'});
      })();return {ok:true};
    }
    if(action==='review_case'){
      if(!['pending','in_review','resolved','dismissed'].includes(String(input.status)))throw new ModerationError('وضعیت معتبر نیست.');
      if(!db.prepare('SELECT 1 FROM reports WHERE id=?').get(id))throw new ModerationError('پرونده پیدا نشد.',404);
      const note=String(input.notes||'').trim();if(note.length>4000)throw new ModerationError('یادداشت بیش از حد طولانی است.');
      const reply=String(input.reporterMessage||'').trim();if(reply.length>2000)throw new ModerationError('پیام برای گزارش‌دهنده بیش از حد طولانی است.');
      const report=db.prepare('SELECT reporter_id,status,reviewer_message FROM reports WHERE id=?').get(id) as {reporter_id:string|null;status:string;reviewer_message:string|null}|undefined;
      db.transaction(()=>{
        db.prepare('UPDATE reports SET status=?,admin_notes=?,reviewer_message=?,resolved_at=? WHERE id=?').run(String(input.status),note||null,reply||null,['resolved','dismissed'].includes(String(input.status))?new Date().toISOString():null,id);
        if(report?.reporter_id&&['resolved','dismissed'].includes(String(input.status))&&(report.status!==String(input.status)||(report.reviewer_message||'')!==reply)){
          reportOutcomeNotice(db,Number(id),report.reporter_id,input.status as 'resolved'|'dismissed',reply);
        }
        db.prepare('INSERT INTO moderation_case_reviews(report_id,admin_id,reviewed_at) VALUES(?,?,?) ON CONFLICT(report_id) DO UPDATE SET admin_id=excluded.admin_id,reviewed_at=excluded.reviewed_at').run(id,admin.id,new Date().toISOString());
        logAdminActivity(db,{adminId:admin.id,action,targetType:'report',targetId:id,details:String(input.status)});
      })();return {ok:true};
    }
    if(action==='delete_case'){
      if(!hasRole(admin,'admin'))throw new ModerationError('حذف پرونده فقط برای مدیر مجاز است.',403);
      if(input.confirm!==true)throw new ModerationError('تأیید حذف لازم است.');
      purgeCase(db,Number(id));logAdminActivity(db,{adminId:admin.id,action,targetType:'report',targetId:id});return {ok:true};
    }
    if(['ban_user','unban_user','revoke_user_sessions','revoke_session','delete_user_account','set_primary_session','set_session_trusted'].includes(action)){
      if(!hasRole(admin,'admin'))throw new ModerationError('دسترسی مدیر لازم است.',403);
      const target=action==='revoke_session'?'session':'user';
      const sessionId=String(input.sessionId||'');
      const exists=db.prepare(target==='user'?'SELECT 1 FROM users WHERE id=?':'SELECT 1 FROM sessions WHERE id=?').get(id);
      if(!exists)throw new ModerationError('مورد پیدا نشد.',404);
      db.transaction(()=>{
        if(action==='delete_user_account'){
          if(input.confirm!==true)throw new ModerationError('برای حذف حساب تأیید لازم است.');
          ensureDeviceSchema(db);
          db.exec('CREATE TABLE IF NOT EXISTS session_authority (user_id TEXT PRIMARY KEY, session_id TEXT NOT NULL)');
          db.prepare('DELETE FROM session_authority WHERE user_id=?').run(id);
          db.prepare('DELETE FROM device_session_bindings WHERE user_id=?').run(id);
          db.prepare('DELETE FROM account_device_blocks WHERE user_id=?').run(id);
          db.prepare('DELETE FROM notification_events WHERE user_id=?').run(id);
          db.prepare('DELETE FROM notifications WHERE user_id=?').run(id);
          db.prepare('UPDATE device_bans SET active=0,lifted_at=COALESCE(lifted_at,?),lifted_by=? WHERE user_id=? AND active=1').run(new Date().toISOString(),admin.id,id);
          db.prepare('DELETE FROM chat_moderators WHERE user_id=?').run(id);
          db.prepare('DELETE FROM appeal_access WHERE user_id=?').run(id);
      for(const table of ['account_emails','account_email_policies','account_google','email_devices','identity_challenges'])if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(id);
          db.prepare('DELETE FROM users WHERE id=?').run(id);
        }
        if(action==='ban_user'){
          const reason=String(input.reason||'').trim();if(!reason||reason.length>1000)throw new ModerationError('دلیل مسدودسازی را بنویس.');
          liftAccountDeviceBan(db,id,admin.id);
          banAccountWithDevices(db,id,reason,admin.id,'manual');
          db.prepare('INSERT OR REPLACE INTO ban_presentation VALUES(?,?)').run(id,input.showReason===true?1:0);
        }
        if(action==='unban_user')liftAccountDeviceBan(db,id,admin.id);
        if(action==='ban_user'||action==='revoke_user_sessions')db.prepare('DELETE FROM sessions WHERE user_id=?').run(id);
        if(action==='revoke_session')db.prepare('DELETE FROM sessions WHERE id=?').run(id);
        if(action==='set_session_trusted'){
          if(delegatedSession(sessionId))throw new ModerationError('نشست ورود مدیریتی قابل مورداعتمادشدن نیست.',403);
          const session=db.prepare('SELECT id FROM sessions WHERE id=? AND user_id=? AND julianday(expires_at)>julianday(\'now\')').get(sessionId,id);
          if(!session)throw new ModerationError('نشست فعال پیدا نشد.',404);
          db.prepare('UPDATE sessions SET trusted=?,verified_state=? WHERE id=?').run(input.trusted===true?1:0,input.trusted===true?'approved':'approved',sessionId);
          if(input.trusted!==true)db.prepare('DELETE FROM session_authority WHERE user_id=? AND session_id=?').run(id,sessionId);
        }
        if(action==='set_primary_session'){
          const session=db.prepare('SELECT id FROM sessions WHERE id=? AND user_id=? AND julianday(expires_at)>julianday(\'now\')').get(sessionId,id);
          if(!session)throw new ModerationError('نشست فعال پیدا نشد.',404);
          db.prepare("UPDATE sessions SET trusted=1,verified_state='approved' WHERE id=?").run(sessionId);
          setPrimarySession(db,id,sessionId);
        }
        logAdminActivity(db,{adminId:admin.id,action,targetType:target,targetId:id,details:action==='ban_user'?String(input.reason).slice(0,1000):action==='set_primary_session'||action==='set_session_trusted'?sessionId:null});
      })();return {ok:true};
    }
    if(action==='review_device_attempt'){
      if(!hasRole(admin,'admin'))throw new ModerationError('بررسی بن‌ها برای مدیر و مدیر اصلی است.',403);
      const decision=String(input.decision||'');if(!['ban','dismiss'].includes(decision))throw new ModerationError('تصمیم معتبر نیست.');
      const note=String(input.note||'').trim();if(note.length>1000)throw new ModerationError('یادداشت بیش از حد طولانی است.');
      reviewDeviceAttempt(db,id,decision as 'ban'|'dismiss',admin.id,note);
      logAdminActivity(db,{adminId:admin.id,action:decision==='ban'?'confirm_device_ban':'dismiss_device_match',targetType:'device_attempt',targetId:id,details:note||null});
      return {ok:true};
    }
    if(action==='set_national_mode'){
      if(!hasRole(admin,'super_admin'))throw new ModerationError('دسترسی مدیر اصلی لازم است.',403);
      if(typeof input.enabled!=='boolean')throw new ModerationError('وضعیت معتبر نیست.');
      // Audit and the policy transition share the same SQLite transaction.
      identityDb();await withDbTransaction(sqlite=>{setNationalMode(input.enabled as boolean,sqlite);logAdminActivity(sqlite,{adminId:admin.id,action,targetType:'site',targetId:'national-mode',details:JSON.stringify({enabled:input.enabled,previousSettingsRestored:false})});});return {ok:true};
    }
    if(action==='change_password'){
      const old=String(input.currentPassword||''),password=String(input.password||'');
      if(password.length<12||password.length>200)throw new ModerationError('رمز جدید باید بین ۱۲ تا ۲۰۰ کاراکتر باشد.');
      if(!await verifyAdminCredentials(admin.username,old))throw new ModerationError('رمز فعلی صحیح نیست.',403);
      const protectedSession=db.prepare("SELECT id FROM admin_sessions WHERE admin_id=? AND id<>? AND julianday(expires_at)>julianday('now') ORDER BY julianday(created_at),rowid LIMIT 1").get(admin.id,currentSession||'') as {id:string}|undefined;
      if(protectedSession&&!canEndAdminSession(db,admin,protectedSession.id,currentSession))throw new ModerationError('تغییر رمز را از نشست قدیمی مدیر اصلی انجام بده.',403);
      const hash=await hashPassword(password);
      db.transaction(()=>{
        db.prepare('UPDATE admins SET password_hash=? WHERE id=?').run(hash,admin.id);
        db.prepare('DELETE FROM admin_sessions WHERE admin_id=? AND id!=?').run(admin.id,currentSession||'');
        logAdminActivity(db,{adminId:admin.id,action,targetType:'admin',targetId:admin.id});
      })();return {ok:true};
    }
    if(action==='disable_admin'||action==='enable_admin'){
      if(!hasRole(admin,'super_admin'))throw new ModerationError('دسترسی مدیر اصلی لازم است.',403);
      const target=db.prepare('SELECT role FROM admins WHERE id=?').get(id) as {role:string}|undefined;
      if(!target)throw new ModerationError('مدیر پیدا نشد.',404);
      if(id===admin.id||target.role==='super_admin')throw new ModerationError('دسترسی مدیر اصلی از این بخش تغییر نمی‌کند.',403);
      db.transaction(()=>{db.prepare('UPDATE admins SET disabled_at=? WHERE id=?').run(action==='disable_admin'?new Date().toISOString():null,id);db.prepare('DELETE FROM admin_sessions WHERE admin_id=?').run(id);logAdminActivity(db,{adminId:admin.id,action,targetType:'admin',targetId:id});})();return {ok:true};
    }
    if(action==='create_admin'){
      if(!hasRole(admin,'super_admin'))throw new ModerationError('دسترسی مدیر اصلی لازم است.',403);
      const username=String(input.username||'').trim(),email=String(input.email||'').trim(),password=String(input.password||''),role=String(input.role||'moderator');
      if(!/^[a-zA-Z0-9_]{3,40}$/.test(username)||!email.includes('@')||email.length>200||password.length<12||password.length>200||!['admin','moderator'].includes(role))throw new ModerationError('اطلاعات مدیر جدید معتبر نیست.');
      const hash=await hashPassword(password),newId=randomUUID();
      db.prepare('INSERT INTO admins(id,username,email,password_hash,role,created_by_admin_id) VALUES(?,?,?,?,?,?)').run(newId,username,email,hash,role,admin.id);
      logAdminActivity(db,{adminId:admin.id,action,targetType:'admin',targetId:newId});return {ok:true};
    }
    throw new ModerationError('عملیات معتبر نیست.');
  }finally{db.close();}
}
