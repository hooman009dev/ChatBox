import type {CallHistoryItem} from './types';
export type CallOutcome='ringing'|'connecting'|'ongoing'|'successful'|'unanswered'|'declined'|'cancelled'|'failed';
export function callOutcome(call:CallHistoryItem):CallOutcome {
 if(call.status==='ringing')return 'ringing';
 if(call.status==='active')return call.connectedAt?'ongoing':'connecting';
 if(call.connectedAt)return 'successful';
 if(call.answeredAt)return 'failed';
 if(call.endedByUserId)return call.endedByUserId===call.initiatorId?'cancelled':'declined';
 return 'unanswered';
}
export function callOutcomeLabel(outcome:CallOutcome,fa:boolean){const labels:Record<CallOutcome,[string,string]>={ringing:['در حال زنگ خوردن','Ringing'],connecting:['در حال اتصال','Connecting'],ongoing:['در حال تماس','Ongoing call'],successful:['تماس موفق','Successful call'],unanswered:['بی‌پاسخ','Unanswered call'],declined:['تماس ردشده','Declined call'],cancelled:['تماس لغوشده','Cancelled call'],failed:['اتصال ناموفق','Connection failed']};return labels[outcome][fa?0:1];}
export function callDuration(seconds:number,fa:boolean){seconds=Math.max(0,Math.floor(seconds));const n=(value:number)=>value.toLocaleString(fa?'fa-IR':'en-US');const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),rest=seconds%60;const parts=[hours? n(hours)+(fa?' ساعت':' hr'):'',minutes?n(minutes)+(fa?' دقیقه':' min'):'',rest||!seconds?n(rest)+(fa?' ثانیه':' sec'):''].filter(Boolean);return parts.join(fa?' و ':' ');}
