/** Membership can shrink after account deletion; it is not a chat identity. */
export function isSavedMessages(chat: {kind: string; directPairKey?: string; ownerId: string}, userId: string) {
  return chat.kind === "direct" && chat.ownerId === userId && chat.directPairKey === `${userId}:${userId}`;
}
