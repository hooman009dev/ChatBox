import {messageWebLinks} from "../app/message-links";
import {splitTextWithCodeBlocks} from "../app/message-code";
import {musicExtensions} from "./music-attachment";
import {adminSupportThread,assertAdminSupportAccess,maskSupportStaff,isSupportStaffMessage} from './admin-support';
import {recordReply,replyMetadata,validateReply,editedReplyBody} from './message-replies';
import {assertPermanentEmail,assertSelectableUsername} from './identity-policy';
import {recordConversationRead,privatelyRead,conversationDb} from './conversation-privacy';
import {sendGroupInvitations} from './group-invitations';
import {groupCallEnabled,assertGroupCallEnabled} from './group-call-policy';
import {callOutcome} from './call-history';
import {identityDb,authPolicy,normalizeEmail,emailAccount,emailOwner,saveEmail,knownEmailDevice,rememberEmailDevice,digest,rateLimit} from './identity-store';
import {issueChallenge} from './identity-challenges';
import {userFeatures,requirePremiumCall} from './user-features';
import {channelInviteCooldowns,claimChannelInvite,finishChannelInvite} from './channel-invites';
import {channelDescription,channelAction,channelAvatarUrl} from './channel-management';
import {hasChatModeration,logChatOverride,suspendedAccount} from './support-service';
import {enforceDeviceReturn,attachRegisteredDevice,bindDeviceSession,type DeviceContext} from './device-ban-service';
import { initialAppearance } from "@/lib/initial-appearance";
import { isSavedMessages } from "./saved-messages";
import {recordModerationDeletion} from "@/lib/moderation-service";
import {isArchiveFile} from "@/lib/upload-policy";
import {assertUploadAllowed} from "./upload-access";
import {chatMuteMap} from './chat-preferences';
import { recordMessageEvents, messageReferences } from "@/lib/notification-service";
import { compressVideo, ffmpegPath } from "@/lib/video-compression";
import { promises as fs, statSync } from "fs";
import path from "path";
import { randomBytes, randomUUID } from "crypto";
import { spawn } from "child_process";
import { decryptStoredText, encryptStoredText, getDbConnection, readDb, withDbWrite, withDbTransaction } from "@/lib/db";
import { cleanupDueAccountDeletions, isAccountDeletionPending } from "@/lib/account-deletion-service";
import {
  assertPasswordOrThrow,
  assertUsernameOrThrow,
  createSession,
  getApprovalRecipientSessionId,
  hashSessionTokenForLookup,
  hashPassword,
  normalizeUsername,
  pruneExpiredSessions,
  publicUser,
  verifyPassword
} from "@/lib/auth";
import { assertLoginApprovalCodeRateLimit, createLoginApprovalCode, persistVisibleLoginApprovalCode, recordLoginApprovalCodeIssue } from "@/lib/login-code-service";
import { pruneOldLoginAlerts } from "@/lib/login-alert-maintenance";
import type { CallHistoryItem, CallSessionView, ChannelAdminPermissions, ChatListItem, ChatKind, FriendRequestView, MessagePageInfo, MessageReactionView, MessageView, NewLoginVerificationMode, PrivacySettings, PublicChannel, PublicUser, SentFriendRequestView, StoredCallSession, StoredChat, StoredMessage, StoredMessageReaction } from "@/lib/types";

export const UPLOAD_ROOT = path.join(process.cwd(), "public", "uploads");
const AVATAR_ROOT = path.join(UPLOAD_ROOT, "avatars");
const GROUP_AVATAR_ROOT = path.join(UPLOAD_ROOT, "group-avatars");
const MAX_CALL_CANDIDATES = 400;
const GROUP_INVITE_MUTUAL_MESSAGE_THRESHOLD = 5;
const FRIEND_REQUEST_TTL_MS = 20 * 60 * 1000;
const MASKED_FALLBACK_DISPLAY_NAME = "User";
const MASKED_FALLBACK_USERNAME = "@user";
const CHANNEL_ID_RE = /^[a-zA-Z0-9_]{3,32}$/;
const CHANNEL_LINK_TOKEN_RE = /^cc_[a-z0-9]+$/i;
const DEFAULT_CHANNEL_ADMIN_PERMISSIONS: ChannelAdminPermissions = {
  canPost: true,
  canInvite: true,
  canKick: false,
  canBan: false,
  canDeleteMessages: false
};

function asDisplayName(input: string, fallbackUsername: string): string {
  const value = input.trim();
  if (!value) return fallbackUsername;
  return value.slice(0, 64);
}

function messagePreview(msg: StoredMessage) {
  if (msg.kind === "text") return msg.text ?? "";
  if (msg.kind === "image") return "Photo";
  if (msg.kind === "video") return "Video";
  if (msg.kind === "voice") return "Voice message";
  return msg.fileName ? `File: ${msg.fileName}` : "File";
}

function sanitizeWaveform(input: unknown): number[] {
  if (!Array.isArray(input)) return [];
  return input
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item))
    .map((item) => Math.max(0, Math.min(1, item)))
    .slice(0, 96);
}

function parseWaveformJson(value: string | null | undefined): number[] {
  if (!value) return [];
  try {
    return sanitizeWaveform(JSON.parse(value));
  } catch {
    return [];
  }
}

function ensureMember(chatMemberIds: string[], userId: string) {
  if (!chatMemberIds.includes(userId)) {
    throw new Error("Access denied.");
  }
}

function areUsersBlocked(db: Awaited<ReturnType<typeof readDb>>, userAId: string, userBId: string) {
  return db.blockedUsers.some(
    (row) =>
      (row.userId === userAId && row.blockedUserId === userBId) ||
      (row.userId === userBId && row.blockedUserId === userAId)
  );
}

function acceptedFriendIdsForUser(db: Awaited<ReturnType<typeof readDb>>, userId: string) {
  const out = new Set<string>();
  for (const rel of db.friendRequests) {
    if (rel.status !== "accepted") continue;
    if (rel.fromUserId === userId) out.add(rel.toUserId);
    if (rel.toUserId === userId) out.add(rel.fromUserId);
  }
  return out;
}

function friendRequestExpiresAt(req: { createdAt: string }) {
  return new Date(new Date(req.createdAt).getTime() + FRIEND_REQUEST_TTL_MS).toISOString();
}

function friendRequestCoolingDown(req: { createdAt: string }, now = Date.now()) {
  return new Date(req.createdAt).getTime() + FRIEND_REQUEST_TTL_MS > now;
}

function hasExpiredPendingFriendRequests(db: Awaited<ReturnType<typeof readDb>>, now = Date.now()) {
  return db.friendRequests.some(
    (req) => req.status === "pending" && !friendRequestCoolingDown(req, now)
  );
}

function expirePendingFriendRequests(db: Awaited<ReturnType<typeof readDb>>, now = Date.now()) {
  const nowIso = new Date(now).toISOString();
  for (const req of db.friendRequests) {
    if (req.status === "pending" && !friendRequestCoolingDown(req, now)) {
      req.status = "expired";
      req.updatedAt = nowIso;
    }
  }
}

async function readDbWithFreshFriendRequests(now = Date.now()) {
  let db = await readDb();
  if (hasExpiredPendingFriendRequests(db, now)) {
    db = await withDbWrite((state) => {
      expirePendingFriendRequests(state, now);
      return state;
    });
  }
  return db;
}

function getDirectPeerId(chat: { kind: ChatKind; memberIds: string[] }, userId: string) {
  if (chat.kind !== "direct") return null;
  return chat.memberIds.find((id) => id !== userId) ?? null;
}

function hasMutualDirectMessageHistory(
  db: Awaited<ReturnType<typeof readDb>>,
  userAId: string,
  userBId: string,
  minMessages = GROUP_INVITE_MUTUAL_MESSAGE_THRESHOLD
) {
  if (userAId === userBId) return true;
  const directChatIds = new Set(
    db.chats
      .filter((chat) => chat.kind === "direct" && chat.memberIds.includes(userAId) && chat.memberIds.includes(userBId))
      .map((chat) => chat.id)
  );
  if (directChatIds.size === 0) return false;

  let fromA = 0;
  let fromB = 0;
  for (const msg of db.messages) {
    if (!directChatIds.has(msg.chatId)) continue;
    if (msg.senderId === userAId) fromA += 1;
    if (msg.senderId === userBId) fromB += 1;
    if (fromA >= minMessages && fromB >= minMessages) return true;
  }
  return false;
}

function chatTitle(kind: ChatKind, title: string, fallback: string) {
  if (kind === "direct") return title || fallback;
  return title || "Untitled";
}

function safeFileName(input: string) {
  return input.replace(/[^a-zA-Z0-9_.-]/g, "_");
}

function makeProfileLinkToken() {
  return `cbx_${randomBytes(6).toString("hex")}`;
}

function makeChannelLinkToken() {
  return `cc_${randomBytes(9).toString("hex")}`;
}

function normalizeChannelId(input: string) {
  return input.trim().replace(/^#+/, "");
}

function channelIdCandidateFromTitle(input: string) {
  return input
    .trim()
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32) || `channel_${randomBytes(2).toString("hex")}`;
}

function assertChannelIdOrThrow(input: string) {
  const channelId = normalizeChannelId(input);
  if (!CHANNEL_ID_RE.test(channelId)) {
    throw new Error("Channel ID must be 3-32 letters, numbers, or underscores.");
  }
  return channelId;
}

function channelLinkFromToken(token?: string) {
  const clean = (token ?? "").trim().toLowerCase();
  return clean ? `/c/${clean}` : "";
}

function extractChannelLinkToken(input: string) {
  const raw = input.trim();
  if (!raw) return "";
  const direct = raw.match(/(?:^|\/c\/|chatbox:\/\/channel\/)(cc_[a-z0-9]+)/i)?.[1] ?? "";
  return direct.toLowerCase();
}

function coerceChannelAdminPermissions(input?: Partial<ChannelAdminPermissions> | null): ChannelAdminPermissions {
  return {
    canPost: input?.canPost ?? DEFAULT_CHANNEL_ADMIN_PERMISSIONS.canPost,
    canInvite: input?.canInvite ?? DEFAULT_CHANNEL_ADMIN_PERMISSIONS.canInvite,
    canKick: input?.canKick ?? DEFAULT_CHANNEL_ADMIN_PERMISSIONS.canKick,
    canBan: input?.canBan ?? DEFAULT_CHANNEL_ADMIN_PERMISSIONS.canBan,
    canDeleteMessages: input?.canDeleteMessages ?? DEFAULT_CHANNEL_ADMIN_PERMISSIONS.canDeleteMessages
  };
}

function extractProfileLinkToken(input: string) {
  const raw = input.trim();
  if (!raw) return "";
  const direct = raw.match(/(?:^|\/u\/|chatbox:\/\/user\/)(cbx_[a-z0-9]+)/i)?.[1] ?? "";
  return direct.toLowerCase();
}

function ensureProfileLinkToken(user: { profileLinkToken?: string }) {
  const current = (user.profileLinkToken ?? "").trim().toLowerCase();
  if (/^cbx_[a-z0-9]+$/.test(current)) {
    user.profileLinkToken = current;
    return current;
  }
  const created = makeProfileLinkToken();
  user.profileLinkToken = created;
  return created;
}

type PreparedMessageMedia = {
  fileName: string;
  storageFileName: string;
  fileUrl: string;
  mimeType: string;
  previewStorageFileName?: string;
  previewMimeType?: string;
  previewWidth?: number;
  previewHeight?: number;
  kind: StoredMessage["kind"];
  durationSec?: number;
  waveform?: number[];
};

function storagePathForChatFile(chatId: string, storageFileName: string) {
  return path.join(UPLOAD_ROOT, chatId, path.basename(storageFileName));
}

function defaultPrivacySettings(): PrivacySettings {
  return {
    groupInvites: "friends",
    messageForwarding: "everyone",
    onlineStatusVisibility: "everyone",
    profileVisibility: "everyone",
    onlineStatusSelectedUserIds: [],
    profileVisibilitySelectedUserIds: [],
    newLoginVerificationMode: "allow_ask_trusted",
    screenProtectionEnabled: false
  };
}

function normalizePrivacySettings(input?: Partial<PrivacySettings> | null, prev?: PrivacySettings): PrivacySettings {
  const base = prev ?? defaultPrivacySettings();
  const next = { ...base, ...(input ?? {}) };
  const groupInvites = next.groupInvites === "everyone" || next.groupInvites === "nobody" ? next.groupInvites : "friends";
  const messageForwarding = next.messageForwarding === "friends" || next.messageForwarding === "nobody" ? next.messageForwarding : "everyone";
  const onlineStatusVisibility = next.onlineStatusVisibility === "friends" || next.onlineStatusVisibility === "selected" ? next.onlineStatusVisibility : "everyone";
  const profileVisibility = next.profileVisibility === "friends" || next.profileVisibility === "selected" || next.profileVisibility === "nobody" ? next.profileVisibility : "everyone";
  const newLoginVerificationMode: NewLoginVerificationMode =
    next.newLoginVerificationMode === "block_until_approved" || next.newLoginVerificationMode === "allow_alert_only"
      ? next.newLoginVerificationMode
      : "allow_ask_trusted";
  const screenProtectionEnabled = Boolean(next.screenProtectionEnabled);
  return {
    groupInvites,
    messageForwarding,
    onlineStatusVisibility,
    profileVisibility,
    onlineStatusSelectedUserIds: Array.isArray(next.onlineStatusSelectedUserIds) ? Array.from(new Set(next.onlineStatusSelectedUserIds.filter(Boolean))) : [],
    profileVisibilitySelectedUserIds: Array.isArray(next.profileVisibilitySelectedUserIds) ? Array.from(new Set(next.profileVisibilitySelectedUserIds.filter(Boolean))) : [],
    newLoginVerificationMode,
    screenProtectionEnabled
  };
}

function canUserBeAddedToGroupBy(db: Awaited<ReturnType<typeof readDb>>, targetUserId: string, actorUserId: string): boolean {
  if (targetUserId === actorUserId) return true;
  const target = db.users.find((u) => u.id === targetUserId);
  const settings = normalizePrivacySettings(target?.privacySettings);
  if (settings.groupInvites === "nobody") return false;
  const targetFriendIds = acceptedFriendIdsForUser(db, targetUserId);
  const isFriend = targetFriendIds.has(actorUserId);
  if (settings.groupInvites === "friends") {
    return isFriend;
  }
  return hasMutualDirectMessageHistory(db, actorUserId, targetUserId);
}

function canUserAppearInGroupInviteSearch(
  db: Awaited<ReturnType<typeof readDb>>,
  targetUserId: string,
  actorUserId: string,
  excludeChatId?: string
) {
  if (targetUserId === actorUserId) return false;
  if (areUsersBlocked(db, actorUserId, targetUserId)) return false;
  // This search also supplies consent invitations; auto-add is checked separately.
  if (excludeChatId) {
    const chat = db.chats.find((item) => item.id === excludeChatId);
    if (chat?.memberIds.includes(actorUserId) && chat.memberIds.includes(targetUserId)) return false;
  }
  return true;
}

function canForwardFromUserToTarget(
  db: Awaited<ReturnType<typeof readDb>>,
  sourceOwnerUserId: string,
  targetUserId: string
): boolean {
  const sourceUser = db.users.find((u) => u.id === sourceOwnerUserId);
  const settings = normalizePrivacySettings(sourceUser?.privacySettings);
  if (settings.messageForwarding === "nobody") return false;
  if (sourceOwnerUserId === targetUserId) return true;
  if (settings.messageForwarding === "friends") {
    const sourceFriendIds = acceptedFriendIdsForUser(db, sourceOwnerUserId);
    return sourceFriendIds.has(targetUserId);
  }
  return true;
}

function canViewerSeeProfileOf(
  db: Awaited<ReturnType<typeof readDb>>,
  ownerUserId: string,
  viewerUserId: string
): boolean {
  if(userFeatures(ownerUserId).profileLocked)return false;
  if (ownerUserId === viewerUserId) return true;
  const owner = db.users.find((u) => u.id === ownerUserId);
  const settings = normalizePrivacySettings(owner?.privacySettings);
  if (settings.profileVisibility === "nobody") return false;
  if (settings.profileVisibility === "everyone") return true;
  if (settings.profileVisibility === "friends") {
    const ownerFriendIds = acceptedFriendIdsForUser(db, ownerUserId);
    return ownerFriendIds.has(viewerUserId);
  }
  return settings.profileVisibilitySelectedUserIds.includes(viewerUserId);
}

export async function canViewerAccessProfile(ownerUserId: string, viewerUserId: string): Promise<boolean> {
  const db = await readDb();
  return canViewerSeeProfileOf(db, ownerUserId, viewerUserId);
}

function toPublicUserForViewer(
  db: Awaited<ReturnType<typeof readDb>>,
  owner: Parameters<typeof publicUser>[0],
  viewerUserId: string
): PublicUser {
  const base = publicUser(owner);
  if (canViewerSeeProfileOf(db, owner.id, viewerUserId)) return base;
  return {
    ...base,
    displayName: base.username || MASKED_FALLBACK_DISPLAY_NAME,
    bio: "",
    avatarUrl: "",
    profileLink: "",
    profileLinkToken: ""
  };
}

function previewPathForChatFile(chatId: string, previewStorageFileName: string) {
  return path.join(UPLOAD_ROOT, chatId, path.basename(previewStorageFileName));
}

async function cleanupPreparedMessageMedia(chatId: string, media: PreparedMessageMedia | null) {
  if (!media) return;
  const mediaPath = storagePathForChatFile(chatId, media.storageFileName);
  try {
    await fs.unlink(mediaPath);
  } catch {
    // Ignore cleanup failures.
  }
  if (media.previewStorageFileName) {
    const previewPath = previewPathForChatFile(chatId, media.previewStorageFileName);
    try {
      await fs.unlink(previewPath);
    } catch {
      // Ignore cleanup failures.
    }
  }
}

async function prepareMessageMedia(input: {
  chatId: string;
  messageId: string;
  file: File;
  isVoice?: boolean;
  forceFile?: boolean;
  originalQuality?: boolean;
  durationSec?: number;
  waveform?: number[];
}): Promise<PreparedMessageMedia> {

  const safeName = safeFileName(input.file.name || `upload-${randomBytes(6).toString("hex")}.bin`);
  const uploadDir = path.join(UPLOAD_ROOT, input.chatId);
  await fs.mkdir(uploadDir, { recursive: true });

  const ext = path.extname(safeName);
  const finalName = `${Date.now()}-${randomBytes(5).toString("hex")}${ext || ""}`;
  const filePath = path.join(uploadDir, finalName);
  const arrayBuffer = await input.file.arrayBuffer();
  await fs.writeFile(filePath, Buffer.from(arrayBuffer));

  let storedName = finalName;
  let mimeType = input.file.type || "application/octet-stream";
  let fileName = safeName;
  const isVoice = Boolean(input.isVoice);
  const forceFile = !isVoice && (Boolean(input.forceFile)||isArchiveFile(input.file));
  let kind: StoredMessage["kind"] = forceFile
    ? "file"
    : isVoice
    ? "voice"
    : mimeType.startsWith("image/")
      ? "image"
      : mimeType.startsWith("video/")
        ? "video"
        : "file";
  const durationSec = isVoice && input.durationSec
    ? Math.max(1, Math.round(input.durationSec))
    : undefined;

  if (isVoice) {
    const baseName = safeName.replace(/\.[^.]+$/, "").trim() || "voice";
    fileName = `${baseName}.ogg`;
    if (!input.file.type) {
      const guessed = maybeVoiceMimeFromExt(safeName);
      if (guessed) {
        mimeType = guessed;
      }
    }
    kind = "voice";
  }

  if (kind === "video" && !input.originalQuality) {
    try {
      const optimized = await compressVideo(filePath);
      if (optimized !== filePath) {
        storedName = path.basename(optimized);
        fileName = safeName.replace(/\.[^.]+$/, "") + ".mp4";
        mimeType = "video/mp4";
      }
    } catch(error) { await fs.unlink(filePath).catch(()=>undefined); throw error; }
  }

  const preview = await maybeCreateMediaPreview({
    kind,
    chatId: input.chatId,
    mediaPath: storagePathForChatFile(input.chatId, storedName)
  });

  return {
    fileName,
    storageFileName: storedName,
    fileUrl: `/api/chats/${input.chatId}/messages/${input.messageId}/file`,
    mimeType,
    previewStorageFileName: preview.previewStorageFileName,
    previewMimeType: preview.previewMimeType,
    previewWidth: preview.previewWidth,
    previewHeight: preview.previewHeight,
    kind,
    durationSec,
    waveform: isVoice ? sanitizeWaveform(input.waveform) : undefined
  };
}

function messageFileUrl(msg: StoredMessage): string | undefined {
  if (!msg.fileUrl) return undefined;
  if (msg.fileUrl.startsWith("/api/chats/")) return msg.fileUrl;
  return `/api/chats/${msg.chatId}/messages/${msg.id}/file`;
}

function messagePreviewUrl(msg: StoredMessage): string | undefined {
  if (!msg.previewStorageFileName && !["image","video"].includes(msg.kind)) return undefined;
  return `/api/chats/${msg.chatId}/messages/${msg.id}/preview`;
}

function messageStorageName(msg: StoredMessage): string | null {
  if (msg.storageFileName) return path.basename(msg.storageFileName);
  if (!msg.fileUrl) return null;
  const cleaned = msg.fileUrl.split("?")[0];
  const parts = cleaned.split("/").filter(Boolean);
  if (parts.length < 3 || parts[0] !== "uploads") return null;
  const fileName = decodeURIComponent(parts[parts.length - 1] ?? "");
  if (!fileName) return null;
  return path.basename(fileName);
}

// Uploads are immutable; cache only metadata, never file contents. Bound both age and count.
const messageSizeCache = new Map<string, {size:number; expires:number}>();
function messageFileSize(message: StoredMessage): number | undefined {
  const name = messageStorageName(message);
  if (!name) return undefined;
  const file = messageStoragePath(message.chatId, name);
  const cached = messageSizeCache.get(file);
  if (cached && cached.expires > Date.now()) return cached.size;
  messageSizeCache.delete(file);
  try {
    const stat = statSync(file);
    if (!stat.isFile()) return undefined;
    if (messageSizeCache.size >= 512) messageSizeCache.delete(messageSizeCache.keys().next().value!);
    messageSizeCache.set(file, {size:stat.size, expires:Date.now()+30000});
    return stat.size;
  } catch { return undefined; }
}

function messageStoragePath(chatId: string, storageName: string) {
  return path.join(UPLOAD_ROOT, chatId, path.basename(storageName));
}

function maybeVoiceMimeFromExt(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".m4a") return "audio/mp4";
  if (ext === ".mp4") return "audio/mp4";
  if (ext === ".aac") return "audio/aac";
  if (ext === ".webm") return "audio/webm";
  if (ext === ".ogg" || ext === ".oga") return "audio/ogg";
  if (ext === ".wav") return "audio/wav";
  return "";
}

function runFfmpegConvertToM4a(inputPath: string, outputPath: string): Promise<boolean> {
  const ffmpegBin = ffmpegPath();
  return new Promise((resolve) => {
    const proc = spawn(ffmpegBin, [
      "-y",
      "-i",
      inputPath,
      "-vn",
      "-c:a",
      "aac",
      "-b:a",
      "96k",
      outputPath
    ], { stdio: "ignore" });
    proc.on("error", () => resolve(false));
    proc.on("close", (code) => resolve(code === 0));
  });
}

async function maybeTranscodeVoiceToM4a(filePath: string): Promise<string | null> {
  const ext = path.extname(filePath);
  const outPath = filePath.slice(0, filePath.length - ext.length) + ".m4a";
  if (outPath === filePath) return null;
  const ok = await runFfmpegConvertToM4a(filePath, outPath);
  if (!ok) return null;
  try {
    await fs.unlink(filePath);
  } catch {
    // Ignore cleanup failure, converted output still exists.
  }
  return outPath;
}

function runFfmpegCreateThumbnail(inputPath: string, outputPath: string, isVideo: boolean): Promise<boolean> {
  const ffmpegBin = ffmpegPath();
  const args = ['-hide_banner','-loglevel','error','-nostdin','-y',
    ...(isVideo ? ['-ss','0.15'] : []), '-i',inputPath,'-frames:v','1',
    '-vf',"scale=w='min(160,iw)':h='min(160,ih)':force_original_aspect_ratio=decrease",
    '-threads','1','-q:v','14',outputPath];
  return new Promise((resolve) => {
    const proc = spawn(ffmpegBin, args, { stdio: 'ignore', windowsHide:true });
    const timeout=setTimeout(()=>proc.kill(),15000);
    proc.on('error',()=>{clearTimeout(timeout);resolve(false);});
    proc.on('close',code=>{clearTimeout(timeout);resolve(code===0);});
  });
}

function jpegPreviewDimensions(bytes: Buffer): {previewWidth?:number;previewHeight?:number} {
  for(let i=2;i+8<bytes.length;) {
    if(bytes[i++]!==255) break;
    while(bytes[i]===255)i++;
    const marker=bytes[i++];
    if(marker===0xda||marker===0xd9)break;
    const length=bytes.readUInt16BE(i);
    if(length<2||i+length>bytes.length)break;
    if([0xc0,0xc1,0xc2].includes(marker))return {previewHeight:bytes.readUInt16BE(i+3),previewWidth:bytes.readUInt16BE(i+5)};
    i+=length;
  }
  return {};
}

async function maybeCreateMediaPreview(input: {
  kind: StoredMessage["kind"];
  chatId: string;
  mediaPath: string;
}): Promise<Pick<PreparedMessageMedia, "previewStorageFileName" | "previewMimeType" | "previewWidth" | "previewHeight">> {
  if (input.kind !== "image" && input.kind !== "video") {
    return {};
  }
  const previewStorageFileName = `${Date.now()}-${randomBytes(5).toString("hex")}-preview.jpg`;
  const previewPath = previewPathForChatFile(input.chatId, previewStorageFileName);
  const ok = await runFfmpegCreateThumbnail(input.mediaPath, previewPath, input.kind === "video");
  if (!ok) {
    await fs.unlink(previewPath).catch(()=>undefined);
    return {};
  }
  try {
    const stat = await fs.stat(previewPath);
    if (stat.size <= 0 || stat.size > 24*1024) {
      await fs.unlink(previewPath).catch(() => undefined);
      return {};
    }
  } catch {
    return {};
  }
  return {
    previewStorageFileName,
    previewMimeType: "image/jpeg",
    ...jpegPreviewDimensions(await fs.readFile(previewPath))
  };
}

function toMessageView(
  msg: StoredMessage,
  userId: string,
  usersById: Map<string, { displayName: string; username: string; avatarUrl?: string }>,
  chatMemberCount: number
): MessageView {
  const sender = usersById.get(msg.senderId);
  const support=adminSupportThread(msg.chatId);
  const supportSender=support&&support.customer_id===userId&&msg.senderId!==userId;
  if(support&&msg.senderId!==support.customer_id)isSupportStaffMessage(msg.id);
  const supportForward=Boolean(msg.forwardedFromMessageId&&isSupportStaffMessage(msg.forwardedFromMessageId));
  const forwardedFrom = supportForward?{displayName:'Admin',username:'Admin',avatarUrl:'/icons/cuptalk-support.svg'}:msg.forwardedFromUserId ? usersById.get(msg.forwardedFromUserId) : null;
  const seenBy = msg.seenByUserIds ?? [];
  const seenByCount = seenBy.length;
  const isSeenByOther = seenBy.some((id) => id !== msg.senderId);
  const effectiveSeenByOther = chatMemberCount <= 1 ? false : isSeenByOther;
  const reactionBuckets = new Map<string, { userIds: string[]; seen: Set<string> }>();
  for (const r of msg.reactions ?? []) {
    if (!r.emoji || !r.userId) continue;
    const bucket = reactionBuckets.get(r.emoji) ?? { userIds: [], seen: new Set<string>() };
    if (!bucket.seen.has(r.userId)) {
      bucket.seen.add(r.userId);
      bucket.userIds.push(r.userId);
    }
    reactionBuckets.set(r.emoji, bucket);
  }
  const reactions: MessageReactionView[] = Array.from(reactionBuckets.entries()).map(([emoji, bucket]) => {
    const reactors = bucket.userIds.map((id,index) => {
      const user = usersById.get(id);
      return {
        userId: support&&support.customer_id===userId&&id!==userId?`admin-support-reaction:${msg.id}:${index}`:id,
        displayName: user?.displayName ?? "User",
        avatarUrl: user?.avatarUrl ?? ""
      };
    });
    return {
      emoji,
      count: bucket.userIds.length,
      reactedByMe: bucket.seen.has(userId),
      reactors
    };
  });
  return {
    ...replyMetadata(msg.id,userId,msg.chatId,usersById),
    id: msg.id,
    chatId: msg.chatId,
    senderId: supportSender?"admin-support":msg.senderId,
    senderDisplayName: supportSender?"Admin":sender?.displayName ?? "Unknown",
    references: messageReferences(msg.id, userId, msg.text ?? ""),
    editedAt: msg.editedAt,
    senderUsername: supportSender?"Admin":sender?.username ?? "@unknown",
    senderAvatarUrl: supportSender?"/icons/cuptalk-support.svg":sender?.avatarUrl ?? "",
    kind: msg.kind,
    albumId: msg.albumId,
    albumIndex: msg.albumIndex,
    text: msg.text,
    fileUrl: messageFileUrl(msg),
    fileName: msg.fileName,
    fileSize: messageFileSize(msg),
    mimeType: msg.mimeType,
    previewUrl: messagePreviewUrl(msg),
    previewMimeType: msg.previewMimeType,
    previewWidth: msg.previewWidth,
    previewHeight: msg.previewHeight,
    durationSec: msg.durationSec,
    waveform: msg.waveform ?? [],
    forwardedFromUserId: supportForward?undefined:msg.forwardedFromUserId,
    forwardedFromDisplayName: forwardedFrom?.displayName ?? "",
    forwardedFromUsername: forwardedFrom?.username ?? "",
    forwardedFromAvatarUrl: forwardedFrom?.avatarUrl ?? "",
    isMine: msg.senderId === userId,
    isReadByMe: seenBy.includes(userId) || privatelyRead(msg.id,userId),
    isDeliveredToOther: msg.senderId===userId && (effectiveSeenByOther || Boolean(getDbConnection().prepare('SELECT 1 FROM message_delivery_state WHERE message_id=?').get(msg.id))),
    seenByCount,
    isSeenByOther: effectiveSeenByOther,
    reactions,
    createdAt: msg.createdAt
  };
}

type SqlUserRow = {
  id: string;
  username: string;
  username_lower: string;
  display_name: string;
  avatar_url: string | null;
  phone: string | null;
  bio: string | null;
  discoverable_by_link_only: number;
  presence_mode: "online" | "busy" | "away" | "offline" | null;
  manual_offline_at: string | null;
  profile_link_token: string | null;
  group_invites: "everyone" | "friends" | "nobody" | null;
  message_forwarding: "everyone" | "friends" | "nobody" | null;
  online_status_visibility: "everyone" | "friends" | "selected" | null;
  profile_visibility: "everyone" | "friends" | "selected" | null;
  online_status_selected_user_ids: string | null;
  profile_visibility_selected_user_ids: string | null;
  new_login_verification_mode: NewLoginVerificationMode | null;
  screen_protection_enabled: number | null;
  account_deletion_requested_at: string | null;
  account_deletion_deletes_at: string | null;
  password_hash: string;
  created_at: string;
};

type SqlChatRow = {
  id: string;
  kind: ChatKind;
  title: string;
  avatar_url: string | null;
  owner_id: string;
  created_at: string;
  direct_pair_key: string | null;
  channel_id: string | null;
  channel_id_lower: string | null;
  channel_link_token: string | null;
  channel_private: number | null;
  channel_show_admin_names: number | null;
  channel_allow_member_messages: number | null;
  channel_allow_member_reactions: number | null;
  channel_allow_member_link_copy: number | null;
};

type SqlMessageRow = {
  edited_at: string | null;
  id: string;
  chat_id: string;
  sender_id: string;
  kind: StoredMessage["kind"];
  text_ciphertext: Buffer | null;
  text_iv: Buffer | null;
  text_tag: Buffer | null;
  file_url: string | null;
  file_name_ciphertext: Buffer | null;
  file_name_iv: Buffer | null;
  file_name_tag: Buffer | null;
  storage_file_name: string | null;
  mime_type: string | null;
  preview_storage_file_name: string | null;
  preview_mime_type: string | null;
  preview_width: number | null;
  preview_height: number | null;
  duration_sec: number | null;
  voice_waveform: string | null;
  album_id: string | null;
  album_index: number | null;
  forwarded_from_user_id: string | null;
  forwarded_from_message_id: string | null;
  created_at: string;
};

function placeholders(values: readonly unknown[]) {
  return values.map(() => "?").join(", ");
}

function rowToStoredUser(row: SqlUserRow) {
  return {
    id: row.id,
    username: row.username,
    usernameLower: row.username_lower,
    displayName: row.display_name,
    avatarUrl: row.avatar_url ?? "",
    phone: row.phone ?? "",
    bio: row.bio ?? "",
    discoverableByLinkOnly: row.discoverable_by_link_only === 1,
    presenceMode: row.presence_mode ?? "online",
    manualOfflineAt: row.manual_offline_at ?? undefined,
    profileLinkToken: row.profile_link_token ?? "",
    privacySettings: normalizePrivacySettings({
      groupInvites: row.group_invites ?? undefined,
      messageForwarding: row.message_forwarding ?? undefined,
      onlineStatusVisibility: row.online_status_visibility ?? undefined,
      profileVisibility: row.profile_visibility ?? undefined,
      onlineStatusSelectedUserIds: row.online_status_selected_user_ids ? JSON.parse(row.online_status_selected_user_ids) as string[] : [],
      profileVisibilitySelectedUserIds: row.profile_visibility_selected_user_ids ? JSON.parse(row.profile_visibility_selected_user_ids) as string[] : [],
      newLoginVerificationMode: row.new_login_verification_mode ?? undefined,
      screenProtectionEnabled: row.screen_protection_enabled === 1
    }),
    accountDeletionRequestedAt: row.account_deletion_requested_at ?? undefined,
    accountDeletionDeletesAt: row.account_deletion_deletes_at ?? undefined,
    passwordHash: row.password_hash,
    createdAt: row.created_at
  };
}

function chatFromSqlRow(row: SqlChatRow, memberIds: string[]): StoredChat {
  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    avatarUrl: row.avatar_url ?? undefined,
    ownerId: row.owner_id,
    memberIds,
    createdAt: row.created_at,
    directPairKey: row.direct_pair_key ?? undefined,
    channelId: row.channel_id ?? undefined,
    channelIdLower: row.channel_id_lower ?? undefined,
    channelLinkToken: row.channel_link_token ?? undefined,
    isPrivate: row.channel_private === 1,
    showAdminNames: row.channel_show_admin_names !== 0,
    allowMemberMessages: row.channel_allow_member_messages === 1,
    allowMemberReactions: row.channel_allow_member_reactions !== 0,
    allowMemberLinkCopy: row.channel_allow_member_link_copy !== 0
  };
}

function isBlockedPairSql(db: ReturnType<typeof getDbConnection>, userAId: string, userBId: string) {
  const row = db.prepare(`
    SELECT 1
    FROM block_relations
    WHERE (user_id = ? AND blocked_user_id = ?)
       OR (user_id = ? AND blocked_user_id = ?)
    LIMIT 1
  `).get(userAId, userBId, userBId, userAId) as { 1: number } | undefined;
  return Boolean(row);
}

function getChatMembersSql(db: ReturnType<typeof getDbConnection>, chatId: string) {
  return (db.prepare("SELECT user_id FROM chat_members WHERE chat_id = ? ORDER BY joined_at ASC, rowid ASC").all(chatId) as Array<{ user_id: string }>).map((row) => row.user_id);
}

function getChatSql(db: ReturnType<typeof getDbConnection>, chatId: string) {
  const row = db.prepare("SELECT * FROM chats WHERE id = ? LIMIT 1").get(chatId) as SqlChatRow | undefined;
  if (!row) return null;
  return chatFromSqlRow(row, getChatMembersSql(db, chatId));
}

function getChannelAdminsSql(db: ReturnType<typeof getDbConnection>, chatId: string) {
  return db.prepare(`
    SELECT chat_id, user_id, can_post, can_invite, can_kick, can_ban, can_delete_messages, created_at
    FROM channel_admins
    WHERE chat_id = ?
    ORDER BY created_at ASC
  `).all(chatId) as Array<{
    chat_id: string;
    user_id: string;
    can_post: number;
    can_invite: number;
    can_kick: number;
    can_ban: number;
    can_delete_messages: number;
    created_at: string;
  }>;
}

function channelAdminPermissionsFromSql(row?: ReturnType<typeof getChannelAdminsSql>[number] | null): ChannelAdminPermissions | null {
  if (!row) return null;
  return {
    canPost: row.can_post === 1,
    canInvite: row.can_invite === 1,
    canKick: row.can_kick === 1,
    canBan: row.can_ban === 1,
    canDeleteMessages: row.can_delete_messages === 1
  };
}

function getChannelAdminPermissionsSql(db: ReturnType<typeof getDbConnection>, chatId: string, userId: string): ChannelAdminPermissions | null {
  const row = db.prepare(`
    SELECT chat_id, user_id, can_post, can_invite, can_kick, can_ban, can_delete_messages, created_at
    FROM channel_admins
    WHERE chat_id = ? AND user_id = ?
    LIMIT 1
  `).get(chatId, userId) as ReturnType<typeof getChannelAdminsSql>[number] | undefined;
  return channelAdminPermissionsFromSql(row);
}

function getChannelBannedUserIdsSql(db: ReturnType<typeof getDbConnection>, chatId: string) {
  return new Set(
    (db.prepare("SELECT user_id FROM channel_bans WHERE chat_id = ?").all(chatId) as Array<{ user_id: string }>)
      .map((row) => row.user_id)
  );
}

function isChannelBannedSql(db: ReturnType<typeof getDbConnection>, chatId: string, userId: string) {
  const row = db.prepare("SELECT 1 FROM channel_bans WHERE chat_id = ? AND user_id = ? LIMIT 1").get(chatId, userId) as { 1: number } | undefined;
  return Boolean(row);
}

function isChannelOwner(chat: StoredChat, userId: string) {
  return chat.kind === "channel" && chat.ownerId === userId;
}

function isChannelAdminOrOwnerSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (isChannelOwner(chat, userId)) return true;
  return Boolean(getChannelAdminPermissionsSql(db, chat.id, userId));
}

function canPostToChannelSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return true;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  const admin = getChannelAdminPermissionsSql(db, chat.id, userId);
  if (admin?.canPost) return true;
  return Boolean(chat.allowMemberMessages);
}

function canReactInChannelState(db: Awaited<ReturnType<typeof readDb>>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return true;
  if (chat.ownerId === userId || hasChatModeration(userId)) return true;
  const admin = db.channelAdmins.find((row) => row.chatId === chat.id && row.userId === userId);
  if (admin) return true;
  return chat.allowMemberReactions !== false;
}

function canReactInChannelSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return true;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  if (getChannelAdminPermissionsSql(db, chat.id, userId)) return true;
  return chat.allowMemberReactions !== false;
}

function canDeleteChannelMessageSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return false;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  return Boolean(getChannelAdminPermissionsSql(db, chat.id, userId)?.canDeleteMessages);
}

function canInviteToChannelSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return false;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  return Boolean(getChannelAdminPermissionsSql(db, chat.id, userId)?.canInvite);
}

function canKickFromChannelSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return false;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  return Boolean(getChannelAdminPermissionsSql(db, chat.id, userId)?.canKick);
}

function canBanFromChannelSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return false;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  return Boolean(getChannelAdminPermissionsSql(db, chat.id, userId)?.canBan);
}

function canCopyChannelLinkSql(db: ReturnType<typeof getDbConnection>, chat: StoredChat, userId: string) {
  if (chat.kind !== "channel") return false;
  if (chat.ownerId === userId || hasChatModeration(userId,db)) return true;
  if (getChannelAdminPermissionsSql(db, chat.id, userId)?.canInvite) return true;
  return chat.memberIds.includes(userId) && chat.allowMemberLinkCopy !== false;
}

function loadUserViewMap(
  db: ReturnType<typeof getDbConnection>,
  userIds: string[],
  viewerUserId: string,
  privacyDb: Awaited<ReturnType<typeof readDb>>
) {
  if (!userIds.length) return new Map<string, { displayName: string; username: string; avatarUrl?: string }>();
  const rows = db.prepare(`SELECT * FROM users WHERE id IN (${placeholders(userIds)})`).all(...userIds) as SqlUserRow[];
  return new Map(rows.map((row) => {
    const user = rowToStoredUser(row);
    const projected = toPublicUserForViewer(privacyDb, user, viewerUserId);
    return [
      user.id,
      {
        displayName: projected.displayName?.trim() || projected.username?.trim() || MASKED_FALLBACK_DISPLAY_NAME,
        username: projected.username?.trim() || MASKED_FALLBACK_USERNAME,
        avatarUrl: projected.avatarUrl || ""
      }
    ];
  }));
}

// A damaged message field must not hide every other message or attachment.
// The encrypted row remains untouched; write snapshots still fail closed.
function displayMessageField(ciphertext?:Buffer|null,iv?:Buffer|null,tag?:Buffer|null,fallback='[Message could not be displayed]') {
 try{return decryptStoredText(ciphertext,iv,tag);}catch(error){if(error instanceof Error&&/authenticate data|authentication tag|initialization vector|bad decrypt/i.test(error.message))return fallback;throw error;}
}
function hydrateMessagesFromRows(db: ReturnType<typeof getDbConnection>, rows: SqlMessageRow[]) {
  if (!rows.length) return [] as StoredMessage[];
  const messageIds = rows.map((row) => row.id);
  const messageIdSql = placeholders(messageIds);
  const reactionsRows = db.prepare(`SELECT message_id, user_id, emoji FROM message_reactions WHERE message_id IN (${messageIdSql})`).all(...messageIds) as Array<{ message_id: string; user_id: string; emoji: string }>;
  const seenRows = db.prepare(`SELECT message_id, user_id FROM message_seen WHERE message_id IN (${messageIdSql})`).all(...messageIds) as Array<{ message_id: string; user_id: string }>;
  const deletionRows = db.prepare(`SELECT message_id, user_id FROM message_deletions WHERE message_id IN (${messageIdSql})`).all(...messageIds) as Array<{ message_id: string; user_id: string }>;
  const reactionsById = new Map<string, StoredMessageReaction[]>();
  const seenById = new Map<string, string[]>();
  const deletedById = new Map<string, string[]>();
  for (const row of reactionsRows) {
    const list = reactionsById.get(row.message_id) ?? [];
    list.push({ emoji: row.emoji, userId: row.user_id });
    reactionsById.set(row.message_id, list);
  }
  for (const row of seenRows) {
    const list = seenById.get(row.message_id) ?? [];
    list.push(row.user_id);
    seenById.set(row.message_id, list);
  }
  for (const row of deletionRows) {
    const list = deletedById.get(row.message_id) ?? [];
    list.push(row.user_id);
    deletedById.set(row.message_id, list);
  }
  return rows.map((row) => ({
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    kind: row.kind,
    text: displayMessageField(row.text_ciphertext, row.text_iv, row.text_tag),
    editedAt: row.edited_at ?? undefined,
    fileUrl: row.file_url ?? undefined,
    fileName: displayMessageField(row.file_name_ciphertext, row.file_name_iv, row.file_name_tag,'Attachment'),
    storageFileName: row.storage_file_name ?? undefined,
    mimeType: row.mime_type ?? undefined,
    previewStorageFileName: row.preview_storage_file_name ?? undefined,
    previewMimeType: row.preview_mime_type ?? undefined,
    previewWidth: row.preview_width ?? undefined,
    previewHeight: row.preview_height ?? undefined,
    durationSec: row.duration_sec ?? undefined,
    waveform: parseWaveformJson(row.voice_waveform),
    albumId: row.album_id ?? undefined,
    albumIndex: row.album_index ?? undefined,
    seenByUserIds: seenById.get(row.id) ?? [],
    reactions: reactionsById.get(row.id) ?? [],
    deletedForUserIds: deletedById.get(row.id) ?? [],
    forwardedFromUserId: row.forwarded_from_user_id ?? undefined,
    forwardedFromMessageId: row.forwarded_from_message_id ?? undefined,
    createdAt: row.created_at
  }));
}

export async function registerAccount(input: {
  deviceContext?: DeviceContext;
  username: string;
  password: string;
  email?: string;
  emailVerified?: boolean;
  verifiedPasswordHash?: string;
  grantEpoch?: number;
  googleSubject?: string;
  displayName?: string;
  previousInitialTheme?: string;
  sessionMeta?: {
    deviceName?: string;
    browser?: string;
    ipAddress?: string;
    approxLocation?: string;
  };
}): Promise<{ user: PublicUser; token: string; sessionId:string }> {
  const username = assertUsernameOrThrow(input.username);
  const email=normalizeEmail(input.email);assertPermanentEmail(email);assertSelectableUsername(username);identityDb();
  if(!authPolicy().national&&!input.emailVerified)throw Error('Email verification is required before registration.');
  if(!input.verifiedPasswordHash)assertPasswordOrThrow(input.password);
  if(emailOwner(email))throw Error('This email is already associated with an account.');
  const db = getDbConnection();
  const taken = db.prepare("SELECT id FROM users WHERE username_lower = ? LIMIT 1").get(username) as { id: string } | undefined;
  if (taken) throw new Error("Username is already taken.");
  enforceDeviceReturn(input.deviceContext,username);
  const passwordHash = input.verifiedPasswordHash || await hashPassword(input.password);
  const now = new Date().toISOString();
  const created = {
    id: randomUUID(),
    username,
    usernameLower: username,
    displayName: asDisplayName(input.displayName ?? "", username),
    avatarUrl: "",
    phone: "",
    bio: "",
    discoverableByLinkOnly: false,
    presenceMode: "online" as const,
    manualOfflineAt: undefined,
    profileLinkToken: makeProfileLinkToken(),
    privacySettings: defaultPrivacySettings(),
    accountDeletionRequestedAt: undefined,
    accountDeletionDeletesAt: undefined,
    passwordHash,
    createdAt: now
  };
  const savedChatId = randomUUID();
  await withDbTransaction(() => {
    if(input.grantEpoch!==undefined&&authPolicy().epoch!==input.grantEpoch)throw Error('Sign-in policy changed. Start again.');
    if(!authPolicy().national&&!input.emailVerified)throw Error('Email verification is required.');
    db.prepare(`
      INSERT INTO users (id, username, username_lower, display_name, avatar_url, phone, bio, discoverable_by_link_only, presence_mode, manual_offline_at, profile_link_token, group_invites, message_forwarding, online_status_visibility, profile_visibility, online_status_selected_user_ids, profile_visibility_selected_user_ids, new_login_verification_mode, screen_protection_enabled, password_hash, created_at)
      VALUES (?, ?, ?, ?, '', ?, ?, 0, 'online', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      created.id,
      created.username,
      created.usernameLower,
      created.displayName,
      created.phone,
      created.bio,
      created.profileLinkToken,
      created.privacySettings.groupInvites,
      created.privacySettings.messageForwarding,
      created.privacySettings.onlineStatusVisibility,
      created.privacySettings.profileVisibility,
      JSON.stringify(created.privacySettings.onlineStatusSelectedUserIds),
      JSON.stringify(created.privacySettings.profileVisibilitySelectedUserIds),
      created.privacySettings.newLoginVerificationMode,
      created.privacySettings.screenProtectionEnabled ? 1 : 0,
      created.passwordHash,
      created.createdAt
    );
    db.prepare(`
      INSERT INTO chats (id, kind, title, avatar_url, owner_id, created_at, direct_pair_key)
      VALUES (?, 'direct', 'Saved Messages', '', ?, ?, ?)
    `).run(savedChatId, created.id, now, `${created.id}:${created.id}`);
    db.prepare("INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)").run(savedChatId, created.id);
    saveEmail(created.id,email,Boolean(input.emailVerified));
    if(input.googleSubject)db.prepare('INSERT INTO account_google(subject,user_id) VALUES(?,?)').run(input.googleSubject,created.id);
  });
  attachRegisteredDevice(input.deviceContext,created.id,created.username);
  const session = await createSession(created.id, {
    ...input.sessionMeta,
    authMethod:input.googleSubject?"google":"email_code",
    trusted: true,
    verifiedState: "approved"
  });
  bindDeviceSession(session.sessionId,created.id,input.deviceContext);
  const appearance=initialAppearance(created.id,undefined,input.previousInitialTheme);
  return { user: {...publicUser({...created,avatarUrl:appearance.avatarUrl}),initialTheme:appearance.initialTheme}, token: session.token, sessionId:session.sessionId };
}

export async function loginAccount(input: {
  deviceContext?: DeviceContext;
  username: string;
  password: string;
  identityProof?: {userId:string;passwordHash:string;google?:boolean};
  emailProof?: boolean;
  sessionMeta?: {
    deviceName?: string;
    browser?: string;
    ipAddress?: string;
    approxLocation?: string;
  };
}): Promise<
  | { user: PublicUser; token: string; sessionId:string }
  | Awaited<ReturnType<typeof issueChallenge>>
  | { verificationRequired: true; challengeToken: string; expiresAt: string; resendAvailableAt: string }
> {
  identityDb();
  const identifier=input.username.trim().replace(/^@+/,'');
  const owner=identifier.includes('@')?emailOwner(normalizeEmail(identifier)):undefined;
  const username=owner?(getDbConnection().prepare('SELECT username_lower FROM users WHERE id=?').get(owner.user_id) as {username_lower:string})?.username_lower:identifier.includes('@')?'':assertUsernameOrThrow(identifier);
  const db = getDbConnection();
  cleanupDueAccountDeletions();
  const row = db.prepare("SELECT * FROM users WHERE username_lower = ? LIMIT 1").get(username) as SqlUserRow | undefined;
  const user = row ? rowToStoredUser(row) : null;
  if (!user) throw new Error("Invalid username or password.");
  const proof=input.identityProof;
  if(!proof){rateLimit('password-account-ip:'+digest(username)+':'+(input.sessionMeta?.ipAddress||'unknown'),20);rateLimit('password-global-ip:'+(input.sessionMeta?.ipAddress||'unknown'),100);}
  const ok = proof ? proof.userId===user.id && proof.passwordHash===user.passwordHash : await verifyPassword(input.password, user.passwordHash);
  if (!ok) throw new Error("Invalid username or password.");
  try{enforceDeviceReturn(input.deviceContext,user.username,user.id);}catch(error){suspendedAccount(user.id);throw error;}
  suspendedAccount(user.id);
  const email=emailAccount(user.id),national=authPolicy().national;
  if(!national&&email?.verified_at&&!input.emailProof&&!proof?.google&&(email.login_policy==='always'||email.login_policy==='new_device'&&(!input.deviceContext||!knownEmailDevice(user.id,input.deviceContext.token)))){
    return issueChallenge({purpose:'login',userId:user.id,email:email.email,ip:input.sessionMeta?.ipAddress||'unknown',payload:{passwordHash:user.passwordHash,deviceHash:input.deviceContext?digest(input.deviceContext.token):'',epoch:authPolicy().epoch}});
  }
  pruneExpiredSessions();
  const trustedSessionId = getApprovalRecipientSessionId(user.id);
  const loginMode = normalizePrivacySettings(user.privacySettings).newLoginVerificationMode;
  const requiresVerification = Boolean(trustedSessionId) && loginMode !== "allow_alert_only";
  if (trustedSessionId && loginMode === "block_until_approved") {
    assertLoginApprovalCodeRateLimit(user.id);
  }
  const session = await createSession(user.id, {
    ...input.sessionMeta,
    authMethod:proof?.google?"google":input.emailProof?"email_code":"password",
    trusted: !trustedSessionId,
    verifiedState: requiresVerification ? "pending" : "approved",
    expectedPasswordHash:user.passwordHash
  });
  if(input.deviceContext&&(input.emailProof||proof?.google))rememberEmailDevice(user.id,input.deviceContext.token);
  bindDeviceSession(session.sessionId,user.id,input.deviceContext);
  if (trustedSessionId) {
    const alertId = randomUUID();
    const alertCreatedAt = new Date().toISOString();
    const codeMeta = loginMode === "block_until_approved"
      ? createLoginApprovalCode(alertId, hashSessionTokenForLookup(session.token))
      : null;
    db.prepare(`
      INSERT INTO login_alerts (
        id, user_id, trusted_session_id, new_session_id, status, created_at,
        code_hash, code_issued_at, code_expires_at,
        device_name, browser, ip_address, approx_location, login_time
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      alertId,
      user.id,
      trustedSessionId,
      session.sessionId,
      // An already-approved alert with no resolution timestamp is informational.
      // Human approvals always set resolved_at; no new schema or pending approval is needed.
      loginMode === "allow_alert_only" ? "approved" : "pending",
      alertCreatedAt,
      codeMeta?.codeHash ?? null,
      codeMeta?.codeIssuedAt ?? null,
      codeMeta?.codeExpiresAt ?? null,
      input.sessionMeta?.deviceName || "Unknown Device",
      input.sessionMeta?.browser || "Unknown Browser",
      input.sessionMeta?.ipAddress || "Unknown IP",
      input.sessionMeta?.approxLocation || "Unknown",
      alertCreatedAt
    );
    pruneOldLoginAlerts(user.id);
    if (codeMeta) {
      recordLoginApprovalCodeIssue(user.id, alertId, codeMeta.codeIssuedAt);
      persistVisibleLoginApprovalCode(alertId, codeMeta.code, codeMeta.codeExpiresAt);
    }
    if (codeMeta) {
      return {
        verificationRequired: true,
        challengeToken: session.token,
        expiresAt: codeMeta.codeExpiresAt,
        resendAvailableAt: codeMeta.resendAvailableAt
      };
    }
  }
  return { user: publicUser(user), token: session.token, sessionId:session.sessionId };
}

function cleanBio(input: string): string {
  const normalized = input.trim();
  if (!normalized) return "";
  return normalized.slice(0, 180);
}

function avatarExtFromMime(mime: string) {
  const clean = mime.toLowerCase();
  if (clean.includes("png")) return ".png";
  if (clean.includes("webp")) return ".webp";
  if (clean.includes("gif")) return ".gif";
  return ".jpg";
}

function isLikelyImageFile(fileName: string) {
  const ext = path.extname(fileName || "").toLowerCase();
  return [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".svg", ".heic", ".heif", ".avif"].includes(ext);
}

function avatarPathFromUrl(url?: string) {
  if (!url || !url.startsWith("/uploads/avatars/")) return null;
  const name = path.basename(url);
  return path.join(AVATAR_ROOT, name);
}

function groupAvatarPathFromUrl(url?: string) {
  if (!url || !url.startsWith("/uploads/group-avatars/")) return null;
  const name = path.basename(url);
  return path.join(GROUP_AVATAR_ROOT, name);
}

function userAvatarApiUrl(user: { id: string; avatarUrl?: string }) {
  if (!user.avatarUrl) return "";
  if (user.avatarUrl.startsWith("/uploads/avatars/")) {
    return `/api/users/${user.id}/avatar?v=${encodeURIComponent(path.basename(user.avatarUrl))}`;
  }
  return user.avatarUrl;
}

export async function updateProfile(input: {
  userId: string;
  displayName?: string;
  bio?: string;
  username?: string;
  avatarUrl?: string | null;
  discoverableByLinkOnly?: boolean;
  presenceMode?: "online" | "busy" | "away" | "offline";
  privacySettings?: Partial<PrivacySettings>;
  regenerateProfileLink?: boolean;
}): Promise<PublicUser> {
  let updatedId = "";
  await withDbWrite(async (db) => {
    const user = db.users.find((u) => u.id === input.userId);
    if (!user) throw new Error("User not found.");
    if(userFeatures(input.userId).profileLocked&&(input.avatarUrl!==undefined||input.regenerateProfileLink||input.privacySettings?.profileVisibility&&input.privacySettings.profileVisibility!=='nobody'))throw Error('Profile visibility is locked by an administrator.');
    if (input.regenerateProfileLink) {
      user.profileLinkToken = makeProfileLinkToken();
    } else {
      ensureProfileLinkToken(user);
    }

    if (typeof input.username === "string") {
      const normalized = assertUsernameOrThrow(input.username);
      if(normalized!==user.usernameLower)assertSelectableUsername(normalized);
      const taken = db.users.some((u) => u.id !== user.id && u.usernameLower === normalized);
      if (taken) throw new Error("Username is already taken.");
      user.username = normalized;
      user.usernameLower = normalized;
      if (!user.displayName.trim()) {
        user.displayName = normalized;
      }
    }

    if (typeof input.displayName === "string") {
      user.displayName = asDisplayName(input.displayName, user.username);
    }
    if (typeof input.bio === "string") {
      user.bio = cleanBio(input.bio);
    }
    if (typeof input.discoverableByLinkOnly === "boolean") {
      user.discoverableByLinkOnly = input.discoverableByLinkOnly;
    }
    if (input.presenceMode && ["online", "busy", "away", "offline"].includes(input.presenceMode)) {
      if (input.presenceMode === "online") {
        // "online" means auto/default: clear manual override.
        user.presenceMode = "online";
        user.manualOfflineAt = undefined;
      } else if (input.presenceMode === "offline") {
        user.presenceMode = "offline";
        user.manualOfflineAt = new Date().toISOString();
      } else {
        user.presenceMode = input.presenceMode;
        user.manualOfflineAt = undefined;
      }
    }
    if (input.privacySettings) {
      user.privacySettings = normalizePrivacySettings(input.privacySettings, user.privacySettings);
    } else if (!user.privacySettings) {
      user.privacySettings = defaultPrivacySettings();
    }
    if (input.avatarUrl === null) {
      user.avatarUrl = undefined;
    } else if (typeof input.avatarUrl === "string") {
      user.avatarUrl = input.avatarUrl;
    }
    updatedId = user.id;
  });

  const db = await readDb();
  const user = db.users.find((u) => u.id === updatedId);
  if (!user) throw new Error("Unable to update profile.");
  return publicUser(user);
}

export async function uploadProfileAvatar(input: {
  userId: string;
  file: File;
}): Promise<PublicUser> {
  if(userFeatures(input.userId).profileLocked)throw Error('Profile visibility is locked by an administrator.');
  const mime = (input.file.type || "").toLowerCase();
  const imageByMime = mime.startsWith("image/");
  const imageByExt = isLikelyImageFile(input.file.name || "");
  if (!imageByMime && !imageByExt) {
    throw new Error("Avatar file must be an image.");
  }
  const maxBytes = 8 * 1024 * 1024;
  if (input.file.size > maxBytes) {
    throw new Error("Avatar is too large. Max size is 8MB.");
  }

  await fs.mkdir(AVATAR_ROOT, { recursive: true });
  const ext = imageByMime ? avatarExtFromMime(mime) : path.extname(input.file.name || "").toLowerCase() || ".jpg";
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}${ext}`;
  const filePath = path.join(AVATAR_ROOT, name);
  const buffer = Buffer.from(await input.file.arrayBuffer());
  await fs.writeFile(filePath, buffer);

  const db = await readDb();
  const me = db.users.find((u) => u.id === input.userId);
  const prev = me?.avatarUrl;
  const avatarUrl = `/uploads/avatars/${name}`;
  const user = await updateProfile({ userId: input.userId, avatarUrl });
  const prevPath = avatarPathFromUrl(prev);
  if (prevPath) {
    try {
      await fs.unlink(prevPath);
    } catch {
      // Ignore missing old avatar.
    }
  }
  return user;
}

export async function removeProfileAvatar(userId: string): Promise<PublicUser> {
  const db = await readDb();
  const me = db.users.find((u) => u.id === userId);
  const prevPath = avatarPathFromUrl(me?.avatarUrl);
  const user = await updateProfile({ userId, avatarUrl: null });
  if (prevPath) {
    try {
      await fs.unlink(prevPath);
    } catch {
      // Ignore missing avatar on disk.
    }
  }
  return user;
}

function bigramDiceSimilarity(a: string, b: string): number {
  const left = a.trim().toLowerCase();
  const right = b.trim().toLowerCase();
  if (!left || !right) return 0;
  if (left === right) return 1;

  const leftBigrams: string[] = [];
  const rightBigrams: string[] = [];
  for (let i = 0; i < left.length - 1; i += 1) leftBigrams.push(left.slice(i, i + 2));
  for (let i = 0; i < right.length - 1; i += 1) rightBigrams.push(right.slice(i, i + 2));
  if (!leftBigrams.length || !rightBigrams.length) {
    return left[0] === right[0] ? 0.6 : 0;
  }

  const rightCounts = new Map<string, number>();
  for (const gram of rightBigrams) {
    rightCounts.set(gram, (rightCounts.get(gram) ?? 0) + 1);
  }

  let overlap = 0;
  for (const gram of leftBigrams) {
    const count = rightCounts.get(gram) ?? 0;
    if (count > 0) {
      overlap += 1;
      rightCounts.set(gram, count - 1);
    }
  }
  return (2 * overlap) / (leftBigrams.length + rightBigrams.length);
}

export async function searchUsers(currentUserId: string, query: string, options?: {
  groupInviteOnly?: boolean;
  excludeChatId?: string;
  limit?: number;
}): Promise<PublicUser[]> {
  const raw = query.trim();
  const groupInviteOnly = Boolean(options?.groupInviteOnly);
  if (!raw && !groupInviteOnly) return [];
  const linkToken = extractProfileLinkToken(raw);
  const normalized = normalizeUsername(raw);
  const displayToken = raw.toLowerCase().replace(/^@+/, "");
  const explicitUsernameQuery = Boolean(
    displayToken &&
    (raw.startsWith("@") || /^[a-zA-Z0-9_]{2,32}$/.test(raw.replace(/^@+/, "")))
  );
  if (!groupInviteOnly && !linkToken && !normalized && displayToken.length < 2) return [];
  const db = getDbConnection();
  const snapshot = await readDb();
  const meBlocks = new Set(
    (db.prepare("SELECT blocked_user_id FROM block_relations WHERE user_id = ?").all(currentUserId) as Array<{ blocked_user_id: string }>).map((x) => x.blocked_user_id)
  );
  const blockedMe = new Set(
    (db.prepare("SELECT user_id FROM block_relations WHERE blocked_user_id = ?").all(currentUserId) as Array<{ user_id: string }>).map((x) => x.user_id)
  );
  if (linkToken) {
    const row = db.prepare("SELECT * FROM users WHERE LOWER(COALESCE(profile_link_token, '')) = ? LIMIT 1").get(linkToken) as SqlUserRow | undefined;
    const found = row ? rowToStoredUser(row) : null;
    if (!found) return [];
    if (groupInviteOnly && !canUserAppearInGroupInviteSearch(snapshot, found.id, currentUserId, options?.excludeChatId)) return [];
    if (found.id === currentUserId) return groupInviteOnly ? [] : [publicUser(found)];
    if (meBlocks.has(found.id) || blockedMe.has(found.id)) return [];
    return [{ ...toPublicUserForViewer(snapshot, found, currentUserId), ...(groupInviteOnly ? { canBeInvitedToGroup: true } : {}) }];
  }
  // An exact search for your own ID opens Account; never offer self-invites.
  if(!groupInviteOnly&&normalized){const own=db.prepare('SELECT * FROM users WHERE id=? AND username_lower=?').get(currentUserId,normalized) as SqlUserRow|undefined;if(own)return [publicUser(rowToStoredUser(own))];}
  const fuzzyThreshold = 0.6;
  const userRows = db.prepare(
    groupInviteOnly
      ? "SELECT * FROM users WHERE id <> ? AND banned_at IS NULL"
      : "SELECT * FROM users WHERE id <> ? AND banned_at IS NULL AND discoverable_by_link_only = 0"
  ).all(currentUserId) as SqlUserRow[];
  return userRows
    .map(rowToStoredUser)
    .map((u) => {
      const username = u.usernameLower;
      const displayName = u.displayName.toLowerCase();
      const usernameScore = bigramDiceSimilarity(displayToken, username);
      const displayScore = bigramDiceSimilarity(displayToken, displayName);
      const score = Math.max(usernameScore, displayScore);
      const exact = Boolean(normalized && username === normalized);
      const includes = displayToken.length >= 2 && (username.includes(displayToken) || displayName.includes(displayToken));
      return { u, score, exact, includes };
    })
    .filter(({ u }) => !meBlocks.has(u.id) && !blockedMe.has(u.id))
    .filter(({ u }) => !groupInviteOnly || canUserAppearInGroupInviteSearch(snapshot, u.id, currentUserId, options?.excludeChatId))
    .filter(({ u, exact, includes, score }) => {
      if (groupInviteOnly && !displayToken) return true;
      if (groupInviteOnly && explicitUsernameQuery) return exact || u.usernameLower.includes(displayToken);
      return exact || includes || score >= fuzzyThreshold;
    })
    .sort((a, b) => {
      if (a.exact !== b.exact) return a.exact ? -1 : 1;
      if (a.includes !== b.includes) return a.includes ? -1 : 1;
      if (a.score !== b.score) return b.score - a.score;
      if (groupInviteOnly) {
        const aFriend = acceptedFriendIdsForUser(snapshot, a.u.id).has(currentUserId) ? 1 : 0;
        const bFriend = acceptedFriendIdsForUser(snapshot, b.u.id).has(currentUserId) ? 1 : 0;
        if (aFriend !== bFriend) return bFriend - aFriend;
      }
      const aStarts = a.u.usernameLower.startsWith(displayToken) ? 1 : 0;
      const bStarts = b.u.usernameLower.startsWith(displayToken) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;
      return a.u.usernameLower.localeCompare(b.u.usernameLower);
    })
    .slice(0, options?.limit ?? (groupInviteOnly && !displayToken ? 30 : 20))
    .map(({ u }) => ({ ...toPublicUserForViewer(snapshot, u, currentUserId), ...(groupInviteOnly ? { canBeInvitedToGroup: true } : {}) }));
}

function publicChannelFromChat(
  db: ReturnType<typeof getDbConnection>,
  chat: StoredChat,
  viewerUserId: string,
  options?: { includeLists?: boolean; tokenPreview?: boolean }
): PublicChannel {
  const isMember = chat.memberIds.includes(viewerUserId);
  const isOwner = chat.ownerId === viewerUserId || (isMember && hasChatModeration(viewerUserId,db));
  const adminPerms = getChannelAdminPermissionsSql(db, chat.id, viewerUserId);
  const isAdmin = Boolean(adminPerms);
  const isBanned = isChannelBannedSql(db, chat.id, viewerUserId);
  const canInvite = isOwner || Boolean(adminPerms?.canInvite);
  const canKick = isOwner || Boolean(adminPerms?.canKick);
  const canBan = isOwner || Boolean(adminPerms?.canBan);
  const canDeleteMessages = isOwner || Boolean(adminPerms?.canDeleteMessages);
  const canPost = isOwner || Boolean(adminPerms?.canPost) || (isMember && chat.allowMemberMessages === true);
  const canCopyLink = canCopyChannelLinkSql(db, chat, viewerUserId);
  const canOpen = isMember;
  const canJoin = !isMember && !isBanned;
  const canShowIdentity = isMember || (!chat.isPrivate) || (options?.tokenPreview && chat.allowMemberLinkCopy !== false);
  const out: PublicChannel = {
    id: chat.id,
    title: chat.title,
    description:channelDescription(db,chat.id),
    avatarUrl: channelAvatarUrl(chat.id,chat.avatarUrl),
    ownerId: chat.ownerId,
    memberCount: chat.memberIds.length,
    channelId: canShowIdentity ? chat.channelId : undefined,
    channelLink: canCopyLink ? channelLinkFromToken(chat.channelLinkToken) : undefined,
    isPrivate: Boolean(chat.isPrivate),
    showAdminNames: chat.showAdminNames !== false,
    allowMemberMessages: Boolean(chat.allowMemberMessages),
    allowMemberReactions: chat.allowMemberReactions !== false,
    allowMemberLinkCopy: chat.allowMemberLinkCopy !== false,
    isMember,
    isOwner,
    isBanned,
    canJoin,
    canOpen,
    canManage: isOwner,
    canPost,
    canInvite,
    canKick,
    canBan,
    canDeleteMessages,
    canCopyLink
  };
  if (options?.includeLists && isMember) {
    if(canInvite)out.inviteCooldowns=channelInviteCooldowns(db,chat.id);
    const canSeeMembers = isOwner || isAdmin;
    const canSeeAdmins = isOwner || isAdmin || chat.showAdminNames !== false;
    const usersById = new Map(
      (db.prepare(`SELECT * FROM users WHERE id IN (${placeholders(chat.memberIds)})`).all(...chat.memberIds) as SqlUserRow[])
        .map((row) => {
          const user = rowToStoredUser(row);
          return [user.id, publicUser(user)];
        })
    );
    const adminRows = getChannelAdminsSql(db, chat.id);
    if (canSeeMembers) {
      out.members = chat.memberIds
        .map((id) => usersById.get(id))
        .filter((user): user is PublicUser => Boolean(user));
    }
    if (canSeeAdmins) {
      out.admins = adminRows
        .map((admin) => {
          const base = usersById.get(admin.user_id);
          const permissions = channelAdminPermissionsFromSql(admin);
          if (!base || !permissions) return null;
          return isOwner ? { ...base, permissions } : { ...base };
        })
        .filter((user): user is NonNullable<PublicChannel["admins"]>[number] => Boolean(user));
    }
    if(canSeeAdmins){const owner=usersById.get(chat.ownerId);if(owner)out.admins=[owner,...(out.admins||[]).filter(a=>a.id!==owner.id)];}
    if (canBan) {
      const bannedUserIds = Array.from(getChannelBannedUserIdsSql(db, chat.id));
      if (bannedUserIds.length) {
        const bannedRows = db.prepare(`SELECT * FROM users WHERE id IN (${placeholders(bannedUserIds)})`).all(...bannedUserIds) as SqlUserRow[];
        out.bannedUsers = bannedRows.map(rowToStoredUser).map(publicUser);
      } else {
        out.bannedUsers = [];
      }
    }
  }
  return out;
}

export async function searchChannels(currentUserId: string, query: string, limit = 20): Promise<PublicChannel[]> {
  const raw = query.trim();
  if (!raw.startsWith("#") || raw.length < 2) return [];
  const token = normalizeChannelId(raw).toLowerCase();
  if (token.length < 2) return [];
  const db = getDbConnection();
  const rows = db.prepare(`
    SELECT c.*
    FROM chats c
    LEFT JOIN chat_members cm ON cm.chat_id = c.id AND cm.user_id = ?
    LEFT JOIN channel_bans cb ON cb.chat_id = c.id AND cb.user_id = ?
    WHERE c.kind = 'channel'
      AND cb.user_id IS NULL
      AND c.channel_private = 0
      AND c.channel_id_lower IS NOT NULL
      AND (
        c.channel_id_lower = ?
        OR c.channel_id_lower LIKE ?
        OR LOWER(c.title) LIKE ?
      )
    ORDER BY
      CASE WHEN c.channel_id_lower = ? THEN 0 WHEN c.channel_id_lower LIKE ? THEN 1 ELSE 2 END,
      c.title ASC
    LIMIT ?
  `).all(currentUserId, currentUserId, token, `${token}%`, `%${token}%`, token, `${token}%`, limit) as SqlChatRow[];
  return rows.map((row) => publicChannelFromChat(db, chatFromSqlRow(row, getChatMembersSql(db, row.id)), currentUserId));
}

export async function discoverySuggestions(userId: string, limit = 12) {
  const snapshot = await readDb();
  const db = getDbConnection();
  const bannedUsers = new Set((db.prepare("SELECT id FROM users WHERE banned_at IS NOT NULL").all() as Array<{id:string}>).map(row => row.id));
  const users = snapshot.users
    .filter(user => user.id !== userId && !bannedUsers.has(user.id) && !user.discoverableByLinkOnly && !user.accountDeletionRequestedAt && !areUsersBlocked(snapshot, userId, user.id))
    .map(user => toPublicUserForViewer(snapshot, user, userId))
    .sort((a, b) => (Date.parse(b.lastSeenAt ?? "") || 0) - (Date.parse(a.lastSeenAt ?? "") || 0) || a.username.localeCompare(b.username))
    .slice(0, limit);
  const banned = new Set((db.prepare("SELECT chat_id FROM channel_bans WHERE user_id = ?").all(userId) as Array<{ chat_id: string }>).map(row => row.chat_id));
  const channels = snapshot.chats
    .filter(chat => chat.kind === "channel" && !chat.isPrivate && chat.channelId && !banned.has(chat.id))
    .sort((a, b) => b.memberIds.length - a.memberIds.length || a.title.localeCompare(b.title))
    .slice(0, limit)
    .map(chat => publicChannelFromChat(db, chat, userId));
  return { users, channels };
}

export async function listBlockedUsers(userId: string): Promise<PublicUser[]> {
  const db = await readDb();
  const blockedIds = new Set(
    db.blockedUsers
      .filter((row) => row.userId === userId)
      .map((row) => row.blockedUserId)
  );
  return db.users
    .filter((u) => blockedIds.has(u.id))
    .map(publicUser);
}

export async function sendFriendRequestByUsername(userId: string, targetUsernameInput: string): Promise<void> {
  const targetUsername = assertUsernameOrThrow(targetUsernameInput);
  await withDbWrite(async (db) => {
    const nowMs = Date.now();
    expirePendingFriendRequests(db, nowMs);
    const me = db.users.find((u) => u.id === userId);
    if (!me) throw new Error("Unauthorized.");
    const target = db.users.find((u) => u.usernameLower === targetUsername);
    if (!target) throw new Error("User not found.");
    if (target.id === userId) throw new Error("You cannot send friend request to yourself.");
    if (areUsersBlocked(db, userId, target.id)) throw new Error("This user is unavailable.");

    const existingPair = db.friendRequests.find(
      (r) =>
        (r.fromUserId === userId && r.toUserId === target.id) ||
        (r.fromUserId === target.id && r.toUserId === userId)
    );
    if (existingPair?.status === "accepted") throw new Error("You are already friends.");
    if (existingPair?.status === "pending") {
      if (existingPair.toUserId === userId && existingPair.fromUserId === target.id) {
        existingPair.status = "accepted";
        existingPair.updatedAt = new Date(nowMs).toISOString();
        return;
      }
      throw new Error("Friend request is already pending.");
    }
    if (existingPair?.fromUserId === userId && friendRequestCoolingDown(existingPair, nowMs)) {
      throw new Error("Please wait 20 minutes before sending another friend request.");
    }

    const now = new Date(nowMs).toISOString();
    if (existingPair) {
      existingPair.fromUserId = userId;
      existingPair.toUserId = target.id;
      existingPair.status = "pending";
      existingPair.createdAt = now;
      existingPair.updatedAt = now;
      return;
    }

    db.friendRequests.push({
      id: randomUUID(),
      fromUserId: userId,
      toUserId: target.id,
      status: "pending",
      createdAt: now,
      updatedAt: now
    });
  });
}

export async function listIncomingFriendRequests(userId: string): Promise<FriendRequestView[]> {
  const now = Date.now();
  const db = await readDbWithFreshFriendRequests(now);
  const usersById = new Map(db.users.map((u) => [u.id, u]));
  return db.friendRequests
    .filter((r) => r.toUserId === userId && r.status === "pending")
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
    .map((r) => {
      const from = usersById.get(r.fromUserId);
      if (!from) {
        throw new Error("Friend request sender not found.");
      }
      return {
        id: r.id,
        status: r.status,
        createdAt: r.createdAt,
        expiresAt: friendRequestExpiresAt(r),
        fromUser: publicUser(from)
      };
    });
}

export async function listOutgoingFriendRequests(userId: string): Promise<SentFriendRequestView[]> {
  const now = Date.now();
  const db = await readDbWithFreshFriendRequests(now);
  const usersById = new Map(db.users.map((u) => [u.id, u]));
  return db.friendRequests
    .filter((r) =>
      r.fromUserId === userId &&
      (r.status === "pending" || r.status === "declined" || r.status === "ignored") &&
      friendRequestCoolingDown(r, now)
    )
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))
    .map((r) => {
      const to = usersById.get(r.toUserId);
      if (!to) {
        throw new Error("Friend request recipient not found.");
      }
      return {
        id: r.id,
        status: r.status,
        createdAt: r.createdAt,
        expiresAt: friendRequestExpiresAt(r),
        toUser: publicUser(to)
      };
    });
}

export async function listFriends(userId: string): Promise<PublicUser[]> {
  const db = await readDb();
  const usersById = new Map(db.users.map((u) => [u.id, u]));
  const friendIds = new Set<string>();
  for (const rel of db.friendRequests) {
    if (rel.status !== "accepted") continue;
    if (rel.fromUserId === userId) friendIds.add(rel.toUserId);
    if (rel.toUserId === userId) friendIds.add(rel.fromUserId);
  }
  return Array.from(friendIds)
    .map((id) => usersById.get(id))
    .filter((u): u is NonNullable<typeof u> => Boolean(u))
    .map(publicUser);
}

export async function respondFriendRequest(input: {
  userId: string;
  requestId: string;
  action: "accept" | "deny" | "ignore";
}): Promise<void> {
  await withDbWrite(async (db) => {
    const now = Date.now();
    expirePendingFriendRequests(db, now);
    const req = db.friendRequests.find((r) => r.id === input.requestId);
    if (!req) throw new Error("Friend request not found.");
    if (req.toUserId !== input.userId) throw new Error("Access denied.");
    if (req.status === "expired") throw new Error("This friend request has expired. Ask them to send it again.");
    if (req.status !== "pending") throw new Error("Friend request is already handled.");
    req.status = input.action === "accept" ? "accepted" : input.action === "ignore" ? "ignored" : "declined";
    req.updatedAt = new Date(now).toISOString();
  });
}

export async function removeFriendByUsername(userId: string, targetUsernameInput: string): Promise<void> {
  const targetUsername = assertUsernameOrThrow(targetUsernameInput);
  await withDbWrite(async (db) => {
    const target = db.users.find((u) => u.usernameLower === targetUsername);
    if (!target) throw new Error("User not found.");
    db.friendRequests = db.friendRequests.filter((r) => {
      const samePair =
        (r.fromUserId === userId && r.toUserId === target.id) ||
        (r.fromUserId === target.id && r.toUserId === userId);
      if (!samePair) return true;
      return r.status !== "accepted";
    });
  });
}

export async function blockUserByUsername(userId: string, targetUsernameInput: string): Promise<PublicUser> {
  const targetUsername = assertUsernameOrThrow(targetUsernameInput);
  let blockedUserId = "";
  await withDbWrite(async (db) => {
    const target = db.users.find((u) => u.usernameLower === targetUsername);
    if (!target) throw new Error("User not found.");
    if (target.id === userId) throw new Error("You cannot block yourself.");
    if (!db.blockedUsers.some((row) => row.userId === userId && row.blockedUserId === target.id)) {
      db.blockedUsers.push({
        id: randomUUID(),
        userId,
        blockedUserId: target.id,
        createdAt: new Date().toISOString()
      });
    }
    blockedUserId = target.id;
  });

  const db = await readDb();
  const blocked = db.users.find((u) => u.id === blockedUserId);
  if (!blocked) throw new Error("User not found.");
  return publicUser(blocked);
}

export async function unblockUserByUsername(userId: string, targetUsernameInput: string): Promise<void> {
  const targetUsername = assertUsernameOrThrow(targetUsernameInput);
  await withDbWrite(async (db) => {
    const target = db.users.find((u) => u.usernameLower === targetUsername);
    if (!target) return;
    db.blockedUsers = db.blockedUsers.filter(
      (row) => !(row.userId === userId && row.blockedUserId === target.id)
    );
  });
}

export async function listChatsForUser(userId: string, options?: { includeEmptyChatId?: string }): Promise<ChatListItem[]> {
  const muted=chatMuteMap(userId);
  const db = getDbConnection();
  const privacyDb = await readDb({metadataOnly:true});
  const screenProtectedUserIds = new Set(
    privacyDb.users
      .filter((user) => normalizePrivacySettings(user.privacySettings).screenProtectionEnabled)
      .map((user) => user.id)
  );
  const blockedByMe = new Set(
    (db.prepare("SELECT blocked_user_id FROM block_relations WHERE user_id = ?").all(userId) as Array<{ blocked_user_id: string }>)
      .map((row) => row.blocked_user_id)
  );
  const blockedMe = new Set(
    (db.prepare("SELECT user_id FROM block_relations WHERE blocked_user_id = ?").all(userId) as Array<{ user_id: string }>)
      .map((row) => row.user_id)
  );
  const chatRows = db.prepare(`
    SELECT c.*
    FROM chats c
    JOIN chat_members cm ON cm.chat_id = c.id
    WHERE cm.user_id = ?
    ORDER BY c.created_at ASC
  `).all(userId) as SqlChatRow[];
  const items: ChatListItem[] = chatRows.map((row): ChatListItem | null => {
    const memberIds = getChatMembersSql(db, row.id);
    const chat = chatFromSqlRow(row, memberIds);
    const lastRow = db.prepare(`
      SELECT m.*
      FROM messages m
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ? AND md.user_id IS NULL
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT 1
    `).get(userId, row.id) as SqlMessageRow | undefined;
    const last = lastRow ? hydrateMessagesFromRows(db, [lastRow])[0] : null;
    const support=adminSupportThread(chat.id);
    if(support&&support.customer_id!==userId&&!hasChatModeration(userId,db))return null;
    if(support&&support.customer_id===userId&&hasChatModeration(userId,db))return null;
    const isSavedMessagesDirect =
      isSavedMessages(chat, userId);
    if (chat.kind === "direct" && !isSavedMessagesDirect && !last && options?.includeEmptyChatId !== chat.id && !db.prepare("SELECT 1 FROM opened_direct_chats WHERE user_id=? AND chat_id=?").get(userId,chat.id)) {
      return null;
    }
    conversationDb();
    const unreadRow = db.prepare(`
      SELECT COUNT(*) AS count
      FROM messages m
      LEFT JOIN message_seen ms ON ms.message_id = m.id AND ms.user_id = ?
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ?
        AND m.sender_id <> ?
        AND ms.user_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM private_message_reads pr WHERE pr.message_id=m.id AND pr.user_id=?)
        AND md.user_id IS NULL
    `).get(userId, userId, row.id, userId,userId) as { count: number } | undefined;
    const unreadCount = Math.max(0, Number(unreadRow?.count ?? 0));
    let title = chat.title;
    let peerUsername: string | undefined;
    let peerUserId: string | undefined;
    let isFriend = false;
    let incomingFriendRequestId: string | undefined;
    let friendRequestCooldownUntil: string | undefined;
    let directBlockedByMe = false;
    let directBlockedMe = false;
    let avatarUrl = chat.avatarUrl || "";
    if (chat.kind === "direct" && chat.memberIds.length) {
      if (isSavedMessagesDirect) {
        title = "Saved Messages";
        avatarUrl = "";
      } else {
        const pair = chat.directPairKey?.split(":") ?? [];
        const peer = chat.memberIds.find((id) => id !== userId) ??
          (pair.length === 2 && pair.includes(userId) ? pair.find(id => id !== userId) : undefined);
        if (!peer) { title = "Deleted account"; avatarUrl = ""; }
        if (peer) {
          const peerRow = db.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").get(peer) as SqlUserRow | undefined;
          const peerUser = peerRow ? rowToStoredUser(peerRow) : null;
          const projected = peerUser ? toPublicUserForViewer(privacyDb, peerUser, userId) : null;
          title = projected?.displayName?.trim() || projected?.username?.trim() || (peerUser ? MASKED_FALLBACK_DISPLAY_NAME : "Deleted account");
          peerUsername = projected?.username?.trim() || MASKED_FALLBACK_USERNAME;
          peerUserId = peer;
          const friendRelation = privacyDb.friendRequests.find(
            (rel) =>
              (rel.fromUserId === userId && rel.toUserId === peer) ||
              (rel.fromUserId === peer && rel.toUserId === userId)
          );
          isFriend = friendRelation?.status === "accepted";
          if (
            friendRelation?.toUserId === userId &&
            friendRelation.fromUserId === peer &&
            friendRelation.status === "pending" &&
            friendRequestCoolingDown(friendRelation)
          ) {
            incomingFriendRequestId = friendRelation.id;
          }
          if (
            friendRelation?.fromUserId === userId &&
            (friendRelation.status === "pending" ||
              friendRelation.status === "declined" ||
              friendRelation.status === "ignored") &&
            friendRequestCoolingDown(friendRelation)
          ) {
            friendRequestCooldownUntil = friendRequestExpiresAt(friendRelation);
          }
          directBlockedByMe = blockedByMe.has(peer);
          directBlockedMe = blockedMe.has(peer);
          avatarUrl = projected?.avatarUrl || "";
        }
      }
    }
    const channelCanCopyLink = chat.kind === "channel" ? canCopyChannelLinkSql(db, chat, userId) : false;
    return {
      id: chat.id,
      kind: support?'direct':chat.kind,
      isAdminSupport:Boolean(support),
      supportCustomerId:support&&support.customer_id!==userId?support.customer_id:undefined,
      title:support?(support.customer_id===userId?'Admin':(privacyDb.users.find(u=>u.id===support.customer_id)?.displayName||'User')):chatTitle(chat.kind, title, "Chat"),
      avatarUrl:support?'/icons/cuptalk-support.svg':chat.kind==='channel'?channelAvatarUrl(chat.id,avatarUrl):avatarUrl,
      memberCount: chat.memberIds.length,
      isSavedMessages: isSavedMessagesDirect,
      groupCallEnabled:chat.kind==='group'?groupCallEnabled(chat.id,db):undefined,
      canManageGroup: chat.kind === "group" ? chat.ownerId === userId || hasChatModeration(userId, db) : undefined,
      unreadCount,
      channelId: chat.kind === "channel" && channelCanCopyLink ? chat.channelId : undefined,
      channelLink: chat.kind === "channel" && channelCanCopyLink ? channelLinkFromToken(chat.channelLinkToken) : undefined,
      isPrivate: chat.kind === "channel" ? Boolean(chat.isPrivate) : undefined,
      showAdminNames: chat.kind === "channel" ? chat.showAdminNames !== false : undefined,
      allowMemberMessages: chat.kind === "channel" ? Boolean(chat.allowMemberMessages) : undefined,
      allowMemberReactions: chat.kind === "channel" ? chat.allowMemberReactions !== false : undefined,
      allowMemberLinkCopy: chat.kind === "channel" ? chat.allowMemberLinkCopy !== false : undefined,
      canPostToChannel: chat.kind === "channel" ? canPostToChannelSql(db, chat, userId) : undefined,
      canReactToChannel: chat.kind === "channel" ? canReactInChannelSql(db, chat, userId) : undefined,
      canInviteToChannel: chat.kind === "channel" ? canInviteToChannelSql(db, chat, userId) : undefined,
      canKickFromChannel: chat.kind === "channel" ? canKickFromChannelSql(db, chat, userId) : undefined,
      canBanFromChannel: chat.kind === "channel" ? canBanFromChannelSql(db, chat, userId) : undefined,
      canDeleteChannelMessages: chat.kind === "channel" ? canDeleteChannelMessageSql(db, chat, userId) : undefined,
      channelOwnerId:chat.kind==='channel'?chat.ownerId:undefined,
      canManageChannel: chat.kind === "channel" ? chat.ownerId === userId || hasChatModeration(userId,db) : undefined,
      canCopyChannelLink: chat.kind === "channel" ? channelCanCopyLink : undefined,
      peerPremium:peerUserId?userFeatures(peerUserId,db).premium:undefined,
      peerUsername,
      peerUserId,
      isFriend,
      incomingFriendRequestId,
      friendRequestCooldownUntil,
      blockedByMe: directBlockedByMe,
      blockedMe: directBlockedMe,
      screenProtectionEnabled: chat.memberIds.some((memberId) => memberId !== userId && screenProtectedUserIds.has(memberId)),
      hasMessages: Boolean(last),
      lastMessageId: last?.id,
      lastMessageSenderId: last?.senderId,
      lastMessagePreview: last ? messagePreview(last) : "No messages yet",
      lastMessageAt: last?.createdAt ?? chat.createdAt,
      mutedUntil: muted[chat.id] ?? null
    };
  }).filter((item): item is ChatListItem => item !== null);

  items.sort((a, b) => +new Date(b.lastMessageAt) - +new Date(a.lastMessageAt));
  return items;
}

export async function ensureDirectChat(userId: string, targetUsernameInput: string): Promise<string> {
  const linkToken = extractProfileLinkToken(targetUsernameInput);
  const targetUsername = linkToken ? "" : assertUsernameOrThrow(targetUsernameInput);
  const db = getDbConnection();
  const me = db.prepare("SELECT id FROM users WHERE id = ? LIMIT 1").get(userId) as { id: string } | undefined;
  if (!me) throw new Error("Unauthorized.");
  const targetRow = linkToken
    ? db.prepare("SELECT * FROM users WHERE LOWER(COALESCE(profile_link_token, '')) = ? LIMIT 1").get(linkToken) as SqlUserRow | undefined
    : db.prepare("SELECT * FROM users WHERE username_lower = ? LIMIT 1").get(targetUsername) as SqlUserRow | undefined;
  const target = targetRow ? rowToStoredUser(targetRow) : null;
  if (!target) throw new Error("User not found.");
  if (target.id === userId) throw new Error("You cannot open direct chat with yourself.");
  if (!linkToken && target.discoverableByLinkOnly) throw new Error("This user can only be found via profile link.");
  if (isBlockedPairSql(db, userId, target.id)) throw new Error("This user is unavailable.");
  const key = [userId, target.id].sort().join(":");
  const existing = db.prepare("SELECT id FROM chats WHERE kind = 'direct' AND direct_pair_key = ? LIMIT 1").get(key) as { id: string } | undefined;
  if (existing?.id) { db.prepare("INSERT OR IGNORE INTO opened_direct_chats(user_id,chat_id) VALUES(?,?)").run(userId,existing.id); return existing.id; }
  const chatId = randomUUID();
  const now = new Date().toISOString();
  db.transaction(() => {
    db.prepare(`
      INSERT INTO chats (id, kind, title, avatar_url, owner_id, created_at, direct_pair_key)
      VALUES (?, 'direct', ?, '', ?, ?, ?)
    `).run(chatId, target.displayName, userId, now, key);
    const insertMember = db.prepare("INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)");
    for (const memberId of Array.from(new Set([userId, target.id]))) insertMember.run(chatId, memberId);
  })();
  db.prepare("INSERT OR IGNORE INTO opened_direct_chats(user_id,chat_id) VALUES(?,?)").run(userId,chatId);
  return chatId;
}

export async function readGroupAvatar(userId: string, chatId: string) {
  const group = getChatSql(getDbConnection(), chatId);
  if (!group || group.kind !== "group") throw new Error("Group unavailable");
  ensureMember(group.memberIds, userId);
  const file = groupAvatarPathFromUrl(group.avatarUrl);
  if (!file) throw new Error("Photo unavailable");
  const bytes = await fs.readFile(file);
  const mime = bytes.subarray(4, 12).toString("ascii").startsWith("ftypavif") ? "image/avif" :
    ({".webp":"image/webp",".png":"image/png",".gif":"image/gif",".avif":"image/avif"}[path.extname(file)] || "image/jpeg");
  return {bytes,mime};
}

async function saveGroupAvatarFile(file: File): Promise<string> {
  const mime = file.type.toLowerCase();
  if (!/^image\/(jpeg|png|webp|gif|avif)$/.test(mime)) throw new Error("Group avatar must be an image.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Group avatar is too large. Max size is 8MB.");
  await fs.mkdir(GROUP_AVATAR_ROOT, {recursive:true});
  const name = `${Date.now()}-${randomBytes(6).toString("hex")}${avatarExtFromMime(mime)}`;
  await fs.writeFile(path.join(GROUP_AVATAR_ROOT,name),Buffer.from(await file.arrayBuffer()),{flag:"wx"});
  return `/uploads/group-avatars/${name}`;
}

export async function createGroupChat(
  ownerId: string,
  title: string,
  memberUsernames: string[],
  avatarFile?: File
): Promise<string> {
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("Group title is required.");
  let chatId = "";
  const pendingIds:string[]=[];
  let uploadedAvatar: string | undefined;

  try { await withDbWrite(async (db) => {
    const users = db.users;
    const usernameToId = new Map(users.map((u) => [u.usernameLower, u.id]));
    const memberIds = new Set<string>([ownerId]);
    let blockedCount = 0;
    let privacyDeniedCount = 0;

    for (const raw of memberUsernames) {
      const normalized = normalizeUsername(raw);
      if (!normalized) continue;
      const id = usernameToId.get(normalized);
      if (!id) continue;
      if (areUsersBlocked(db, ownerId, id)) {
        blockedCount += 1;
        continue;
      }
      if (!canUserBeAddedToGroupBy(db, id, ownerId)) {
        privacyDeniedCount += 1;pendingIds.push(id);
        continue;
      }
      memberIds.add(id);
    }

    if (blockedCount > 0 && memberIds.size <= 1) {
      throw new Error("Blocked users cannot be added to a group.");
    }


    if (avatarFile) uploadedAvatar = await saveGroupAvatarFile(avatarFile);
    const now = new Date().toISOString();
    const created = {
      id: randomUUID(),
      kind: "group" as const,
      title: cleanTitle.slice(0, 80),
      avatarUrl: uploadedAvatar ?? "",
      ownerId,
      memberIds: Array.from(memberIds),
      createdAt: now
    };
    db.chats.push(created);
    chatId = created.id;
  }); } catch (error) {
    const avatarPath = groupAvatarPathFromUrl(uploadedAvatar);
    if (avatarPath) await fs.unlink(avatarPath).catch(() => {});
    throw error;
  }

  if(pendingIds.length)await sendGroupInvitations(ownerId,chatId,pendingIds);
  return chatId;
}

export async function addMembersToGroupChat(input: {
  requesterUserId: string;
  chatId: string;
  memberUsernames: string[];
}): Promise<{added:number;invited:number}> {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  const pendingIds:string[]=[];let addedCount=0;
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Only groups can have members.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) {
      throw new Error("Only group owner can add members.");
    }

    const usersByUsername = new Map(db.users.map((u) => [u.usernameLower, u.id]));
    const nextMembers = new Set(chat.memberIds);
    let added = 0;
    let skippedBlocked = 0;
    let skippedByPrivacy = 0;

    for (const raw of input.memberUsernames) {
      const normalized = normalizeUsername(raw);
      if (!normalized) continue;
      const userId = usersByUsername.get(normalized);
      if (!userId) continue;
      if (areUsersBlocked(db, input.requesterUserId, userId)) {
        skippedBlocked += 1;
        continue;
      }
      if (!canUserBeAddedToGroupBy(db, userId, input.requesterUserId)) {
        skippedByPrivacy += 1;pendingIds.push(userId);
        continue;
      }
      if (!nextMembers.has(userId)) {
        nextMembers.add(userId);
        added += 1;
      }
    }

    if (added === 0 && !pendingIds.length) {
      if (skippedBlocked > 0) {
        throw new Error("Blocked users cannot be added to this group.");
      }
      if (skippedByPrivacy > 0) {
        throw new Error("Some users cannot be added due to their group invite privacy settings.");
      }
      throw new Error("No new users were added.");
    }

    addedCount=added;chat.memberIds = Array.from(nextMembers);
  });
  const invited=pendingIds.length?await sendGroupInvitations(input.requesterUserId,input.chatId,pendingIds):0;
  return {added:addedCount,invited};
}

export async function getGroupDetails(input: { userId: string; chatId: string }) {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  const db = await readDb();
  const chat = db.chats.find((c) => c.id === input.chatId);
  if (!chat) throw new Error("Chat not found.");
  if (chat.kind !== "group") throw new Error("Only groups are supported.");
  ensureMember(chat.memberIds, input.userId);

  const members = db.users
    .filter((u) => chat.memberIds.includes(u.id))
    .map(publicUser);

  return {
    id: chat.id,
    title: chat.title,
    avatarUrl: chat.avatarUrl || "",
    ownerId: chat.ownerId,
    members
  };
}

export async function updateGroupProfile(input: {
  requesterUserId: string;
  chatId: string;
  title?: string;
  avatarFile?: File | null;
  removeAvatar?: boolean;
}) {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  let targetChatId = input.chatId;
  let nextAvatarUrl: string | undefined;
  let prevAvatarUrl: string | undefined;

  try { await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Only groups are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only group owner can edit group.");

    if (typeof input.title === "string") {
      const clean = input.title.trim();
      if (!clean) throw new Error("Group title is required.");
      chat.title = clean.slice(0, 80);
    }
    if (input.avatarFile && !input.removeAvatar) nextAvatarUrl = await saveGroupAvatarFile(input.avatarFile);
    prevAvatarUrl = chat.avatarUrl;
    if (input.removeAvatar) {
      chat.avatarUrl = "";
    } else if (nextAvatarUrl) {
      chat.avatarUrl = nextAvatarUrl;
    }
    targetChatId = chat.id;
  }); } catch (error) {
    const avatarPath = groupAvatarPathFromUrl(nextAvatarUrl);
    if (avatarPath) await fs.unlink(avatarPath).catch(() => {});
    throw error;
  }

  const prevPath = groupAvatarPathFromUrl(prevAvatarUrl);
  const nextPath = groupAvatarPathFromUrl(nextAvatarUrl);
  if (prevPath && prevPath !== nextPath) {
    try {
      await fs.unlink(prevPath);
    } catch {
      // Ignore.
    }
  }

  return getGroupDetails({ userId: input.requesterUserId, chatId: targetChatId });
}

export async function removeGroupMember(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
}) {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Only groups are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only group owner can remove members.");
    if (input.targetUserId === chat.ownerId) throw new Error("Owner cannot be removed.");
    chat.memberIds = chat.memberIds.filter((id) => id !== input.targetUserId);
  });
  return getGroupDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function banGroupMember(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
}) {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Only groups are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only group owner can ban members.");
    if (input.targetUserId === chat.ownerId) throw new Error("Owner cannot be banned.");
    if (!chat.memberIds.includes(input.targetUserId)) throw new Error("User is not a group member.");
    chat.memberIds = chat.memberIds.filter((id) => id !== input.targetUserId);
    if (!db.blockedUsers.some((row) => row.userId === input.requesterUserId && row.blockedUserId === input.targetUserId)) {
      db.blockedUsers.push({
        id: randomUUID(),
        userId: input.requesterUserId,
        blockedUserId: input.targetUserId,
        createdAt: new Date().toISOString()
      });
    }
  });
  return getGroupDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function promoteGroupOwner(input: {
  requesterUserId: string;
  chatId: string;
  newOwnerUserId: string;
}) {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Only groups are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only group owner can promote admins.");
    if (!chat.memberIds.includes(input.newOwnerUserId)) throw new Error("New owner must be a group member.");
    chat.ownerId = input.newOwnerUserId;
  });
  return getGroupDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function createChannelChat(ownerId: string, title: string, options?: {
  channelId?: string;
  isPrivate?: boolean;
  showAdminNames?: boolean;
  allowMemberMessages?: boolean;
  allowMemberReactions?: boolean;
  allowMemberLinkCopy?: boolean;
}): Promise<string> {
  const cleanTitle = title.trim();
  if (!cleanTitle) throw new Error("Channel title is required.");
  const cleanChannelId = assertChannelIdOrThrow(options?.channelId || channelIdCandidateFromTitle(cleanTitle));
  let chatId = "";

  await withDbWrite(async (db) => {
    if (db.chats.some((chat) => chat.kind === "channel" && chat.channelIdLower === cleanChannelId.toLowerCase())) {
      throw new Error("Channel ID is already taken.");
    }
    const now = new Date().toISOString();
    const created = {
      id: randomUUID(),
      kind: "channel" as const,
      title: cleanTitle.slice(0, 80),
      avatarUrl: "",
      ownerId,
      memberIds: [ownerId],
      createdAt: now,
      channelId: cleanChannelId,
      channelIdLower: cleanChannelId.toLowerCase(),
      channelLinkToken: makeChannelLinkToken(),
      isPrivate: Boolean(options?.isPrivate),
      showAdminNames: options?.showAdminNames !== false,
      allowMemberMessages: Boolean(options?.allowMemberMessages),
      allowMemberReactions: options?.allowMemberReactions !== false,
      allowMemberLinkCopy: options?.allowMemberLinkCopy !== false
    };
    db.chats.push(created);
    chatId = created.id;
  });

  return chatId;
}

export async function getChannelDetails(input: { userId: string; chatId: string }): Promise<PublicChannel> {
  const db = getDbConnection();
  const chat = getChatSql(db, input.chatId);
  if (!chat) throw new Error("Chat not found.");
  if (chat.kind !== "channel") throw new Error("Only channels are supported.");
  ensureMember(chat.memberIds, input.userId);
  return publicChannelFromChat(db, chat, input.userId, { includeLists: true });
}

export async function getChannelPreviewByToken(input: { userId: string; token: string }): Promise<PublicChannel> {
  const token = (extractChannelLinkToken(input.token) || input.token).trim().toLowerCase();
  if (!CHANNEL_LINK_TOKEN_RE.test(token)) throw new Error("Invalid channel link.");
  const db = getDbConnection();
  const row = db.prepare("SELECT * FROM chats WHERE kind = 'channel' AND LOWER(COALESCE(channel_link_token, '')) = ? LIMIT 1").get(token) as SqlChatRow | undefined;
  if (!row) throw new Error("Channel not found.");
  const chat = chatFromSqlRow(row, getChatMembersSql(db, row.id));
  return publicChannelFromChat(db, chat, input.userId, { includeLists: chat.memberIds.includes(input.userId), tokenPreview: true });
}

export async function joinChannel(input: { userId: string; chatId?: string; token?: string }): Promise<PublicChannel> {
  let targetChatId = input.chatId ?? "";
  await withDbWrite(async (db) => {
    let chat = targetChatId ? db.chats.find((c) => c.id === targetChatId) : null;
    if (!chat && input.token) {
      const token = (extractChannelLinkToken(input.token) || input.token).trim().toLowerCase();
      if (!CHANNEL_LINK_TOKEN_RE.test(token)) throw new Error("Invalid channel link.");
      chat = db.chats.find((c) => c.kind === "channel" && (c.channelLinkToken ?? "").toLowerCase() === token) ?? null;
    }
    if (!chat) throw new Error("Channel not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    if (db.channelBans.some((ban) => ban.chatId === chat.id && ban.userId === input.userId)) {
      throw new Error("You are banned from this channel.");
    }
    if (!chat.memberIds.includes(input.userId)) {
      chat.memberIds = [...chat.memberIds, input.userId];
    }
    targetChatId = chat.id;
  });
  return getChannelDetails({ userId: input.userId, chatId: targetChatId });
}

export async function updateChannelSettings(input: {
  requesterUserId: string;
  chatId: string;
  title?: string;
  channelId?: string;
  isPrivate?: boolean;
  showAdminNames?: boolean;
  allowMemberMessages?: boolean;
  allowMemberReactions?: boolean;
  allowMemberLinkCopy?: boolean;
}): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only channel owner can edit settings.");

    if (typeof input.title === "string") {
      const clean = input.title.trim();
      if (!clean) throw new Error("Channel name is required.");
      chat.title = clean.slice(0, 80);
    }
    if (typeof input.channelId === "string") {
      const cleanChannelId = assertChannelIdOrThrow(input.channelId);
      const lower = cleanChannelId.toLowerCase();
      if (db.chats.some((c) => c.kind === "channel" && c.id !== chat.id && c.channelIdLower === lower)) {
        throw new Error("Channel ID is already taken.");
      }
      chat.channelId = cleanChannelId;
      chat.channelIdLower = lower;
    }
    if (typeof input.isPrivate === "boolean") chat.isPrivate = input.isPrivate;
    if (typeof input.showAdminNames === "boolean") chat.showAdminNames = input.showAdminNames;
    if (typeof input.allowMemberMessages === "boolean") chat.allowMemberMessages = input.allowMemberMessages;
    if (typeof input.allowMemberReactions === "boolean") chat.allowMemberReactions = input.allowMemberReactions;
    if (typeof input.allowMemberLinkCopy === "boolean") chat.allowMemberLinkCopy = input.allowMemberLinkCopy;
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function regenerateChannelLink(input: { requesterUserId: string; chatId: string }): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only channel owner can change the link.");
    let token = makeChannelLinkToken();
    while (db.chats.some((c) => c.id !== chat.id && (c.channelLinkToken ?? "").toLowerCase() === token)) {
      token = makeChannelLinkToken();
    }
    chat.channelLinkToken = token;
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function sendChannelInvites(input: {
  requesterUserId: string;
  chatId: string;
  targetChatIds: string[];
  origin?: string;
}): Promise<{ sent: number; skipped: number; inviteCooldowns:Record<string,string> }> {
  const db = getDbConnection();
  const channel = getChatSql(db, input.chatId);
  if (!channel) throw new Error("Chat not found.");
  if (channel.kind !== "channel") throw new Error("Only channels are supported.");
  ensureMember(channel.memberIds, input.requesterUserId);
  if (!canInviteToChannelSql(db, channel, input.requesterUserId)) {
    throw new Error("You cannot invite members to this channel.");
  }
  const cleanTargetChatIds = Array.from(
    new Set(input.targetChatIds.map((id) => String(id ?? "").trim()).filter(Boolean))
  ).slice(0, 40);
  if (!cleanTargetChatIds.length) throw new Error("Select at least one chat.");

  const linkPath = channelLinkFromToken(channel.channelLinkToken);
  if (!linkPath) throw new Error("Channel link is unavailable.");
  const origin = (input.origin ?? "").replace(/\/+$/, "");
  const link = origin ? `${origin}${linkPath}` : linkPath;
  const inviteText = `You are invited to ${channel.title}!\nClick Join to preview and join.\n${link}`;
  const bannedUserIds = getChannelBannedUserIdsSql(db, channel.id);
  let sent = 0;
  let skipped = 0;

  for (const targetChatId of cleanTargetChatIds) {
    const targetChat = getChatSql(db, targetChatId);
    if (!targetChat || targetChat.kind !== "direct" || !targetChat.memberIds.includes(input.requesterUserId)) {
      skipped += 1;
      continue;
    }
    const peerId = targetChat.memberIds.find((id) => id !== input.requesterUserId);
    if (!peerId || channel.memberIds.includes(peerId) || bannedUserIds.has(peerId) || isBlockedPairSql(db, input.requesterUserId, peerId)) {
      skipped += 1;
      continue;
    }
    const claim=await withDbTransaction(tx=>claimChannelInvite(tx,channel.id,peerId));
    if(!claim){skipped+=1;continue;}
    try {
      await createMessage({
        senderId: input.requesterUserId,
        chatId: targetChat.id,
        text: inviteText
      });
      await withDbTransaction(tx=>finishChannelInvite(tx,channel.id,peerId,claim,true));
      sent += 1;
    } catch {
      await withDbTransaction(tx=>finishChannelInvite(tx,channel.id,peerId,claim,false));
      skipped += 1;
    }
  }

  return { sent, skipped,inviteCooldowns:channelInviteCooldowns(db,channel.id) };
}

export async function upsertChannelAdmin(input: {
  requesterUserId: string;
  chatId: string;
  username: string;
  permissions?: Partial<ChannelAdminPermissions>;
}): Promise<PublicChannel> {
  const username = normalizeUsername(input.username);
  if (!username) throw new Error("Username is required.");
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only channel owner can manage admins.");
    const user = db.users.find((u) => u.usernameLower === username);
    if (!user) throw new Error("User not found.");
    if (user.id === chat.ownerId) throw new Error("Owner is already the main admin.");
    if (db.channelBans.some((ban) => ban.chatId === chat.id && ban.userId === user.id)) {
      throw new Error("Banned users cannot become admins.");
    }
    if (!chat.memberIds.includes(user.id)) {
      chat.memberIds = [...chat.memberIds, user.id];
    }
    const perms = coerceChannelAdminPermissions(input.permissions);
    const existing = db.channelAdmins.find((admin) => admin.chatId === chat.id && admin.userId === user.id);
    if (existing) {
      Object.assign(existing, perms);
    } else {
      db.channelAdmins.push({
        chatId: chat.id,
        userId: user.id,
        ...perms,
        createdAt: new Date().toISOString()
      });
    }
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function updateChannelAdmin(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
  permissions: Partial<ChannelAdminPermissions>;
}): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only channel owner can manage admins.");
    const admin = db.channelAdmins.find((row) => row.chatId === chat.id && row.userId === input.targetUserId);
    if (!admin) throw new Error("Admin not found.");
    Object.assign(admin, coerceChannelAdminPermissions({ ...admin, ...input.permissions }));
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function removeChannelAdmin(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
}): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    if (chat.ownerId !== input.requesterUserId && !hasChatModeration(input.requesterUserId)) throw new Error("Only channel owner can manage admins.");
    db.channelAdmins = db.channelAdmins.filter((row) => !(row.chatId === chat.id && row.userId === input.targetUserId));
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function removeChannelMember(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
}): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    const requesterIsOwner = chat.ownerId === input.requesterUserId || hasChatModeration(input.requesterUserId);
    const requesterAdmin = db.channelAdmins.find((row) => row.chatId === chat.id && row.userId === input.requesterUserId);
    if (!requesterIsOwner && !requesterAdmin?.canKick) throw new Error("You cannot kick members from this channel.");
    if (input.targetUserId === chat.ownerId) throw new Error("Owner cannot be removed.");
    chat.memberIds = chat.memberIds.filter((id) => id !== input.targetUserId);
    db.channelAdmins = db.channelAdmins.filter((row) => !(row.chatId === chat.id && row.userId === input.targetUserId));
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function banChannelMember(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
}): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    const requesterIsOwner = chat.ownerId === input.requesterUserId || hasChatModeration(input.requesterUserId);
    const requesterAdmin = db.channelAdmins.find((row) => row.chatId === chat.id && row.userId === input.requesterUserId);
    if (!requesterIsOwner && !requesterAdmin?.canBan) throw new Error("You cannot ban members from this channel.");
    if (input.targetUserId === chat.ownerId) throw new Error("Owner cannot be banned.");
    if (!db.users.some((u) => u.id === input.targetUserId)) throw new Error("User not found.");
    chat.memberIds = chat.memberIds.filter((id) => id !== input.targetUserId);
    db.channelAdmins = db.channelAdmins.filter((row) => !(row.chatId === chat.id && row.userId === input.targetUserId));
    if (!db.channelBans.some((ban) => ban.chatId === chat.id && ban.userId === input.targetUserId)) {
      db.channelBans.push({
        chatId: chat.id,
        userId: input.targetUserId,
        bannedByUserId: input.requesterUserId,
        createdAt: new Date().toISOString()
      });
    }
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

export async function unbanChannelMember(input: {
  requesterUserId: string;
  chatId: string;
  targetUserId: string;
}): Promise<PublicChannel> {
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "channel") throw new Error("Only channels are supported.");
    ensureMember(chat.memberIds, input.requesterUserId);
    const requesterIsOwner = chat.ownerId === input.requesterUserId || hasChatModeration(input.requesterUserId);
    const requesterAdmin = db.channelAdmins.find((row) => row.chatId === chat.id && row.userId === input.requesterUserId);
    if (!requesterIsOwner && !requesterAdmin?.canBan) throw new Error("You cannot unban members from this channel.");
    db.channelBans = db.channelBans.filter((ban) => !(ban.chatId === chat.id && ban.userId === input.targetUserId));
  });
  return getChannelDetails({ userId: input.requesterUserId, chatId: input.chatId });
}

const MESSAGE_PAGE_DEFAULT_LIMIT = 20;
const MESSAGE_PAGE_MAX_LIMIT = 80;

type MessageCursorPayload = {
  createdAt: string;
  id: string;
};

function encodeMessageCursor(payload: MessageCursorPayload): string {
  const json = JSON.stringify(payload);
  return Buffer.from(json, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeMessageCursor(raw?: string | null): MessageCursorPayload | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  try {
    const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
    const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
    const decoded = Buffer.from(`${normalized}${pad}`, "base64").toString("utf8");
    const parsed = JSON.parse(decoded) as Partial<MessageCursorPayload>;
    if (!parsed || typeof parsed.createdAt !== "string" || typeof parsed.id !== "string") return null;
    if (!parsed.createdAt.trim() || !parsed.id.trim()) return null;
    return { createdAt: parsed.createdAt, id: parsed.id };
  } catch {
    return null;
  }
}

function clampMessagePageLimit(value?: number): number {
  if (!Number.isFinite(value)) return MESSAGE_PAGE_DEFAULT_LIMIT;
  return Math.max(1, Math.min(MESSAGE_PAGE_MAX_LIMIT, Math.trunc(value as number)));
}

export async function listMessagesForChat(
  userId: string,
  chatId: string,
  options?: { limit?: number; before?: string; after?: string; around?: string; markSeen?: boolean }
): Promise<{ messages: MessageView[]; pageInfo: MessagePageInfo }> {
  const db = getDbConnection();
  const chat = getChatSql(db, chatId);
  if (!chat) throw new Error("Chat not found.");
  ensureMember(chat.memberIds, userId);

  const limit = clampMessagePageLimit(options?.limit);
  const beforeRaw = (options?.before ?? "").trim();
  const afterRaw = (options?.after ?? "").trim();
  const before = decodeMessageCursor(beforeRaw);
  const after = decodeMessageCursor(afterRaw);
  if (beforeRaw && !before) throw new Error("Invalid message cursor.");
  if (afterRaw && !after) throw new Error("Invalid message cursor.");
  if (before && after) throw new Error("Invalid message query.");

  if (options?.markSeen !== false) recordConversationRead(userId,chatId);

  let rows: SqlMessageRow[] = [];
  if (options?.around) {
    const target=db.prepare("SELECT created_at,id FROM messages WHERE id=? AND chat_id=? AND NOT EXISTS (SELECT 1 FROM message_deletions WHERE message_id=messages.id AND user_id=?)").get(options.around,chatId,userId) as {created_at:string;id:string}|undefined;
    if(!target)throw new Error("This message is no longer available.");
    const beforeRows=db.prepare(`SELECT m.* FROM messages m WHERE m.chat_id=? AND (m.created_at<? OR (m.created_at=? AND m.id<?)) AND NOT EXISTS (SELECT 1 FROM message_deletions md WHERE md.message_id=m.id AND md.user_id=?) ORDER BY m.created_at DESC,m.id DESC LIMIT ?`).all(chatId,target.created_at,target.created_at,target.id,userId,Math.floor(limit/2)) as SqlMessageRow[];
    const afterRows=db.prepare(`SELECT m.* FROM messages m WHERE m.chat_id=? AND (m.created_at>? OR (m.created_at=? AND m.id>=?)) AND NOT EXISTS (SELECT 1 FROM message_deletions md WHERE md.message_id=m.id AND md.user_id=?) ORDER BY m.created_at,m.id LIMIT ?`).all(chatId,target.created_at,target.created_at,target.id,userId,Math.ceil(limit/2)) as SqlMessageRow[];
    rows=[...beforeRows.reverse(),...afterRows];
  } else if (after) {
    rows = db.prepare(`
      SELECT m.*
      FROM messages m
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ? AND md.user_id IS NULL
        AND (m.created_at > ? OR (m.created_at = ? AND m.id > ?))
      ORDER BY m.created_at ASC, m.id ASC
      LIMIT ?
    `).all(userId, chatId, after.createdAt, after.createdAt, after.id, limit) as SqlMessageRow[];
  } else if (before) {
    rows = db.prepare(`
      SELECT m.*
      FROM messages m
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ? AND md.user_id IS NULL
        AND (m.created_at < ? OR (m.created_at = ? AND m.id < ?))
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ?
    `).all(userId, chatId, before.createdAt, before.createdAt, before.id, limit) as SqlMessageRow[];
    rows = rows.reverse();
  } else {
    rows = db.prepare(`
      SELECT m.*
      FROM messages m
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ? AND md.user_id IS NULL
      ORDER BY m.created_at DESC, m.id DESC
      LIMIT ?
    `).all(userId, chatId, limit) as SqlMessageRow[];
    rows = rows.reverse();
  }

  // A page boundary must not split an album into a partial selection.
  const pageAlbums=[...new Set(rows.map(row=>row.album_id).filter((id):id is string=>Boolean(id)))];
  if(pageAlbums.length){
    const related=db.prepare(`SELECT m.* FROM messages m WHERE m.chat_id=? AND m.album_id IN (${pageAlbums.map(()=>'?').join(',')}) AND NOT EXISTS(SELECT 1 FROM message_deletions md WHERE md.message_id=m.id AND md.user_id=?)`).all(chatId,...pageAlbums,userId) as SqlMessageRow[];
    rows=[...new Map([...rows,...related].map(row=>[row.id,row])).values()].sort((a,b)=>a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id));
  }
  const messages = hydrateMessagesFromRows(db, rows);
  const relatedUserIds = Array.from(new Set(messages.flatMap((m) => [m.senderId, m.forwardedFromUserId].filter(Boolean) as string[])));
  const privacyDb = await readDb({metadataOnly:true});
  const usersById = loadUserViewMap(db, Array.from(new Set([...chat.memberIds, ...relatedUserIds])), userId, privacyDb);
  if (chat.kind === "channel" && chat.showAdminNames === false) {
    const hiddenAdminIds = new Set([chat.ownerId, ...getChannelAdminsSql(db, chat.id).map((admin) => admin.user_id)]);
    for (const adminId of hiddenAdminIds) {
      if (!usersById.has(adminId)) continue;
      usersById.set(adminId, {
        displayName: "Channel Admin",
        username: chat.channelId ? `#${chat.channelId}` : "#channel",
        avatarUrl: chat.avatarUrl || ""
      });
    }
  }
  maskSupportStaff(chat.id,userId,usersById);
  const views = messages.map((message) => toMessageView(message, userId, usersById, chat.memberIds.length));

  const first = views[0];
  const last = views[views.length - 1];
  const oldestCursor = first ? encodeMessageCursor({ createdAt: first.createdAt, id: first.id }) : "";
  const newestCursor = last ? encodeMessageCursor({ createdAt: last.createdAt, id: last.id }) : "";

  let hasOlder = false;
  let hasNewer = false;

  if (first) {
    const olderRow = db.prepare(`
      SELECT 1
      FROM messages m
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ? AND md.user_id IS NULL
        AND (m.created_at < ? OR (m.created_at = ? AND m.id < ?))
      LIMIT 1
    `).get(userId, chatId, first.createdAt, first.createdAt, first.id) as { 1: number } | undefined;
    hasOlder = Boolean(olderRow);
  }

  if (last) {
    const newerRow = db.prepare(`
      SELECT 1
      FROM messages m
      LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
      WHERE m.chat_id = ? AND md.user_id IS NULL
        AND (m.created_at > ? OR (m.created_at = ? AND m.id > ?))
      LIMIT 1
    `).get(userId, chatId, last.createdAt, last.createdAt, last.id) as { 1: number } | undefined;
    hasNewer = Boolean(newerRow);
  }

  return {
    messages: views,
    pageInfo: {
      oldestCursor,
      newestCursor,
      hasOlder,
      hasNewer
    }
  };
}

export async function markMessagesSeenForUser(input: {
  userId: string;
  chatId: string;
  messageIds?: string[];
}): Promise<void> {
  const db = getDbConnection();
  const chat = getChatSql(db, input.chatId);
  if (!chat) throw new Error("Chat not found.");
  ensureMember(chat.memberIds, input.userId);

  recordConversationRead(input.userId,input.chatId,input.messageIds);
}

type CreateMessageInput = {
  replyToMessageId?:string;
  senderId: string;
  chatId: string;
  text?: string;
  file?: File;
  isVoice?: boolean;
  forceFile?: boolean;
  originalQuality?: boolean;
  durationSec?: number;
  waveform?: number[];
  clientMessageId?: string;
  assertTransferActive?: () => Promise<void>;
  albumId?: string;
  albumIndex?: number;
};
const messageSendsInFlight = new Map<string, { senderId: string; chatId: string; promise: Promise<MessageView> }>();
export async function createMessage(input: CreateMessageInput): Promise<MessageView> {
  if (input.albumId && (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.albumId) || !Number.isInteger(input.albumIndex) || input.albumIndex! < 0 || input.albumIndex! > 99)) throw new Error("Invalid album metadata.");
  const id = input.clientMessageId;
  if (!id) return createMessageImpl(input);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) throw new Error("Invalid client message ID.");
  const active = messageSendsInFlight.get(id);
  if (active) {
    if (active.senderId !== input.senderId || active.chatId !== input.chatId) throw new Error("Message ID already used.");
    return active.promise;
  }
  const promise = createMessageImpl(input);
  messageSendsInFlight.set(id, { senderId: input.senderId, chatId: input.chatId, promise });
  try { return await promise; } finally { messageSendsInFlight.delete(id); }
}
async function createMessageImpl(input: CreateMessageInput): Promise<MessageView> {
  const now = new Date().toISOString();
  const trimmedText = (input.text ?? "").trim();
  let createdMessage: StoredMessage | null = null;
  const messageId = input.clientMessageId || randomUUID();
  let preparedMedia: Awaited<ReturnType<typeof prepareMessageMedia>> | null = null;

  try {
    const db = getDbConnection();
    const chat = getChatSql(db, input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.senderId);
    validateReply(input.senderId,input.chatId,input.replyToMessageId);
    if (isAccountDeletionPending(input.senderId)) {
      throw new Error("Your account is scheduled for deletion. Cancel deletion before sending messages.");
    }
    const directPeerId = getDirectPeerId(chat, input.senderId);
    if (directPeerId && isBlockedPairSql(db, input.senderId, directPeerId)) throw new Error("You cannot send messages to this user.");
    if (chat.kind === "channel" && !canPostToChannelSql(db, chat, input.senderId)) {
      throw new Error("You do not have permission to post in this channel.");
    }
    if (input.albumId && db.prepare("SELECT id FROM messages WHERE album_id = ? AND (chat_id <> ? OR sender_id <> ?) LIMIT 1").get(input.albumId, input.chatId, input.senderId)) throw new Error("Album ID already used.");
    const existing = db.prepare("SELECT * FROM messages WHERE id = ? LIMIT 1").get(messageId) as SqlMessageRow | undefined;
    if (existing) {
      if (existing.chat_id !== input.chatId || existing.sender_id !== input.senderId) throw new Error("Message ID already used.");
      createdMessage = hydrateMessagesFromRows(db, [existing])[0];
    } else {
      if(input.file)assertUploadAllowed(input.senderId,input.file.size);
      preparedMedia = input.file ? await prepareMessageMedia({ chatId: input.chatId, messageId, file: input.file, isVoice: input.isVoice, forceFile: input.forceFile, originalQuality: input.originalQuality, durationSec: input.durationSec, waveform: input.waveform }) : null;
    if (!trimmedText && !preparedMedia) throw new Error("Message is empty.");
    if (input.albumId && (!preparedMedia || !["image", "video"].includes(preparedMedia.kind))) throw new Error("Albums require photos or videos.");
    const encryptedText = trimmedText ? encryptStoredText(trimmedText.slice(0, 4000)) : null;
    const encryptedFileName = preparedMedia?.fileName ? encryptStoredText(preparedMedia.fileName) : null;
    await input.assertTransferActive?.();
    await withDbTransaction(db => {
      const liveChat = getChatSql(db, input.chatId);
      if (!liveChat) throw new Error("This chat was removed. Start a new conversation to send a message.");
      ensureMember(liveChat.memberIds, input.senderId);
      if (input.albumId && db.prepare("SELECT id FROM messages WHERE album_id = ? AND (chat_id <> ? OR sender_id <> ?) LIMIT 1").get(input.albumId, input.chatId, input.senderId)) throw new Error("Album ID already used.");
      db.prepare(`
        INSERT INTO messages (
          id, chat_id, sender_id, kind,
          text_ciphertext, text_iv, text_tag, text_key_version,
          file_url,
          file_name_ciphertext, file_name_iv, file_name_tag, file_name_key_version,
          storage_file_name, mime_type, preview_storage_file_name, preview_mime_type, preview_width, preview_height, duration_sec, voice_waveform,
          forwarded_from_user_id, forwarded_from_message_id, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        messageId,
        chat.id,
        input.senderId,
        preparedMedia?.kind ?? "text",
        encryptedText?.ciphertext ?? null,
        encryptedText?.iv ?? null,
        encryptedText?.tag ?? null,
        encryptedText?.keyVersion ?? null,
        preparedMedia?.fileUrl ?? null,
        encryptedFileName?.ciphertext ?? null,
        encryptedFileName?.iv ?? null,
        encryptedFileName?.tag ?? null,
        encryptedFileName?.keyVersion ?? null,
        preparedMedia?.storageFileName ?? null,
        preparedMedia?.mimeType ?? null,
        preparedMedia?.previewStorageFileName ?? null,
        preparedMedia?.previewMimeType ?? null,
        preparedMedia?.previewWidth ?? null,
        preparedMedia?.previewHeight ?? null,
        preparedMedia?.durationSec ?? null,
        preparedMedia?.waveform?.length ? JSON.stringify(preparedMedia.waveform) : null,
        null,
        null,
        now
      );
      recordReply(messageId,input.replyToMessageId);
      if (input.albumId) db.prepare("UPDATE messages SET album_id = ?, album_index = ? WHERE id = ?").run(input.albumId, input.albumIndex, messageId);
      db.prepare("INSERT INTO message_seen (message_id, user_id) VALUES (?, ?)").run(messageId, input.senderId);
      recordMessageEvents(db, { id:messageId, chatId:chat.id, senderId:input.senderId, text:trimmedText.slice(0,4000), createdAt:now });
    });
    createdMessage = {
      id: messageId,
      albumId: input.albumId,
      albumIndex: input.albumIndex,
      chatId: chat.id,
      senderId: input.senderId,
      kind: preparedMedia?.kind ?? "text",
      text: trimmedText ? trimmedText.slice(0, 4000) : undefined,
      fileName: preparedMedia?.fileName,
      storageFileName: preparedMedia?.storageFileName,
      fileUrl: preparedMedia?.fileUrl,
      mimeType: preparedMedia?.mimeType,
      previewStorageFileName: preparedMedia?.previewStorageFileName,
      previewMimeType: preparedMedia?.previewMimeType,
      previewWidth: preparedMedia?.previewWidth,
      previewHeight: preparedMedia?.previewHeight,
      durationSec: preparedMedia?.durationSec,
      waveform: preparedMedia?.waveform,
      seenByUserIds: [input.senderId],
      createdAt: now
    };
    }
  } catch (error) {
    await cleanupPreparedMessageMedia(input.chatId, preparedMedia);
    throw error;
  }

  const created = createdMessage;
  if (!created) throw new Error("Unable to save message.");
  const db = getDbConnection();
  const chat = getChatSql(db, input.chatId);
  const privacyDb = await readDb({metadataOnly:true});
  const usersById = loadUserViewMap(db, chat?.memberIds ?? [input.senderId], input.senderId, privacyDb);
  if (chat?.kind === "channel" && chat.showAdminNames === false && isChannelAdminOrOwnerSql(db, chat, input.senderId)) {
    usersById.set(input.senderId, {
      displayName: "Channel Admin",
      username: chat.channelId ? `#${chat.channelId}` : "#channel",
      avatarUrl: chat.avatarUrl || ""
    });
  }
  return toMessageView(created, input.senderId, usersById, chat?.memberIds.length ?? 1);
}

export async function getMessageMediaForUser(input: {
  userId: string;
  chatId: string;
  messageId: string;
}) {
  const db = getDbConnection();
  const chat = getChatSql(db, input.chatId);
  if (!chat) throw new Error("Chat not found.");
  ensureMember(chat.memberIds, input.userId);
  const row = db.prepare(`
    SELECT m.*
    FROM messages m
    LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
    WHERE m.id = ? AND m.chat_id = ? AND md.user_id IS NULL
    LIMIT 1
  `).get(input.userId, input.messageId, input.chatId) as SqlMessageRow | undefined;
  const message = row ? hydrateMessagesFromRows(db, [row])[0] : null;
  if (!message || !message.fileUrl) {
    throw new Error("File not found.");
  }

  const storageName = messageStorageName(message);
  if (!storageName) {
    throw new Error("File metadata is invalid.");
  }

  const filePath = path.join(UPLOAD_ROOT, input.chatId, storageName);
  await fs.access(filePath);
  const stat = await fs.stat(filePath);

  const dispositionBase = safeFileName(message.fileName || storageName || "file.bin");
  const encodedName = encodeURIComponent(dispositionBase);
  const inline = message.kind === "image" || message.kind === "voice" || message.kind === "video";
  const contentDisposition = `${inline ? "inline" : "attachment"}; filename="${dispositionBase}"; filename*=UTF-8''${encodedName}`;

  return {
    filePath,
    kind:message.kind,
    fileName:message.fileName,
    mimeType: message.mimeType || maybeVoiceMimeFromExt(storageName) || "application/octet-stream",
    contentDisposition,
    contentLength: stat.size,
    etag: `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`,
    lastModified: stat.mtime.toUTCString()
  };
}

// Backfill old missing thumbnails only after membership checks, sharing concurrent requests.
let previewLane=0;
const previewLanes:Promise<unknown>[]=[Promise.resolve(),Promise.resolve()];
const previewBackfills=new Map<string,Promise<Pick<PreparedMessageMedia,'previewStorageFileName'|'previewMimeType'|'previewWidth'|'previewHeight'>>>();
async function backfillMessagePreview(message:StoredMessage) {
  const key=message.chatId+':'+message.id;
  const pending=previewBackfills.get(key);if(pending)return pending;
  if(previewBackfills.size>=64)throw Error('Preview temporarily busy.');
  const storage=messageStorageName(message);if(!storage)throw Error('Preview not found.');
  const lane=previewLane++%2;
  const task=previewLanes[lane].then(()=>maybeCreateMediaPreview({kind:message.kind,chatId:message.chatId,mediaPath:messageStoragePath(message.chatId,storage)}));
  previewLanes[lane]=task.catch(()=>undefined);
  previewBackfills.set(key,task);
  try {
    const preview=await task;if(!preview.previewStorageFileName)throw Error('Preview not found.');
    getDbConnection().prepare('UPDATE messages SET preview_storage_file_name=?,preview_mime_type=?,preview_width=?,preview_height=? WHERE id=? AND chat_id=?').run(preview.previewStorageFileName,preview.previewMimeType,preview.previewWidth??null,preview.previewHeight??null,message.id,message.chatId);
    return preview;
  } finally {previewBackfills.delete(key);}
}

export async function getMessagePreviewForUser(input: {
  userId: string;
  chatId: string;
  messageId: string;
}) {
  const db = getDbConnection();
  const chat = getChatSql(db, input.chatId);
  if (!chat) throw new Error("Chat not found.");
  ensureMember(chat.memberIds, input.userId);
  const row = db.prepare(`
    SELECT m.*
    FROM messages m
    LEFT JOIN message_deletions md ON md.message_id = m.id AND md.user_id = ?
    WHERE m.id = ? AND m.chat_id = ? AND md.user_id IS NULL
    LIMIT 1
  `).get(input.userId, input.messageId, input.chatId) as SqlMessageRow | undefined;
  const message = row ? hydrateMessagesFromRows(db, [row])[0] : null;
  if (!message || !['image','video'].includes(message.kind)) throw new Error('Preview not found.');
  let filePath=message.previewStorageFileName ? previewPathForChatFile(input.chatId,message.previewStorageFileName) : '';
  let stat=filePath ? await fs.stat(filePath).catch(()=>null) : null;
  if(!stat || !stat.isFile() || stat.size>24*1024) {
    const preview=await backfillMessagePreview(message);
    filePath=previewPathForChatFile(input.chatId,preview.previewStorageFileName!);
    stat=await fs.stat(filePath);
  }
  return {
    filePath,
    mimeType: message.previewMimeType || "image/jpeg",
    contentLength: stat.size,
    etag: `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`,
    lastModified: stat.mtime.toUTCString()
  };
}

export async function updateMessageText(input: {
  userId: string;
  chatId: string;
  messageId: string;
  text: string;
}): Promise<MessageView> {
  const clean = input.text.trim();
  if (!clean) throw new Error("Message text is empty.");
  let updated: StoredMessage | null = null;

  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    const msg = db.messages.find((m) => m.id === input.messageId && m.chatId === input.chatId);
    if (!msg) throw new Error("Message not found.");
    if (msg.senderId !== input.userId) throw new Error("Only message sender can edit.");
    if (msg.kind !== "text") throw new Error("Only text messages can be edited.");
    msg.text = editedReplyBody(msg.id,msg.text,clean.slice(0,4000));
    msg.editedAt = new Date().toISOString();
    updated = msg;
  });

  const db = await readDb();
  const chat = db.chats.find((c) => c.id === input.chatId);
  const msg = updated;
  if (!msg || !chat) throw new Error("Unable to edit message.");
  const usersById = new Map(db.users.map((u) => {
    const projected = toPublicUserForViewer(db, u, input.userId);
    return [
      u.id,
      {
        displayName: projected.displayName?.trim() || projected.username?.trim() || MASKED_FALLBACK_DISPLAY_NAME,
        username: projected.username?.trim() || MASKED_FALLBACK_USERNAME,
        avatarUrl: projected.avatarUrl || ""
      }
    ];
  }));
  return toMessageView(msg, input.userId, usersById, chat.memberIds.length);
}

export async function toggleMessageReaction(input: {
  userId: string;
  chatId: string;
  messageId: string;
  emoji: string;
}): Promise<MessageView> {
  const emoji = (input.emoji ?? "").trim();
  if (!emoji) throw new Error("Reaction emoji is required.");
  let updated: StoredMessage | null = null;

  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    if (!canReactInChannelState(db, chat, input.userId)) {
      throw new Error("Reactions are disabled in this channel.");
    }
    const msg = db.messages.find((m) => m.id === input.messageId && m.chatId === input.chatId);
    if (!msg) throw new Error("Message not found.");
    msg.reactions = msg.reactions ?? [];
    const myExisting = msg.reactions.find((r) => r.userId === input.userId) ?? null;
    msg.reactions = msg.reactions.filter((r) => r.userId !== input.userId);
    if (!myExisting || myExisting.emoji !== emoji) {
      msg.reactions.push({ emoji, userId: input.userId });
    }
    updated = msg;
  });

  const db = await readDb();
  const chat = db.chats.find((c) => c.id === input.chatId);
  const msg = updated;
  if (!msg || !chat) throw new Error("Unable to react message.");
  const usersById = new Map(db.users.map((u) => {
    const projected = toPublicUserForViewer(db, u, input.userId);
    return [
      u.id,
      {
        displayName: projected.displayName?.trim() || projected.username?.trim() || MASKED_FALLBACK_DISPLAY_NAME,
        username: projected.username?.trim() || MASKED_FALLBACK_USERNAME,
        avatarUrl: projected.avatarUrl || ""
      }
    ];
  }));
  return toMessageView(msg, input.userId, usersById, chat.memberIds.length);
}

export async function deleteMessageForUser(input: {
  userId: string;
  chatId: string;
  messageId: string;
  deleteForEveryone?: boolean;
}): Promise<void> {
  let removed: StoredMessage | null = null;
  const db = getDbConnection();
  const chat = getChatSql(db, input.chatId);
  if (!chat) throw new Error("Chat not found.");
  ensureMember(chat.memberIds, input.userId);
  const row = db.prepare("SELECT * FROM messages WHERE id = ? AND chat_id = ? LIMIT 1").get(input.messageId, input.chatId) as SqlMessageRow | undefined;
  const msg = row ? hydrateMessagesFromRows(db, [row])[0] : null;
  if (!msg) throw new Error("Message not found.");
  const canDeleteForEveryone = hasChatModeration(input.userId,db) || msg.senderId === input.userId || (!adminSupportThread(chat.id)&&chat.ownerId === input.userId) || canDeleteChannelMessageSql(db, chat, input.userId);
  if (input.deleteForEveryone) {
    if (!canDeleteForEveryone) throw new Error("You cannot delete this message for everyone.");
    removed = msg;
    db.transaction(()=>{
      if(hasChatModeration(input.userId,db)&&msg.senderId!==input.userId)logChatOverride(input.userId,'delete_message',input.messageId,db);
      recordModerationDeletion(db,input.chatId,input.messageId,input.userId,'everyone');
      db.prepare("DELETE FROM messages WHERE id = ? AND chat_id = ?").run(input.messageId, input.chatId);
    })();
  } else {
    db.transaction(()=>{
      recordModerationDeletion(db,input.chatId,input.messageId,input.userId,'self');
      db.prepare("INSERT OR IGNORE INTO message_deletions (message_id, user_id) VALUES (?, ?)").run(input.messageId, input.userId);
    })();
  }

  if (!removed) return;
  const storageName = messageStorageName(removed);
  if (storageName) {
    const filePath = messageStoragePath(input.chatId, storageName);
    try {
      await fs.unlink(filePath);
    } catch {
      // Ignore if media file is already missing.
    }
  }
  if (removed.previewStorageFileName) {
    const previewPath = previewPathForChatFile(input.chatId, removed.previewStorageFileName);
    try {
      await fs.unlink(previewPath);
    } catch {
      // Ignore if preview file is already missing.
    }
  }
}

export async function removeChatForUser(input: {
  userId: string;
  chatId: string;
  deleteForEveryone?: boolean;
}): Promise<void> {
  const sqlDb = getDbConnection();
  const sqlChat = getChatSql(sqlDb, input.chatId);
  if (!sqlChat) throw new Error("Chat not found.");
  ensureMember(sqlChat.memberIds, input.userId);
  if(sqlChat.kind==='channel'){await channelAction(input.userId,input.chatId,input.deleteForEveryone?'delete':'leave');return;}
  if (isSavedMessages(sqlChat, input.userId)) {
    throw new Error("Saved Messages cannot be removed.");
  }

  if (input.deleteForEveryone) {
    if (!(sqlChat.kind === "group" && (sqlChat.ownerId===input.userId || hasChatModeration(input.userId,sqlDb))) && (sqlChat.kind !== "direct" || sqlChat.memberIds.length !== 2)) throw new Error("Removing for both users is only available in a private chat.");
    const removedMedia = await withDbTransaction(sqlDb => {
      const current = getChatSql(sqlDb, input.chatId);
      if (!current) throw new Error("Chat not found.");
      ensureMember(current.memberIds, input.userId);
      if (!(current.kind === "group" && (current.ownerId===input.userId || hasChatModeration(input.userId,sqlDb))) && (current.kind !== "direct" || current.memberIds.length !== 2)) throw new Error("Removing for both users is only available in a private chat.");
      // Gather every media row, including messages previously hidden by either user.
      const rows = sqlDb.prepare("SELECT * FROM messages WHERE chat_id = ?").all(input.chatId) as SqlMessageRow[];
      const media = hydrateMessagesFromRows(sqlDb, rows);
      for(const row of rows)recordModerationDeletion(sqlDb,input.chatId,row.id,input.userId,'everyone');
      sqlDb.prepare("DELETE FROM user_activities WHERE chat_id = ?").run(input.chatId);
      sqlDb.prepare("DELETE FROM message_references WHERE message_id IN (SELECT id FROM messages WHERE chat_id=?)").run(input.chatId);
      sqlDb.prepare("DELETE FROM notification_events WHERE chat_id=?").run(input.chatId);
      sqlDb.prepare("DELETE FROM chat_notification_preferences WHERE chat_id=?").run(input.chatId);
      // Foreign keys cascade to messages, receipts, reactions, members and call signals.
      if(current.kind==='group')logChatOverride(input.userId,'delete_group',input.chatId,sqlDb);
      sqlDb.prepare("DELETE FROM chats WHERE id = ?").run(input.chatId);
      return media;
    });
    for (const message of removedMedia) {
      const storageName = messageStorageName(message);
      if (storageName) await fs.unlink(messageStoragePath(input.chatId, storageName)).catch(() => undefined);
      if (message.previewStorageFileName) await fs.unlink(previewPathForChatFile(input.chatId, message.previewStorageFileName)).catch(() => undefined);
    }
    return;
  }

  if (sqlChat.kind === "direct") {
    await withDbTransaction(sqlDb => {
      const current = getChatSql(sqlDb, input.chatId);
      if (!current) throw new Error("Chat not found.");
      ensureMember(current.memberIds, input.userId);
      const rows = sqlDb.prepare("SELECT id FROM messages WHERE chat_id = ?").all(input.chatId) as Array<{ id: string }>;
      const insertDeletion = sqlDb.prepare("INSERT OR IGNORE INTO message_deletions (message_id, user_id) VALUES (?, ?)");
      for (const row of rows) {
        recordModerationDeletion(sqlDb,input.chatId,row.id,input.userId,'self');
        insertDeletion.run(row.id, input.userId);
      }
    });

    return;
  }

  let removedMessages: StoredMessage[] = [];
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    if (isSavedMessages(chat, input.userId)) {
      throw new Error("Saved Messages cannot be removed.");
    }

    if (chat.kind === "direct") {
      removedMessages = db.messages.filter((m) => m.chatId === chat.id);
      db.messages = db.messages.filter((m) => m.chatId !== chat.id);
      db.calls = db.calls.filter((c) => c.chatId !== chat.id);
      db.chats = db.chats.filter((c) => c.id !== chat.id);
      return;
    }

    if(chat.kind==="group" && chat.ownerId===input.userId && chat.memberIds.length>1)throw Error("Transfer group ownership before leaving.");
    chat.memberIds = chat.memberIds.filter((id) => id !== input.userId);
    if (chat.memberIds.length === 0) {
      removedMessages = db.messages.filter((m) => m.chatId === chat.id);
      db.messages = db.messages.filter((m) => m.chatId !== chat.id);
      db.calls = db.calls.filter((c) => c.chatId !== chat.id);
      db.chats = db.chats.filter((c) => c.id !== chat.id);
      return;
    }

    if (chat.ownerId === input.userId) {
      chat.ownerId = chat.memberIds[0] ?? chat.ownerId;
    }
  });

  for (const msg of removedMessages) {
    const storageName = messageStorageName(msg);
    if (storageName) {
      const filePath = messageStoragePath(msg.chatId, storageName);
      try {
        await fs.unlink(filePath);
      } catch {
        // Ignore if media file is already missing.
      }
    }
    if (msg.previewStorageFileName) {
      const previewPath = previewPathForChatFile(msg.chatId, msg.previewStorageFileName);
      try {
        await fs.unlink(previewPath);
      } catch {
        // Ignore if preview file is already missing.
      }
    }
  }
}

export async function forwardMessageToChat(input: {
  userId: string;
  sourceChatId: string;
  messageId: string;
  targetChatId: string;
  forwardAlbumId?:string;
  adminSupportConfirmed?:boolean;
}): Promise<MessageView> {
  let created: StoredMessage | null = null;
  const db = getDbConnection();
  const sourceChat = getChatSql(db, input.sourceChatId);
  if (!sourceChat) throw new Error("Source chat not found.");
  ensureMember(sourceChat.memberIds, input.userId);
  const targetChat = getChatSql(db, input.targetChatId);
  if (!targetChat) throw new Error("Target chat not found.");
  ensureMember(targetChat.memberIds, input.userId);
  assertAdminSupportAccess(input.userId,input.sourceChatId);
  const supportTarget=assertAdminSupportAccess(input.userId,input.targetChatId);
  if(supportTarget&&input.adminSupportConfirmed!==true)throw Error('Confirm forwarding to Admin.');
  const sourceRow = db.prepare("SELECT * FROM messages WHERE id = ? AND chat_id = ? LIMIT 1").get(input.messageId, input.sourceChatId) as SqlMessageRow | undefined;
  const source = sourceRow ? hydrateMessagesFromRows(db, [sourceRow])[0] : null;
  if (!source) throw new Error("Message not found.");
  if(input.forwardAlbumId&&(!source.albumId||!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.forwardAlbumId)))throw Error('Invalid forwarded album.');
  if(input.forwardAlbumId&&db.prepare('SELECT 1 FROM messages WHERE album_id=? AND (chat_id<>? OR sender_id<>?)').get(input.forwardAlbumId,input.targetChatId,input.userId))throw Error('Album ID already used.');
  if (targetChat.kind === "group" && !supportTarget && !hasChatModeration(input.userId,db)) throw new Error("Forwarding to groups is not available.");
  const directPeerId = getDirectPeerId(targetChat, input.userId);
  if (directPeerId && isBlockedPairSql(db, input.userId, directPeerId)) throw new Error("You cannot forward to this user.");
  if (targetChat.kind === "channel" && !canPostToChannelSql(db, targetChat, input.userId)) {
    throw new Error("You do not have permission to post in this channel.");
  }
  const sourceOwnerId = source.forwardedFromUserId ?? source.senderId;
  const snapshot = await readDb();
  const targetAudienceIds = Array.from(new Set(targetChat.memberIds));
  // Original authors retain control of their own messages. Forwarded copies
  // still follow the original author's policy, rather than the copier's policy.
  const staffReply=isSupportStaffMessage(source.forwardedFromMessageId||source.id);
  const hasDeniedAudience = !staffReply && sourceOwnerId !== input.userId && targetAudienceIds.some((memberId) => !canForwardFromUserToTarget(snapshot, sourceOwnerId, memberId));
  if (hasDeniedAudience && !hasChatModeration(input.userId,db)) {
    throw new Error("This sender does not allow forwarding to this destination.");
  }

  if(hasChatModeration(input.userId,db))logChatOverride(input.userId,"forward_message",source.id,db);
  const now = new Date().toISOString();
  const cloned: StoredMessage = {
    id: randomUUID(),
    chatId: targetChat.id,
    senderId: input.userId,
    kind: source.kind,
    albumId:input.forwardAlbumId,albumIndex:input.forwardAlbumId?source.albumIndex:undefined,
    text: source.text,
    waveform: source.waveform,
    forwardedFromUserId: source.forwardedFromUserId ?? source.senderId,
    forwardedFromMessageId: source.forwardedFromMessageId ?? source.id,
    seenByUserIds: [input.userId],
    createdAt: now
  };

  if (source.fileUrl && source.storageFileName) {
    cloned.fileName = source.fileName;
    cloned.mimeType = source.mimeType;
    cloned.durationSec = source.durationSec;
    cloned.waveform = source.waveform;
    const ext = path.extname(source.storageFileName);
    const copiedName = `${Date.now()}-${randomBytes(5).toString("hex")}${ext || ""}`;
    cloned.storageFileName = copiedName;
    cloned.fileUrl = `/api/chats/${targetChat.id}/messages/${cloned.id}/file`;
    const fromPath = messageStoragePath(source.chatId, source.storageFileName);
    const toDir = path.join(UPLOAD_ROOT, targetChat.id);
    const toPath = messageStoragePath(targetChat.id, copiedName);
    await fs.mkdir(toDir, { recursive: true });
    await fs.copyFile(fromPath, toPath);
    if (source.previewStorageFileName) {
      const previewExt = path.extname(source.previewStorageFileName) || ".jpg";
      const copiedPreviewName = `${Date.now()}-${randomBytes(5).toString("hex")}-preview${previewExt}`;
      const fromPreviewPath = previewPathForChatFile(source.chatId, source.previewStorageFileName);
      const toPreviewPath = previewPathForChatFile(targetChat.id, copiedPreviewName);
      try {
        await fs.copyFile(fromPreviewPath, toPreviewPath);
        cloned.previewStorageFileName = copiedPreviewName;
        cloned.previewMimeType = source.previewMimeType;
        cloned.previewWidth = source.previewWidth;
        cloned.previewHeight = source.previewHeight;
      } catch {
        // Ignore missing preview.
      }
    }
  } else if (!cloned.text) {
    throw new Error("Cannot forward empty message.");
  }

  const encryptedText = cloned.text ? encryptStoredText(cloned.text) : null;
  const encryptedFileName = cloned.fileName ? encryptStoredText(cloned.fileName) : null;
  db.transaction(() => {
    if(input.forwardAlbumId&&db.prepare('SELECT 1 FROM messages WHERE album_id=? AND (chat_id<>? OR sender_id<>?)').get(input.forwardAlbumId,input.targetChatId,input.userId))throw Error('Album ID already used.');
    db.prepare(`
        INSERT INTO messages (
          id, chat_id, sender_id, kind,
          text_ciphertext, text_iv, text_tag, text_key_version,
          file_url,
          file_name_ciphertext, file_name_iv, file_name_tag, file_name_key_version,
          storage_file_name, mime_type, preview_storage_file_name, preview_mime_type, preview_width, preview_height, duration_sec, voice_waveform,
          forwarded_from_user_id, forwarded_from_message_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      cloned.id,
      cloned.chatId,
      cloned.senderId,
      cloned.kind,
      encryptedText?.ciphertext ?? null,
      encryptedText?.iv ?? null,
      encryptedText?.tag ?? null,
      encryptedText?.keyVersion ?? null,
      cloned.fileUrl ?? null,
      encryptedFileName?.ciphertext ?? null,
      encryptedFileName?.iv ?? null,
      encryptedFileName?.tag ?? null,
      encryptedFileName?.keyVersion ?? null,
      cloned.storageFileName ?? null,
      cloned.mimeType ?? null,
      cloned.previewStorageFileName ?? null,
      cloned.previewMimeType ?? null,
      cloned.previewWidth ?? null,
      cloned.previewHeight ?? null,
      cloned.durationSec ?? null,
      cloned.waveform?.length ? JSON.stringify(sanitizeWaveform(cloned.waveform)) : null,
      cloned.forwardedFromUserId ?? null,
      cloned.forwardedFromMessageId ?? null,
      cloned.createdAt
    );
    recordReply(cloned.id);
    if(cloned.albumId)db.prepare('UPDATE messages SET album_id=?,album_index=? WHERE id=?').run(cloned.albumId,cloned.albumIndex??0,cloned.id);
    db.prepare("INSERT INTO message_seen (message_id, user_id) VALUES (?, ?)").run(cloned.id, input.userId);
    recordMessageEvents(db, { id:cloned.id, chatId:cloned.chatId, senderId:input.userId, createdAt:cloned.createdAt, forwarded:true });
  })();
  created = cloned;

  const chat = targetChat;
  const msg = created;
  if (!msg || !chat) throw new Error("Unable to forward message.");
  const privacyDb = await readDb({metadataOnly:true});
  const usersById = loadUserViewMap(
    db,
    Array.from(new Set([...chat.memberIds, msg.forwardedFromUserId ?? ""])).filter(Boolean),
    input.userId,
    privacyDb
  );
  if (chat.kind === "channel" && chat.showAdminNames === false && isChannelAdminOrOwnerSql(db, chat, input.userId)) {
    usersById.set(input.userId, {
      displayName: "Channel Admin",
      username: chat.channelId ? `#${chat.channelId}` : "#channel",
      avatarUrl: chat.avatarUrl || ""
    });
  }
  return toMessageView(msg, input.userId, usersById, chat.memberIds.length);
}

function asCallView(call: StoredCallSession): CallSessionView {
  return {
    answeredAt:call.answeredAt, connectedAt:call.connectedAt,
    id: call.id,
    chatId: call.chatId,
    initiatorId: call.initiatorId,
    mediaIntent: call.mediaIntent,
    participants: call.participants ?? [],
    signals: call.signals ?? [],
    offerSdp: call.offerSdp,
    answerSdp: call.answerSdp,
    iceCandidates: call.iceCandidates,
    status: call.status,
    createdAt: call.createdAt,
    updatedAt: call.updatedAt,
    endedByUserId: call.endedByUserId
  };
}

/** Persistent chat timeline metadata; never expose SDP, ICE or credentials here. */
export function callHistoryForUser(userId:string,chatId:string):CallHistoryItem[]{
  const db=getDbConnection();
  if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,userId))throw Error('Access denied.');
  const rows=db.prepare('SELECT id,chat_id,initiator_id,media_intent,status,created_at,updated_at,answered_at,connected_at,ended_by_user_id FROM calls c WHERE chat_id=? AND NOT EXISTS(SELECT 1 FROM call_history_hidden h WHERE h.call_id=c.id AND h.user_id=?) ORDER BY created_at DESC,id DESC LIMIT 100').all(chatId,userId) as Record<string,unknown>[];
  const items:CallHistoryItem[]=rows.map(r=>({id:String(r.id),chatId:String(r.chat_id),initiatorId:String(r.initiator_id),mediaIntent:r.media_intent==='video'?'video':'audio',status:r.status as CallHistoryItem['status'],createdAt:String(r.created_at),updatedAt:String(r.updated_at),answeredAt:r.answered_at?String(r.answered_at):undefined,connectedAt:r.connected_at?String(r.connected_at):undefined,endedByUserId:r.ended_by_user_id?String(r.ended_by_user_id):undefined}));
  return items.map(call=>({...call,outcome:callOutcome(call)}));
}
export function deleteCallHistoryForUser(userId:string,chatId:string,callIds:string[]){
  const db=getDbConnection();
  if(!db.prepare('SELECT 1 FROM chat_members WHERE chat_id=? AND user_id=?').get(chatId,userId))throw Error('Access denied.');
  if(!Array.isArray(callIds)||!callIds.length||callIds.length>100||callIds.some(id=>typeof id!=='string'||id.length>100))throw Error('Invalid call selection.');
  db.transaction(()=>{
    const exists=db.prepare('SELECT 1 FROM calls WHERE chat_id=? AND id=?');
    const hide=db.prepare('INSERT OR IGNORE INTO call_history_hidden(user_id,call_id,created_at) VALUES(?,?,?)');
    for(const id of new Set(callIds)){if(!exists.get(chatId,id))throw Error('Call not found.');hide.run(userId,id,new Date().toISOString());}
  })();
}
export function touchCallPresence(userId:string,chatId:string,callId:string){
  const db=getDbConnection();
  if(!db.prepare("SELECT 1 FROM calls c JOIN chat_members m ON m.chat_id=c.chat_id WHERE c.id=? AND c.chat_id=? AND m.user_id=? AND c.status='active'").get(callId,chatId,userId))throw Error('Access denied.');
  db.prepare('INSERT INTO call_presence(call_id,user_id,last_seen_at) VALUES(?,?,?) ON CONFLICT(call_id,user_id) DO UPDATE SET last_seen_at=excluded.last_seen_at').run(callId,userId,new Date().toISOString());
}
function assertUsersAvailable(db:import('./types').DatabaseShape,userIds:string[],exceptChatId:string){
  const now=Date.now(),sql=getDbConnection();
  for(const current of db.calls){
    if(current.status==='ended')continue;
    const members=current.participants?.length?current.participants:db.chats.find(c=>c.id===current.chatId)?.memberIds??[];
    if(!members.some(id=>userIds.includes(id)))continue;
    if(current.status==='ringing'){
      if(now-Date.parse(current.createdAt)>=45000){current.status='ended';current.updatedAt=new Date().toISOString();continue;}
      if(current.chatId!==exceptChatId)throw Error('Call busy.');
      continue;
    }
    const present=(sql.prepare('SELECT user_id,last_seen_at FROM call_presence WHERE call_id=?').all(current.id) as {user_id:string;last_seen_at:string}[]).filter(row=>now-Date.parse(row.last_seen_at)<120000);
    if(current.chatId===exceptChatId)continue;
    const group=db.chats.find(c=>c.id===current.chatId)?.kind==='group';
    if(!group||present.some(row=>userIds.includes(row.user_id))||userIds.includes(current.initiatorId))throw Error('Call busy.');
  }
}
export async function markCallConnected(userId:string,chatId:string,callId:string){
  await withDbWrite(db=>{const chat=db.chats.find(c=>c.id===chatId);if(!chat)throw Error('Chat not found.');ensureMember(chat.memberIds,userId);const call=db.calls.find(c=>c.id===callId&&c.chatId===chatId);if(!call)throw Error('Call not found.');if(call.status!=='active')throw Error('Call is not active.');call.connectedAt??=new Date().toISOString();});
}

export async function getLatestCallForUser(userId: string, chatId: string): Promise<CallSessionView | null> {
  const db = await readDb();
  const chat = db.chats.find((c) => c.id === chatId);
  if (!chat) throw new Error("Chat not found.");
  ensureMember(chat.memberIds, userId);

  const call = db.calls
    .filter((c) => c.chatId === chatId && c.offerSdp !== "sfu:v1")
    .sort((a, b) => +new Date(b.updatedAt) - +new Date(a.updatedAt))[0];

  if(call?.status==='ringing'&&Date.now()-Date.parse(call.createdAt)>=45000){
    await withDbWrite(data=>{const current=data.calls.find(c=>c.id===call.id);if(current?.status==='ringing'&&Date.now()-Date.parse(current.createdAt)>=45000){current.status='ended';current.updatedAt=new Date().toISOString();current.endedByUserId=undefined;}});
    const latest=(await readDb()).calls.find(c=>c.id===call.id);return latest?asCallView(latest):null;
  }
  return call ? asCallView(call) : null;
}

export async function startCallOffer(input: {
  userId: string;
  chatId: string;
  offerSdp: string;
  callId?: string;
  mediaIntent?: "audio" | "video";
}): Promise<CallSessionView> {
  const cleanSdp = (input.offerSdp ?? "").trim();
  if (!cleanSdp) throw new Error("Offer SDP is required.");
  let created: StoredCallSession | null = null;

  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    if(chat.kind==='channel')throw Error('Calls are unavailable in channels.');
    requirePremiumCall(chat.memberIds);
    const directPeerId = getDirectPeerId(chat, input.userId);
    if (directPeerId && areUsersBlocked(db, input.userId, directPeerId)) {
      throw new Error("You cannot call this user.");
    }
    if (chat.memberIds.length < 2) throw new Error("Call needs at least two chat members.");
    const now = new Date().toISOString();
    const mediaIntent = input.mediaIntent === "video" ? "video" : "audio";

    if (input.callId) {
      const active = db.calls.find((c) => c.id === input.callId && c.chatId === input.chatId);
      if (!active) throw new Error("Call not found.");
      if (active.status === "ended") throw new Error("Call already ended.");
      if (!active.signals) active.signals = [];
      if (!active.participants) active.participants = chat.memberIds;
      active.offerSdp = cleanSdp;
      active.answerSdp = undefined;
      active.mediaIntent = mediaIntent;
      active.updatedAt = now;
      if (directPeerId) {
        active.signals.push({
          id: randomUUID(),
          fromUserId: input.userId,
          toUserId: directPeerId,
          type: "offer",
          payload: cleanSdp,
          createdAt: now
        });
      }
      if ((active.signals?.length ?? 0) > 5000) {
        active.signals!.splice(0, active.signals!.length - 5000);
      }
      created = active;
      return;
    }

    assertUsersAvailable(db,chat.memberIds,input.chatId);
    if(db.calls.some(c=>c.chatId===input.chatId&&c.status!=='ended'&&(c.status==='active'||Date.now()-Date.parse(c.createdAt)<45000)))throw Error('Call busy.');
    for (const c of db.calls) {
      if (c.chatId === input.chatId && c.status !== "ended") {
        c.status = "ended";
        c.endedByUserId = input.userId;
        c.updatedAt = now;
      }
    }

    const session: StoredCallSession = {
      id: randomUUID(),
      chatId: input.chatId,
      initiatorId: input.userId,
      mediaIntent,
      participants: chat.memberIds,
      signals: [],
      offerSdp: cleanSdp,
      answerSdp: undefined,
      iceCandidates: [],
      status: "ringing",
      createdAt: now,
      updatedAt: now
    };

    if (directPeerId) {
      session.signals?.push({
        id: randomUUID(),
        fromUserId: input.userId,
        toUserId: directPeerId,
        type: "offer",
        payload: cleanSdp,
        createdAt: now
      });
    }

    db.calls.push(session);
    created = session;
  });

  if (!created) throw new Error("Unable to start call.");
  return asCallView(created);
}

export async function answerCall(input: {
  userId: string;
  chatId: string;
  callId: string;
  answerSdp: string;
  offerSignalId?: string;
}): Promise<CallSessionView> {
  const cleanSdp = (input.answerSdp ?? "").trim();
  if (!cleanSdp) throw new Error("Answer SDP is required.");
  let updated: StoredCallSession | null = null;
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    if(chat.kind==='channel')throw Error('Calls are unavailable in channels.');
    requirePremiumCall(chat.memberIds);
    const directPeerId = getDirectPeerId(chat, input.userId);
    if (directPeerId && areUsersBlocked(db, input.userId, directPeerId)) {
      throw new Error("You cannot call this user.");
    }
    const call = db.calls.find((c) => c.id === input.callId && c.chatId === input.chatId);
    if (!call) throw new Error("Call not found.");
    if (!call.signals) call.signals = [];
    if (!call.participants) call.participants = chat.memberIds;
    if (call.status === "ended") throw new Error("Call already ended.");
    if (call.status === 'ringing' && Date.now()-Date.parse(call.createdAt)>=45000) throw new Error('Call timed out.');
    if (!call.offerSdp) throw new Error("Call offer is missing.");
    const offered=input.offerSignalId?call.signals.find(signal=>signal.id===input.offerSignalId&&signal.type==='offer'&&signal.toUserId===input.userId):[...call.signals].reverse().find(signal=>signal.type==='offer');
    if(input.offerSignalId&&!offered)throw new Error('Offer not found.');
    const offererId=offered?.fromUserId??call.initiatorId;
    if (offererId === input.userId) throw new Error("Cannot answer your own offer.");
    call.answerSdp = cleanSdp;
    call.answeredAt ??= new Date().toISOString();
    call.status = "active";
    call.updatedAt = new Date().toISOString();
    call.signals.push({
      id: randomUUID(),
      fromUserId: input.userId,
      toUserId: offererId,
      type: "answer",
      payload: cleanSdp,
      createdAt: call.updatedAt
    });
    if (call.signals.length > 5000) {
      call.signals.splice(0, call.signals.length - 5000);
    }
    updated = call;
  });
  if (!updated) throw new Error("Unable to answer call.");
  return asCallView(updated);
}

export async function addCallCandidate(input: {
  userId: string;
  chatId: string;
  callId: string;
  candidate: string;
}): Promise<CallSessionView> {
  const cleanCandidate = (input.candidate ?? "").trim();
  if (!cleanCandidate) throw new Error("ICE candidate is empty.");
  let updated: StoredCallSession | null = null;
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    const call = db.calls.find((c) => c.id === input.callId && c.chatId === input.chatId);
    if (!call) throw new Error("Call not found.");
    if (!call.signals) call.signals = [];
    if (!call.participants) call.participants = chat.memberIds;
    if (call.status === "ended") throw new Error("Call already ended.");
    if (call.iceCandidates.some((x) => x.userId === input.userId && x.candidate === cleanCandidate)) {
      updated = call;
      return;
    }

    call.iceCandidates.push({
      id: randomUUID(),
      userId: input.userId,
      candidate: cleanCandidate,
      createdAt: new Date().toISOString()
    });
    if (call.iceCandidates.length > MAX_CALL_CANDIDATES) {
      call.iceCandidates.splice(0, call.iceCandidates.length - MAX_CALL_CANDIDATES);
    }
    call.updatedAt = new Date().toISOString();
    updated = call;
  });
  if (!updated) throw new Error("Unable to add candidate.");
  return asCallView(updated);
}

export async function endCall(input: {
  userId: string;
  chatId: string;
  callId: string;
}): Promise<CallSessionView> {
  let updated: StoredCallSession | null = null;
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    ensureMember(chat.memberIds, input.userId);
    const call = db.calls.find((c) => c.id === input.callId && c.chatId === input.chatId);
    if (!call) throw new Error("Call not found.");
    if (call.status !== "ended") {
      call.status = "ended";
      call.endedByUserId = input.userId;
      call.updatedAt = new Date().toISOString();
    }
    updated = call;
  });
  if (!updated) throw new Error("Unable to end call.");
  return asCallView(updated);
}

export async function startGroupCall(input: {
  userId: string;
  chatId: string;
}): Promise<CallSessionView> {
  if(adminSupportThread(input.chatId))throw Error('Support conversation cannot be managed as a group.');
  let session: StoredCallSession | null = null;
  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Group call is only available in groups.");
    ensureMember(chat.memberIds, input.userId);
    assertGroupCallEnabled(input.chatId);
    requirePremiumCall(chat.memberIds);
    if (chat.memberIds.length < 2) throw new Error("Call needs at least two group members.");
    const now = new Date().toISOString();

    const active = db.calls.find((c) => c.chatId === input.chatId && c.status !== "ended");
    if (active) {
      active.status = "active";
      active.participants = chat.memberIds;
      active.signals = active.signals ?? [];
      active.updatedAt = now;
      session = active;
      return;
    }

    assertUsersAvailable(db,[input.userId],input.chatId);
    const created: StoredCallSession = {
      id: randomUUID(),
      chatId: input.chatId,
      initiatorId: input.userId,
      participants: chat.memberIds,
      signals: [],
      iceCandidates: [],
      status: "active",
      createdAt: now,
      updatedAt: now
    };
    db.calls.push(created);
    session = created;
  });

  if (!session) throw new Error("Unable to start group call.");
  return asCallView(session);
}

export async function addGroupCallSignal(input: {
  userId: string;
  chatId: string;
  callId: string;
  toUserId: string;
  signalType: "offer" | "answer" | "candidate" | "leave";
  payload: string;
}): Promise<CallSessionView> {
  const cleanPayload = (input.payload ?? "").trim();
  if (!cleanPayload && input.signalType !== "leave") {
    throw new Error("Signal payload is empty.");
  }
  let updated: StoredCallSession | null = null;

  await withDbWrite(async (db) => {
    const chat = db.chats.find((c) => c.id === input.chatId);
    if (!chat) throw new Error("Chat not found.");
    if (chat.kind !== "group") throw new Error("Group signaling is only available in groups.");
    ensureMember(chat.memberIds, input.userId);
    if (!chat.memberIds.includes(input.toUserId)) throw new Error("Signal target is not in group.");

    const call = db.calls.find((c) => c.id === input.callId && c.chatId === input.chatId);
    if (!call) throw new Error("Call not found.");
    if (call.status === "ended") throw new Error("Call already ended.");

    call.signals = call.signals ?? [];
    call.participants = call.participants ?? chat.memberIds;
    call.signals.push({
      id: randomUUID(),
      fromUserId: input.userId,
      toUserId: input.toUserId,
      type: input.signalType,
      payload: cleanPayload,
      createdAt: new Date().toISOString()
    });
    if (call.signals.length > 5000) {
      call.signals.splice(0, call.signals.length - 5000);
    }
    call.status = "active";
    call.updatedAt = new Date().toISOString();
    updated = call;
  });

  if (!updated) throw new Error("Unable to add group signal.");
  return asCallView(updated);
}


/** Account-scoped gallery pages across the entire chat, independent of loaded messages. */
export async function sharedMediaForChat(userId:string,chatId:string,kind:string,before?:string,query?:string){
 const db=getDbConnection(),chat=getChatSql(db,chatId);if(!chat)throw Error('Chat not found.');ensureMember(chat.memberIds,userId);
 if(!['all','image','video','file','voice','links','music'].includes(kind))throw Error('Invalid media category.');
 const visible="m.chat_id=? AND NOT EXISTS(SELECT 1 FROM message_deletions md WHERE md.message_id=m.id AND md.user_id=?)";
 const counts={image:0,video:0,file:0,voice:0,links:0,music:0};
 const musicPredicate = `m.kind='file' AND (COALESCE(lower(m.mime_type),'') LIKE 'audio/%' OR (${musicExtensions.map(ext=>`COALESCE(lower(m.storage_file_name),'') LIKE '%.${ext}'`).join(' OR ')}))`;
 for(const row of db.prepare(`SELECT m.kind,COUNT(*) count FROM messages m WHERE ${visible} GROUP BY m.kind`).all(chatId,userId) as {kind:string;count:number}[])if(row.kind in counts)counts[row.kind as keyof typeof counts]=row.count;
 counts.music = (db.prepare(`SELECT COUNT(*) count FROM messages m WHERE ${visible} AND ${musicPredicate}`).get(chatId,userId) as {count:number}).count;
 counts.file -= counts.music;
 const cursor=before?decodeMessageCursor(before):null;if(before&&!cursor)throw Error('Invalid media cursor.');
 // Text stays encrypted at rest. Inspect one row at a time; never add a plaintext link index.
 const linkRows:SqlMessageRow[]=[];
 if(query===undefined&&kind!=='all')for(const entry of db.prepare(`SELECT m.* FROM messages m WHERE ${visible} AND m.text_ciphertext IS NOT NULL ORDER BY m.created_at DESC,m.id DESC`).iterate(chatId,userId)){
  const row=entry as SqlMessageRow,text=displayMessageField(row.text_ciphertext,row.text_iv,row.text_tag,'')||'';
  if(!splitTextWithCodeBlocks(text).some(part=>part.type==='text'&&messageWebLinks(part.content).some(link=>link.href)))continue;counts.links++;
  if(kind==='links'&&linkRows.length<41&&(!cursor||row.created_at<cursor.createdAt||row.created_at===cursor.createdAt&&row.id<cursor.id))linkRows.push(row);
 }
 const categoryFilter=kind==='music'?musicPredicate:kind==='file'?`m.kind=? AND NOT (${musicPredicate})`:'m.kind=?';
 let rows:SqlMessageRow[]=[];
 if(query!==undefined||kind==='all'){
  const needle=(query??'').trim().normalize('NFKC').toLowerCase();
  if(needle.length>256)throw Error('Search is too long.');
  const filter=kind==='all'||kind==='links'?'1':categoryFilter;
  const args=[chatId,userId,...(['all','links','music'].includes(kind)?[]:[kind]),...(cursor?[cursor.createdAt,cursor.createdAt,cursor.id]:[])];
  const sql=`SELECT m.* FROM messages m WHERE ${visible} AND ${filter} ${cursor?'AND (m.created_at<? OR (m.created_at=? AND m.id<?))':''} ORDER BY m.created_at DESC,m.id DESC`;
  for(const entry of db.prepare(sql).iterate(...args)){
   const row=entry as SqlMessageRow;
   const body=displayMessageField(row.text_ciphertext,row.text_iv,row.text_tag,'')||'';
   if(kind==='links'&&!splitTextWithCodeBlocks(body).some(part=>part.type==='text'&&messageWebLinks(part.content).some(link=>link.href)))continue;
   const filename=displayMessageField(row.file_name_ciphertext,row.file_name_iv,row.file_name_tag,'')||'';
   if(needle&&![body,filename].some(value=>value.normalize('NFKC').toLowerCase().includes(needle)))continue;
   rows.push(row);if(rows.length===41)break;
  }
 }
 else rows=kind==='links'?linkRows:db.prepare(`SELECT m.* FROM messages m WHERE ${visible} AND ${categoryFilter} ${cursor?'AND (m.created_at<? OR (m.created_at=? AND m.id<?))':''} ORDER BY m.created_at DESC,m.id DESC LIMIT 41`).all(chatId,userId,...(kind==='music'?[]:[kind]),...(cursor?[cursor.createdAt,cursor.createdAt,cursor.id]:[])) as SqlMessageRow[];
 const hasMore=rows.length>40,page=rows.slice(0,40),messages=hydrateMessagesFromRows(db,page),privacyDb=await readDb({metadataOnly:true}),users=loadUserViewMap(db,Array.from(new Set([...chat.memberIds,...messages.map(m=>m.senderId)])),userId,privacyDb);
 if(chat.kind==='channel'&&chat.showAdminNames===false){for(const id of chat.memberIds)if(users.has(id))users.set(id,{displayName:'Channel Admin',username:chat.channelId?'#'+chat.channelId:'#channel',avatarUrl:chat.avatarUrl||''});}
 maskSupportStaff(chatId,userId,users);
 const last=page[page.length-1];return{counts,messages:messages.map(message=>toMessageView(message,userId,users,chat.memberIds.length)),nextCursor:hasMore&&last?encodeMessageCursor({createdAt:last.created_at,id:last.id}):null};
}
