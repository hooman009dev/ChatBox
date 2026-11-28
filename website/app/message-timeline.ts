import type { MessageView } from "../lib/types";
type Timed = { id: string; createdAt: string };
export function pendingTextMessage(upload: Timed & { chatId: string; caption: string }, sender: { id: string; displayName: string; username: string; avatarUrl?: string }): MessageView {
  return { id: upload.id, createdAt: upload.createdAt, chatId: upload.chatId, text: upload.caption, kind: "text", isMine: true,
    senderId: sender.id, senderDisplayName: sender.displayName, senderUsername: sender.username, senderAvatarUrl: sender.avatarUrl,
    seenByCount: 0, isSeenByOther: false, reactions: [] };
}
export function localDayKey(iso: string) {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

/** A single keyed timeline covers pending and acknowledged messages, including day chips. */
export function buildMessageTimeline<M extends Timed, P extends Timed>(messages: M[], pending: P[], label: (iso: string) => string) {
  type Row = { type: "date"; key: string; label: string } | { type: "message"; m: M } | { type: "pending"; upload: P };
  const confirmed = new Set(messages.map(message => message.id));
  const items = [
    ...messages.map(m => ({ type: "message" as const, m, id: m.id, createdAt: m.createdAt })),
    ...pending.filter(upload => !confirmed.has(upload.id)).map(upload => ({ type: "pending" as const, upload, id: upload.id, createdAt: upload.createdAt }))
  ].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id));
  const result: Row[] = [];
  let previousDay = "";
  for (const item of items) {
    const day = localDayKey(item.createdAt);
    if (day !== previousDay) { result.push({ type: "date", key: day, label: label(item.createdAt) }); previousDay = day; }
    result.push(item);
  }
  return result;
}

/** The avatar belongs to the last visible message in each consecutive sender run. */
export function messageAvatarEnds(rows:{type:string;m?:{id:string;senderId:string;chatId:string;callSummary?:unknown}}[],hidden:ReadonlySet<string>=new Set()){
 const result=new Set<string>();let last:{id:string;senderId:string;chatId:string}|null=null;
 for(const row of rows){
  const message=row.type==='message'?row.m:undefined;
  if(message&&hidden.has(message.id))continue;
  if(!message||message.callSummary){if(last)result.add(last.id);last=null;continue;}
  if(last&&(last.senderId!==message.senderId||last.chatId!==message.chatId))result.add(last.id);
  last=message;
 }
 if(last)result.add(last.id);return result;
}
