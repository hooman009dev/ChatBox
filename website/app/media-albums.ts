import type { MessageView } from "../lib/types";
/** Only explicit album metadata groups media; consecutive unrelated sends stay separate. */
export function groupMediaAlbums(messages: MessageView[]) {
  const groups = new Map<string, MessageView[]>();
  for (const message of messages) {
    if (!message.albumId || !["image", "video"].includes(message.kind)) continue;
    const key = `${message.chatId}:${message.senderId}:${message.albumId}`;
    const group = groups.get(key) ?? [];
    group.push(message); groups.set(key, group);
  }
  const byLeader = new Map<string, MessageView[]>(), hidden = new Set<string>();
  for (const group of groups.values()) {
    group.sort((a,b) => (a.albumIndex ?? 0) - (b.albumIndex ?? 0) || a.id.localeCompare(b.id));
    byLeader.set(group[0].id, group);
    for (const message of group.slice(1)) hidden.add(message.id);
  }
  return {byLeader, hidden};
}

export function mediaGroupFor(messages:MessageView[],message:MessageView):MessageView[]{
  if(!message.albumId)return [message];
  return messages.filter(item=>item.albumId===message.albumId&&item.chatId===message.chatId&&item.senderId===message.senderId&&(item.kind==='image'||item.kind==='video')).sort((a,b)=>(a.albumIndex??0)-(b.albumIndex??0)||a.id.localeCompare(b.id));
}
export function expandSelectedAlbums(messages:MessageView[],ids:string[]){
  const expanded=new Set(ids.filter(id=>!id.startsWith("call:")));
  for(const id of ids){const message=messages.find(item=>item.id===id);if(message?.albumId)for(const item of mediaGroupFor(messages,message))expanded.add(item.id);}
  return [...expanded];
}
