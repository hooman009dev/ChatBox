import type {AppNotification} from '@/lib/types';
const translations:Record<string,string>={
 'گزارشت به تیم پشتیبانی رسید. توضیحات و مدارکی که فرستادی بررسی می‌شن و نتیجه رو همین‌جا در اعلان‌ها بهت می‌گیم.':'Your report is with our support team. We’ll review your details and evidence and send the result here in Notifications.',
 'گزارشت بررسی شد و تخلف تأیید شد. تیم پشتیبانی اقدامات لازم رو انجام می‌ده؛ ممنون که کمک کردی فضای کپ‌تاک امن‌تر بمونه.':'We reviewed your report and confirmed a violation. Support will take the appropriate action. Thank you for helping keep CupTalk safer.',
 'گزارشت بررسی شد، اما با اطلاعات فعلی نتونستیم تخلف رو تأیید کنیم. اگه جزئیات یا مدرک تازه‌ای داری، می‌تونی دوباره گزارش بدی.':'We reviewed your report but could not confirm a violation with the available information. You can send a new report if you have more details or evidence.',
};
export function reportCopy(n:AppNotification,fa:boolean){return {
 title:n.kind!=='report'?n.title:fa?n.title:n.reportState==='accepted'?'Your report was accepted':n.reportState==='rejected'?'Your report was reviewed':n.type==='report_response'?'Response to your report':'Report received',
 message:fa?n.message:translations[n.message||'']||n.message,
};}
