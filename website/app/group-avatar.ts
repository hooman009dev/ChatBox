export function groupAvatarSource(id: string, avatarUrl?: string | null) {
 if (avatarUrl?.startsWith("/uploads/group-avatars/")) {
   const revision = avatarUrl.slice(avatarUrl.lastIndexOf("/") + 1);
   return `/api/chats/group/${encodeURIComponent(id)}/avatar?v=${encodeURIComponent(revision)}`;
 }
 if (avatarUrl) return avatarUrl;
 const presets = ['studio','trail','stage','orbit','club'];
 let hash = 0;
 for (const char of id) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
 return `/avatars/groups/${presets[(hash >>> 0) % presets.length]}.webp`;
}
