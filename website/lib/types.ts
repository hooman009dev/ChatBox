export type ChatKind = "direct" | "group" | "channel";
export type MessageKind = "text" | "image" | "video" | "file" | "voice";
export type MessageReference = { start:number; length:number; text:string; userId:string; kind:'mention'|'contact'; username:string; displayName:string; avatarUrl:string };
export type SecurityNotification = { id:string; status:'pending'|'approved'|'denied'|'expired'; informationOnly:boolean; created_at:string; device_name:string; browser:string; ip_address:string; approx_location:string; code?:string; codeIssuedAt?:string|null; codeExpiresAt?:string|null };
export type AppNotification = { groupInviteId?:string;groupTitle?:string; reportState?:string; muted?:boolean; id:string; kind:string; is_read:number; created_at:string; title?:string; message?:string; preview?:string; type?:string; related_report_id?:number|null; requestId?:string; chatId?:string; messageId?:string; actor?:{id:string;username:string;displayName:string;avatarUrl:string}; alert?:SecurityNotification };
export type PresenceMode = "online" | "busy" | "away" | "offline";
export type VisibilityAudience = "everyone" | "friends" | "selected" | "nobody";
export type NewLoginVerificationMode = "allow_ask_trusted" | "block_until_approved" | "allow_alert_only";

export interface ChannelAdminPermissions {
  canPost: boolean;
  canInvite: boolean;
  canKick: boolean;
  canBan: boolean;
  canDeleteMessages: boolean;
}

export interface StoredChannelAdmin extends ChannelAdminPermissions {
  chatId: string;
  userId: string;
  createdAt: string;
}

export interface StoredChannelBan {
  chatId: string;
  userId: string;
  bannedByUserId: string;
  createdAt: string;
}

export interface PrivacySettings {
  groupInvites: "everyone" | "friends" | "nobody";
  messageForwarding: "everyone" | "friends" | "nobody";
  onlineStatusVisibility: VisibilityAudience;
  profileVisibility: VisibilityAudience;
  onlineStatusSelectedUserIds: string[];
  profileVisibilitySelectedUserIds: string[];
  newLoginVerificationMode: NewLoginVerificationMode;
  screenProtectionEnabled: boolean;
}

export interface StoredUser {
  id: string;
  username: string;
  usernameLower: string;
  displayName: string;
  avatarUrl?: string;
  phone?: string;
  bio?: string;
  discoverableByLinkOnly?: boolean;
  presenceMode?: PresenceMode;
  manualOfflineAt?: string;
  lastSeenAt?: string;
  profileLinkToken?: string;
  privacySettings?: PrivacySettings;
  accountDeletionRequestedAt?: string;
  accountDeletionDeletesAt?: string;
  passwordHash: string;
  createdAt: string;
}

export interface StoredSession {
  id: string;
  userId: string;
  tokenHash: string;
  mobileAccessTokenHash?: string;
  mobileAccessExpiresAt?: string;
  mobileRefreshTokenHash?: string;
  mobileRefreshExpiresAt?: string;
  createdAt: string;
  lastSeenAt?: string;
  expiresAt: string;
  deviceName?: string;
  browser?: string;
  ipAddress?: string;
  approxLocation?: string;
  trusted?: boolean;
  verifiedState?: "pending" | "approved" | "denied";
}

export interface StoredLoginAlert {
  id: string;
  userId: string;
  trustedSessionId: string;
  newSessionId: string;
  status: "pending" | "approved" | "denied" | "expired";
  createdAt: string;
  resolvedAt?: string;
  codeHash?: string;
  codeIssuedAt?: string;
  codeExpiresAt?: string;
  deviceName?: string;
  browser?: string;
  ipAddress?: string;
  approxLocation?: string;
  loginTime?: string;
}

export interface StoredBlockRelation {
  id: string;
  userId: string;
  blockedUserId: string;
  createdAt: string;
}

export interface StoredFriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: "pending" | "accepted" | "declined" | "ignored" | "expired";
  createdAt: string;
  updatedAt: string;
}

export interface StoredChat {
  id: string;
  kind: ChatKind;
  title: string;
  avatarUrl?: string;
  ownerId: string;
  memberIds: string[];
  createdAt: string;
  directPairKey?: string;
  channelId?: string;
  channelIdLower?: string;
  channelLinkToken?: string;
  isPrivate?: boolean;
  showAdminNames?: boolean;
  allowMemberMessages?: boolean;
  allowMemberReactions?: boolean;
  allowMemberLinkCopy?: boolean;
}

export interface StoredMessage {
  editedAt?: string;
  albumId?: string;
  albumIndex?: number;
  id: string;
  chatId: string;
  senderId: string;
  kind: MessageKind;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  storageFileName?: string;
  mimeType?: string;
  previewStorageFileName?: string;
  previewMimeType?: string;
  previewWidth?: number;
  previewHeight?: number;
  durationSec?: number;
  waveform?: number[];
  seenByUserIds?: string[];
  reactions?: StoredMessageReaction[];
  deletedForUserIds?: string[];
  forwardedFromUserId?: string;
  forwardedFromMessageId?: string;
  createdAt: string;
}

export interface StoredMessageReaction {
  emoji: string;
  userId: string;
}

export interface StoredCallIceCandidate {
  id: string;
  userId: string;
  candidate: string;
  createdAt: string;
}

export interface StoredCallSignal {
  id: string;
  fromUserId: string;
  toUserId: string;
  type: "offer" | "answer" | "candidate" | "leave";
  payload: string;
  createdAt: string;
}

export interface CallHistoryItem {
  outcome?:import('./call-history').CallOutcome;
  id:string; chatId:string; initiatorId:string; mediaIntent?:'audio'|'video';
  status:'ringing'|'active'|'ended'; createdAt:string; updatedAt:string;
  answeredAt?:string; connectedAt?:string; endedByUserId?:string;
}

export interface StoredCallSession {
  answeredAt?:string; connectedAt?:string;
  id: string;
  chatId: string;
  initiatorId: string;
  mediaIntent?: "audio" | "video";
  participants?: string[];
  signals?: StoredCallSignal[];
  offerSdp?: string;
  answerSdp?: string;
  iceCandidates: StoredCallIceCandidate[];
  status: "ringing" | "active" | "ended";
  createdAt: string;
  updatedAt: string;
  endedByUserId?: string;
}

export interface DatabaseShape {
  users: StoredUser[];
  sessions: StoredSession[];
  loginAlerts: StoredLoginAlert[];
  blockedUsers: StoredBlockRelation[];
  friendRequests: StoredFriendRequest[];
  chats: StoredChat[];
  channelAdmins: StoredChannelAdmin[];
  channelBans: StoredChannelBan[];
  messages: StoredMessage[];
  calls: StoredCallSession[];
}

export interface PublicUser {
  premium?:boolean;profileLocked?:boolean;
  chatModeration?:boolean;
  sessionCapabilities?:{isPrimary:boolean;trusted:boolean;approved:boolean;canManageSecurity:boolean;canReportDevices:boolean;canGrantTrust:boolean};
  initialTheme?: string;
  themeSession?: {id:string;theme:string};
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  discoverableByLinkOnly?: boolean;
  presenceMode?: PresenceMode;
  manualOfflineAt?: string;
  lastSeenAt?: string;
  profileLinkToken?: string;
  profileLink?: string;
  privacySettings?: PrivacySettings;
  accountDeletionRequestedAt?: string;
  accountDeletionDeletesAt?: string;
  canBeInvitedToGroup?: boolean;
  createdAt: string;
}

export interface FriendRequestView {
  id: string;
  status: "pending" | "accepted" | "declined" | "ignored" | "expired";
  createdAt: string;
  expiresAt: string;
  fromUser: PublicUser;
}

export interface SentFriendRequestView {
  id: string;
  status: "pending" | "accepted" | "declined" | "ignored" | "expired";
  createdAt: string;
  expiresAt: string;
  toUser: PublicUser;
}

export interface ChatListItem {
  isAdminSupport?:boolean;
  supportCustomerId?:string;
  archived?:boolean;
  groupCallEnabled?:boolean;
  canManageGroup?: boolean;
  peerPremium?:boolean;
  isSavedMessages?: boolean;
  mutedUntil?: string | null;
  id: string;
  kind: ChatKind;
  title: string;
  avatarUrl?: string;
  memberCount: number;
  unreadCount?: number;
  channelId?: string;
  channelLink?: string;
  isPrivate?: boolean;
  showAdminNames?: boolean;
  allowMemberMessages?: boolean;
  allowMemberReactions?: boolean;
  allowMemberLinkCopy?: boolean;
  canPostToChannel?: boolean;
  canReactToChannel?: boolean;
  canInviteToChannel?: boolean;
  canKickFromChannel?: boolean;
  canBanFromChannel?: boolean;
  canDeleteChannelMessages?: boolean;
  canManageChannel?: boolean;
  channelOwnerId?:string;
  canCopyChannelLink?: boolean;
  peerUsername?: string;
  peerUserId?: string;
  isFriend?: boolean;
  incomingFriendRequestId?: string;
  friendRequestCooldownUntil?: string;
  blockedByMe?: boolean;
  blockedMe?: boolean;
  screenProtectionEnabled?: boolean;
  hasMessages?: boolean;
  lastMessageId?: string;
  lastMessageSenderId?: string;
  lastMessagePreview: string;
  lastMessageAt: string;
}

export interface MessageView {
  legacyReply?:boolean;
  replyTo?:{messageId:string;author:string;preview:string;deleted?:boolean};
  isDeliveredToOther?: boolean;
  isReadByMe?: boolean;
  replyAlbum?:boolean;
  callSummary?:CallHistoryItem;
  editedAt?: string;
  references?: MessageReference[];
  albumId?: string;
  albumIndex?: number;
  id: string;
  chatId: string;
  senderId: string;
  senderDisplayName: string;
  senderUsername: string;
  senderAvatarUrl?: string;
  kind: MessageKind;
  text?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  mimeType?: string;
  previewUrl?: string;
  previewMimeType?: string;
  previewWidth?: number;
  previewHeight?: number;
  durationSec?: number;
  waveform?: number[];
  forwardedFromUserId?: string;
  forwardedFromDisplayName?: string;
  forwardedFromUsername?: string;
  forwardedFromAvatarUrl?: string;
  isMine: boolean;
  seenByCount: number;
  isSeenByOther: boolean;
  reactions: MessageReactionView[];
  createdAt: string;
}

export interface MessagePageInfo {
  oldestCursor: string;
  newestCursor: string;
  hasOlder: boolean;
  hasNewer: boolean;
}

export interface MessageReactionView {
  emoji: string;
  count: number;
  reactedByMe: boolean;
  reactors: MessageReactionActorView[];
}

export interface MessageReactionActorView {
  userId: string;
  displayName: string;
  avatarUrl?: string;
}

export interface PublicChannel {
  inviteCooldowns?:Record<string,string>;
  description?:string;
  id: string;
  title: string;
  avatarUrl?: string;
  ownerId: string;
  memberCount: number;
  channelId?: string;
  channelLink?: string;
  isPrivate: boolean;
  showAdminNames: boolean;
  allowMemberMessages: boolean;
  allowMemberReactions: boolean;
  allowMemberLinkCopy: boolean;
  isMember: boolean;
  isOwner: boolean;
  isBanned: boolean;
  canJoin: boolean;
  canOpen: boolean;
  canManage: boolean;
  canPost: boolean;
  canInvite: boolean;
  canKick: boolean;
  canBan: boolean;
  canDeleteMessages: boolean;
  canCopyLink: boolean;
  members?: PublicUser[];
  admins?: Array<PublicUser & { permissions?: ChannelAdminPermissions }>;
  bannedUsers?: PublicUser[];
}

export interface CallSessionView {
  answeredAt?:string; connectedAt?:string;
  id: string;
  chatId: string;
  initiatorId: string;
  mediaIntent?: "audio" | "video";
  participants?: string[];
  signals?: StoredCallSignal[];
  offerSdp?: string;
  answerSdp?: string;
  iceCandidates: StoredCallIceCandidate[];
  status: "ringing" | "active" | "ended";
  createdAt: string;
  updatedAt: string;
  endedByUserId?: string;
}

/** Private account fields: only /api/me may serialize this extension. */
export type AccountIdentity={
  adminDelegated?: boolean;email:string;emailVerified:boolean;emailLoginPolicy:'always'|'new_device'|'never';nationalMode:boolean;requiresEmail:boolean;emailReplacementSuggested?:boolean;googleLinked:boolean};
export type SelfUser=PublicUser & {identity?:AccountIdentity};
