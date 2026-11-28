import type {getDbConnection} from './db';
export function reportOutcomeNotice(db:ReturnType<typeof getDbConnection>,reportId:number,userId:string,status:'resolved'|'dismissed',reply:string){
 const accepted=status==='resolved';
 const id=`report:${reportId}`;
 db.prepare('DELETE FROM notifications WHERE user_id=? AND related_report_id=? AND id<>?').run(userId,reportId,id);
 db.prepare('DELETE FROM notification_dismissals WHERE user_id=? AND notification_id=?').run(userId,id);
 db.prepare('INSERT INTO notifications(id,user_id,type,title,message,related_report_id,is_read,created_at) VALUES(?,?,?,?,?,?,0,?) ON CONFLICT(id) DO UPDATE SET type=excluded.type,title=excluded.title,message=excluded.message,is_read=0,created_at=excluded.created_at').run(
   id,userId,accepted?'report_accepted':'report_rejected',accepted?'گزارشت تأیید شد':'نتیجهٔ بررسی گزارشت',
   reply||(accepted?'گزارشت بررسی شد و تخلف تأیید شد. تیم پشتیبانی اقدامات لازم رو انجام می‌ده؛ ممنون که کمک کردی فضای چت‌باکس امن‌تر بمونه.':'گزارشت بررسی شد، اما با اطلاعات فعلی نتونستیم تخلف رو تأیید کنیم. اگه جزئیات یا مدرک تازه‌ای داری، می‌تونی دوباره گزارش بدی.'),reportId,new Date().toISOString());
}
