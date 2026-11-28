/** One ordering rule for the sidebar, channel workspace and welcome demo. */
export function orderChats<T extends { id: string; kind: string; memberCount: number; lastMessageAt: string; isSavedMessages?: boolean; isAdminSupport?:boolean; supportCustomerId?:string }>(
  chats: readonly T[], pinnedIds: readonly string[], section: "chats" | "channels" = "chats"
): T[] {
  const pinned = new Set(pinnedIds);
  const saved = (chat: T) => chat.isSavedMessages === true;
  const timestamp = (chat: T) => Date.parse(chat.lastMessageAt) || 0;
  return chats.filter(chat => section === "channels" ? chat.kind === "channel" : chat.kind !== "channel").sort((a, b) => {
    const support=Number(Boolean(b.isAdminSupport&&!b.supportCustomerId))-Number(Boolean(a.isAdminSupport&&!a.supportCustomerId));if(support)return support;
    const pin = Number(pinned.has(b.id)) - Number(pinned.has(a.id));
    if (pin) return pin;
    const personal = Number(saved(b)) - Number(saved(a));
    return personal || timestamp(b) - timestamp(a) || a.id.localeCompare(b.id);
  });
}
