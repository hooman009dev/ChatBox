"use client";
import {MusicMessage} from "../../app/MusicMessage";
import {MessageVideoEmbed} from "../../app/MessageVideoEmbed";
import {isMusicAttachment} from "@/lib/music-attachment";
import {AdminSupportIntro,AdminSupportInbox} from '../../app/AdminSupport';
import {parseCodeBlock,splitTextWithCodeBlocks,type TextPart} from '../../app/message-code';
import {ExportPermissionGate} from "../../app/ExportPermissionGate";
import {NetworkNotice} from "../../app/NetworkSettings";
import {TermsGate,ensureTerms} from "../../app/TermsGate";
import "../../app/release-113-polish.css";
import "../../app/release-115.css";
import { Chevron } from "../../app/Chevron";
import {useConversationActivity} from "../../app/useConversationActivity";
import {useNativeOffline} from "./connection";
import {nativeConfig} from "./runtime";
import "../../app/release-112.css";
import {AppDownload,openAppDownload} from "../../app/AppDownload";
import {publicOrigin} from "./runtime";
import {VoicePlayer} from "../../app/VoicePlayer";
import {LiveCallExperience} from "../../app/LiveCallExperience";
import {VerificationCodeInput} from '../../app/VerificationCodeInput';
import {IdentityExperience,GoogleContinue,PasswordRecoveryButton,EmailSecuritySettings,AccountEmailSettings,type EmailChallenge} from '../../app/IdentityExperience';
import type {SelfUser} from '../../lib/types';
import {compressPhoto, prepareVideo, discardPreparedVideo} from "@/lib/upload-policy";
import {uploadJob,stageUpload,discardResumableUpload,uploadFileKey} from "@/lib/transfer-client";
import {readVideoCache,hasVideoDownload,downloadVideo,storeUploadedVideo} from "../../app/video-download";
import {readChatScroll,forgetChatScroll,useChatScroll} from "../../app/chat-scroll";
import {fitCallVideo} from "../../app/call-video-layout";
import {playCallCue} from "../../app/call-audio";
import {CallHistoryCard} from "../../app/CallHistoryCard";
import {useCallDevices,callMicrophoneConstraints} from "../../app/call-devices";
import {CallRecovery,candidateMatchesDescription} from "../../app/call-recovery";
import {applyCallQuality,type CallQuality} from "../../app/call-quality";
import {mixShareAudio} from "../../app/share-audio";
import {CallPresentation} from "../../app/CallPresentation";
import {CallIcon} from "../../app/CallIcon";
import {CallCandidateOutbox,callLog,callError,resetCallLog,observeCallPeer} from '../../app/call-diagnostics';
import {createPortal} from "react-dom";
import {NativeAppSettings} from "../../app/NativeAppSettings";
import {MediaRuntime,MediaCacheControl} from "../../app/MediaRuntime";
import {PremiumAvatar} from "../../app/PremiumStar";
import {SiteSelect} from "../../app/SiteSelect";
import {CallEnded,type EndedCall} from "../../app/CallEnded";
import {ChannelSettings} from "../../app/ChannelSettings";
import {BanSupportInbox} from "../../app/BanSupport";
import {collectDeviceSignals} from "../../app/device-signals";

import { uiLabel, qualityLabel } from "../../app/ui-labels";
import { UnsavedChangesDialog } from "../../app/UnsavedChangesDialog";
import { readUnsavedDecision, rememberUnsavedDecision, unsavedDecisionKey, type UnsavedDecision } from "../../app/unsaved-changes";
import { orderChats } from "@/lib/chat-order";
import {isChatMuted} from '@/lib/mute-policy';
import {ChatMuteMenu} from '../../app/ChatMuteMenu';
import {PortraitChatGuard} from "../../app/PortraitChatGuard";
import {ReportUserDialog, type ReportTarget} from "../../app/ReportUserDialog";
import {SecuritySessionCard,ReportedDevices,type SecuritySessionRow} from "../../app/SecuritySessions";
import {parseWorkspaceLocation,workspaceLocationKey} from "../../app/workspace-location";
import {SessionReportDialog} from "../../app/SessionReportDialog";
import {AuthAtmosphere} from '../../app/AuthAtmosphere';
import {DrawnBrandMark} from '../../app/DrawnBrandMark';
import {pcmVolume,RecordingEnvelope} from "@/lib/audio-waveform";
import {useVoiceRecording} from "../../app/useVoiceRecording";
import {useChatDrafts} from '../../app/chat-drafts';
import {messageDayLabel} from '../../app/message-dates';
import {FriendPresence} from "../../app/FriendPresence";
import { ChatRowContents } from "../../app/ChatRowContents";
import { accountThemeKey, THEME_OWNER_KEY, LAST_SIGNUP_THEME_KEY, type AccountPreparation } from "../../app/welcome-policy";
import { onboardingProgressKey } from "../../app/onboarding-data";
import {readPhotoCache,storePhotoCache,clearPhotoCache} from "../../app/media-cache";
import {prepareExportFiles,discardExportDestination} from "../../app/export-destination";
import {DownloadQueue} from "../../app/download-queue";
import {DownloadTray} from "../../app/DownloadTray";
import {mediaGroupFor,expandSelectedAlbums} from "../../app/media-albums";
import { EmojiPicker } from "../../app/EmojiPicker";
import { EmojiText } from "../../app/EmojiText";
import {ExternalLinkGuard} from '../../app/ExternalLinkGuard';
import { MessageText } from "../../app/MessageText";
import { NotificationCenter, Toast } from "../../app/NotificationCenter";
import { PersonalContacts } from "../../app/PersonalContacts";
import { readEmojiDOM } from "../../app/emoji-text";
import { MessageEditor, type MessageEditorHandle } from "../../app/MessageEditor";
import { PresenceMenu, PresenceIcon } from "../../app/PresenceMenu";
import { UploadComposer, type UploadOptions } from "../../app/UploadComposer";
import { uploadLimitBytes, uploadSizeError } from "@/lib/upload-policy";
import { BrandMark, QualitySelector, useWorkspacePointerEffects } from "../../app/VisualEffects";
import { QualityGuidance, useAdaptiveQuality } from "../../app/AdaptiveQuality";
import { WallpaperPicker, useWallpaper } from "../../app/Wallpapers";
import {ExperimentalThemePanel,useExperimentalTheme} from '../../app/ExperimentalTheme';
import {isLocalThemeHost} from '../../app/experimental-theme';
import {RecordingWaveform,type RecordingWaveformHandle} from '../../app/RecordingWaveform';
import {prepareThemeSession} from '../../app/theme-session';
import {useThemeEdition} from '../../app/theme-edition';
import {useSunsetEvent} from '../../app/sunset-event';
import {VIVID_THEMES,type VividThemeId} from '../../app/vivid-themes';
import { AvatarImage } from "../../app/AvatarImage";
import { deliveryState } from "@/lib/message-delivery";
import { AvatarEditor, AvatarPreview, type AvatarDraft } from "../../app/AvatarEditor";
import { DiscoveryPanel, FloatingSettingsPanel } from "../../app/DiscoveryPanel";
import { RailIcon } from "../../app/RailIcon";
import {KeyboardViewport} from "../../app/KeyboardViewport";
import {ChannelPhotoCrop} from "../../app/ChannelPhotoCrop";
import {groupAvatarSource} from "../../app/group-avatar";
import {SharedMediaSummary,SharedMediaGallery} from "../../app/SharedMediaGallery";
import {warmDiscovery} from "../../app/discovery-cache";
import {BrandedVideo} from "../../app/BrandedVideo";
import {PhotoSurface} from "../../app/PhotoSurface";
import { MediaAlbum, formatFileSize as formatMediaFileSize } from "../../app/MediaAlbum";
import { groupMediaAlbums } from "../../app/media-albums";
import { buildMessageTimeline, pendingTextMessage, messageAvatarEnds } from "../../app/message-timeline";
import { UiIcon, IconLabel, channelOptionIcon } from "../../app/UiIcon";

import { ChangeEvent, FormEvent, MouseEvent, TouchEvent, WheelEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type SetStateAction } from "react";
import type { CallHistoryItem, CallSessionView, ChannelAdminPermissions, ChatListItem, FriendRequestView, MessagePageInfo, MessageView, PresenceMode, PublicChannel, PublicUser, SentFriendRequestView, StoredCallSignal } from "@/lib/types";
import type { NewLoginVerificationMode, PrivacySettings } from "@/lib/types";

type AuthMode = "login" | "register";
type SiteLanguage = "en" | "fa";
type LoginChallengeState = {
  challengeToken: string;
  expiresAt: string;
  resendAvailableAt: string;
  username: string;
} | null;
type AuthResponse =
  | EmailChallenge
  | { user: PublicUser }
  | { verificationRequired: true; challengeToken: string; expiresAt: string; resendAvailableAt: string };
type LoginAlertView = {
  id: string;
  informationOnly?: boolean;
  status: "pending" | "approved" | "denied" | "expired";
  created_at: string;
  device_name: string | null;
  browser: string | null;
  ip_address: string | null;
  approx_location: string | null;
  login_time: string | null;
  code?: string;
  codeIssuedAt?: string | null;
  codeExpiresAt?: string | null;
};
type MessageMenuState = { x: number; y: number; messageId: string; single?:boolean } | null;
type ChatMenuState = { x: number; y: number; chatId: string } | null;
type GroupModalMode = "create" | "add";
type GroupDetails = {
  id: string;
  title: string;
  avatarUrl: string;
  ownerId: string;
  members: PublicUser[];
};
type GroupMemberActionType = "ban" | "kick" | "promote-owner";
type GroupMemberActionState = {
  action: GroupMemberActionType;
  member: PublicUser;
} | null;
type ChannelMemberActionType = "kick" | "ban" | "unban";
type ChannelMemberActionState = {
  action: ChannelMemberActionType;
  member: PublicUser;
} | null;
type ChannelInfoTab = "overview" | "permissions" | "admins" | "members";
type ChannelCreateDraft = {
  title: string;
  channelId: string;
  isPrivate: boolean;
  showAdminNames: boolean;
  allowMemberMessages: boolean;
  allowMemberReactions: boolean;
  allowMemberLinkCopy: boolean;
};
type ReplyTarget = {
  messageId?: string;
  author: string;
  preview: string;
  fromMessageId?: string;
};
type DeleteModalState = {
  messageId: string;
  canDeleteForEveryone: boolean;
  peerLabel: string;
} | null;
type BlockConfirmState = {
  username: string;
  displayName: string;
  step: 1 | 2;
} | null;
type DeleteAccountConfirmState = {
  step: 1 | 2;
} | null;
type BulkDeleteModalState = {
  messageIds: string[];
  canDeleteForEveryone: boolean;
} | null;
type RemoveChatModalState = {
  action?:"leave"|"delete";
  chatId: string;
  title: string;
  peerLabel?: string;
} | null;
type RemoveFriendModalState = {
  username: string;
  displayName: string;
  avatarUrl?: string;
} | null;
type FriendActionState =
  | { kind: "send"; label: string; disabled: false }
  | { kind: "pending"; label: string; disabled: true; expiresAt: string; status: SentFriendRequestView["status"] }
  | { kind: "accept"; label: string; disabled: boolean; requestId: string }
  | { kind: "remove"; label: string; disabled: false };
type ImageViewerState = {
  messageId: string;
  url: string;
  originalUrl: string;
  alt: string;
  senderName: string;
  senderAvatarUrl?: string;
  kind: "image" | "video";
  createdAt: string;
  chatTitle: string;
  group: boolean;
  mediaIndex: number;
  mediaCount: number;
} | null;
type Point2D = { x: number; y: number };
type WorkspacePage = "chats" | "search" | "channels" | "friends" | "requests" | "settings" | "appearance" | "application" | "profile" | "editProfile" | "privacy" | "help";

type SiteColorTheme = "amethyst" | "cyan" | "rose" | "orange" | "green" | "aurora" | "black_glass" | "sunset" | "ocean" | "experimental";
type SelectionActionKind = "copy" | "forward" | "delete";
type ReplySwipeGestureState = {
  messageId: string;
  isMine: boolean;
  startX: number;
  startY: number;
  source: "mouse" | "touch";
  endX?:number;endY?:number;
};
type UserActivityState = {
  chatId: string;
  kind: "typing" | "recording" | "sending" | "choosing";
  updatedAt: string;
};
type ForwardTargetOption = {
  chatId: string;
  title: string;
  subtitle: string;
  avatarUrl?: string;
};
type PresenceRingState = "online" | "busy" | "away" | "offline" | "none";
type ImageViewerPanDragState = {
  startClientX: number;
  startClientY: number;
  startPanX: number;
  startPanY: number;
};
type ImageViewerPinchState = {
  startDistance: number;
  startZoom: number;
  startPan: Point2D;
  startCenter: Point2D;
};
type MediaInlineDownloadState = {
  fresh?: boolean;
  status: "idle" | "downloading" | "ready" | "error" | "cancelled";
  progress: number;
  objectUrl?: string;
};
type AvatarCropState = {
  src: string;
  fileName: string;
  mimeType: string;
};
type AvatarCropImageMeta = {
  width: number;
  height: number;
};
type AvatarCropPinchState = {
  startDistance: number;
  startZoom: number;
  startPan: Point2D;
  startCenter: Point2D;
};
type UploadComposePreviewKind = "image" | "video" | "file";
type PendingUploadCompose = {
  files: File[];
  asDocument: boolean;
  file: File;
  previewUrl: string;
  previewKind: UploadComposePreviewKind;
  targetChatId: string;
  description: string;
};
type PendingInlineUpload = {
  replyToMessageId?: string;
  preparedMediaToken?: string;
  preparedFile?: File;
  compressionFallback?: boolean;
  forceFile?: boolean;
  originalQuality?: boolean;
  albumId?: string;
  albumIndex?: number;
  id: string;
  chatId: string;
  fileName: string;
  fileSize: number;
  previewUrl: string;
  previewKind: UploadComposePreviewKind | "text";
  caption: string;
  progress: number;
  status: "uploading" | "failed";
  error?: string;
  file?: File;
  text?: string;
  createdAt: string;
};
type MessagePostOptions = {
  pendingId?: string;
  suppressGlobalTransferProgress?: boolean;
  suppressCancelError?: boolean;
  onUploadProgress?: (percent: number) => void;
  onUploadAbortReady?: (abort: () => void) => void;
};

type CachedChatsSnapshot = {
  version: number;
  userId: string;
  savedAt: number;
  activeChatId: string;
  etag?: string;
  chats: ChatListItem[];
};
type CachedMessagesChatEntry = {
  savedAt: number;
  etagByQuery?: Record<string, string>;
  pageInfo?: MessagePageInfo;
  messages: MessageView[];
};
type CachedMessagesSnapshot = {
  version: number;
  userId: string;
  chats: Record<string, CachedMessagesChatEntry>;
};
type MessageQueryMode = "latest" | "after" | "before" | "sync";
type PrivacyModalSection = "main" | "reported-devices" | "trusted-users" | "sessions" | "password" | "alerts" | "blocked-users";
type MessageContextActionIcon = "reply" | "edit" | "copy" | "download" | "forward" | "delete";
type ChannelInvitePayload = {
  title: string;
  token: string;
  link: string;
};

const MESSAGE_REACTIONS = [
  "\u{1F44D}", // ðŸ‘
  "\u{2764}\u{FE0F}", // ❤️
  "\u{1F602}", // ðŸ˜‚
  "\u{1F62E}", // ðŸ˜®
  "\u{1F622}", // ðŸ˜¢
  "\u{1F621}", // ðŸ˜¡
  "\u{1F389}", // ðŸŽ‰
  "\u{1F525}", // ðŸ”¥
  "\u{1F44F}" // ðŸ‘
];
const CALL_FEATURE_ENABLED = true;
const COLOR_THEME_STORAGE_KEY = "chatbox_color_theme";
const SITE_LANGUAGE_STORAGE_KEY = "chatbox_site_language";
const INLINE_MEDIA_READY_STORAGE_KEY = "chatbox_inline_media_ready_v1";
const CHATS_CACHE_STORAGE_KEY = "chatbox_cached_chats_v1";
const MESSAGES_CACHE_STORAGE_KEY = "chatbox_cached_messages_v1";
const CACHE_SCHEMA_VERSION = 6;
const CACHE_MAX_AGE_MS = 1000 * 60 * 30;
const CACHE_MAX_MESSAGE_CHATS = 5;
const CACHE_MAX_MESSAGES_SERIALIZED_SIZE = 900_000;
const MESSAGE_PAGE_LIMIT = 20;
const COLOR_THEME_OPTIONS: Array<{ id: SiteColorTheme; label: string; colors: [string, string] }> = [
  { id: "amethyst", label: "Amethyst", colors: ["#7E56D9", "#74A8F7"] },
  { id: "cyan", label: "Cyan", colors: ["#32B6D0", "#7EA0E8"] },
  { id: "rose", label: "Rose", colors: ["#D85C8A", "#B99BFF"] },
  { id: "orange", label: "Orange", colors: ["#D97832", "#F2C85C"] },
  { id: "green", label: "Green", colors: ["#36B86B", "#75DFA2"] },
  { id: "aurora", label: "Aurora", colors: ["#2EC4A6", "#F3C96B"] },
  { id: "black_glass", label: "Black Glass", colors: ["#202634", "#9EC8FF"] },
  { id: "sunset", label: "Red", colors: ["#FF6B4A", "#FF85A3"] },
  { id: "ocean", label: "Ocean", colors: ["#1E88E5", "#4DD0E1"] }
];
const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  groupInvites: "friends",
  messageForwarding: "everyone",
  onlineStatusVisibility: "everyone",
  profileVisibility: "everyone",
  onlineStatusSelectedUserIds: [],
  profileVisibilitySelectedUserIds: [],
  newLoginVerificationMode: "allow_ask_trusted",
  screenProtectionEnabled: false
};
const REPLY_SWIPE_TRIGGER_PX = 56;
const REPLY_SWIPE_VERTICAL_TOLERANCE_PX = 44;
const REPLY_SWIPE_SELECT_CANCEL_PX = 12;
const REPLY_SWIPE_VISUAL_MAX_PX = 72;
const IMAGE_VIEWER_ZOOM_MIN = 0;
const IMAGE_VIEWER_ZOOM_MAX = 300;
const IMAGE_VIEWER_ZOOM_STEP = 15;
const IMAGE_VIEWER_PAN_EPSILON = 0.1;
const AVATAR_CROP_ZOOM_MIN = 1;
const AVATAR_CROP_ZOOM_MAX = 4;
const AVATAR_CROP_ZOOM_STEP = 0.08;
const AVATAR_CROP_PAN_EPSILON = 0.1;

const SITE_I18N: Record<SiteLanguage, Record<string, string>> = {
  en: {
    language: "Language",
    english: "English",
    persian: "ÙØ§Ø±Ø³ÛŒ",
    loading: "Loading...",
    enterApprovalCode: "Enter Approval Code",
    approvalHelp: "A trusted CupTalk session must approve this login. Enter the 6-digit code shown in the hamburger menu.",
    signingInAs: "Signing in as",
    approvalCode: "Approval Code",
    codeExpired: "This code has expired. Request a new one.",
    codeExpiresIn: "Code expires in {seconds}s",
    welcome: "Welcome to CupTalk",
    createAccount: "Create Account",
    authSubtitle: "Enter username and password",
    username: "Username",
    name: "Name",
    password: "Password",
    checking: "Checking...",
    verifySignIn: "Verify and Sign In",
    resendCode: "Resend Code",
    resendCodeIn: "Resend Code in {seconds}s",
    useAnotherAccount: "Use another account",
    pleaseWait: "Please wait...",
    signIn: "Sign In",
    register: "Register",
    needAccount: "Need account?",
    haveAccount: "I have account",
    settings: "Settings",
    privacySecurity: "Privacy and Security",
    privacySecuritySub: "Visibility, sessions and login protection",
    myAccount: "My Account",
    myAccountSub: "Name, username, bio and status",
    help: "Help",
    helpSub: "Support, FAQ and quick guidance",
    friends: "Friends",
    friendsSub: "Your trusted contacts in one place",
    pendingRequests: "{count} pending request{plural}",
    editProfile: "Account",
    logout: "Logout",
    controlCenter: "Control Center",
    privacyIntroTitle: "Choose who can reach you and what they can see.",
    privacyIntroSub: "Review visibility, active sessions, password access and login approvals.",
    save: "Save",
    saving: "Saving...",
    enabled: "Enabled",
    disabled: "Disabled",
    displayName: "Display name",
    bio: "Bio",
    addBio: "Add bio",
    online: "online",
    busy: "busy",
    away: "away",
    offline: "offline"
  },
  fa: {
    language: "Ø²Ø¨Ø§Ù†",
    english: "English",
    persian: "ÙØ§Ø±Ø³ÛŒ",
    loading: "Ø¯Ø± Ø­Ø§Ù„ Ø¨Ø§Ø±Ú¯Ø°Ø§Ø±ÛŒ...",
    enterApprovalCode: "Ú©Ø¯ ØªØ§ÛŒÛŒØ¯ Ø±Ø§ ÙˆØ§Ø±Ø¯ Ú©Ù†",
    approvalHelp: "ÛŒÚ© Ù†Ø´Ø³Øª Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯ CupTalk Ø¨Ø§ÛŒØ¯ Ø§ÛŒÙ† ÙˆØ±ÙˆØ¯ Ø±Ø§ ØªØ§ÛŒÛŒØ¯ Ú©Ù†Ø¯. Ú©Ø¯ Û¶ Ø±Ù‚Ù…ÛŒ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ø´Ø¯Ù‡ Ø±Ø§ ÙˆØ§Ø±Ø¯ Ú©Ù†.",
    signingInAs: "ÙˆØ±ÙˆØ¯ Ø¨Ø§ Ø­Ø³Ø§Ø¨",
    approvalCode: "Ú©Ø¯ ØªØ§ÛŒÛŒØ¯",
    codeExpired: "Ø§ÛŒÙ† Ú©Ø¯ Ù…Ù†Ù‚Ø¶ÛŒ Ø´Ø¯Ù‡ Ø§Ø³Øª. ÛŒÚ© Ú©Ø¯ Ø¬Ø¯ÛŒØ¯ Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ú©Ù†.",
    codeExpiresIn: "Ø§Ù†Ù‚Ø¶Ø§ÛŒ Ú©Ø¯ ØªØ§ {seconds} Ø«Ø§Ù†ÛŒÙ‡",
    welcome: "Ø¨Ù‡ CupTalk Ø®ÙˆØ´ Ø¢Ù…Ø¯ÛŒ",
    createAccount: "Ø³Ø§Ø®Øª Ø­Ø³Ø§Ø¨",
    authSubtitle: "Ù†Ø§Ù… Ú©Ø§Ø±Ø¨Ø±ÛŒ Ùˆ Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ø±Ø§ ÙˆØ§Ø±Ø¯ Ú©Ù†",
    username: "Ù†Ø§Ù… Ú©Ø§Ø±Ø¨Ø±ÛŒ",
    name: "Ù†Ø§Ù…",
    password: "Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±",
    checking: "Ø¯Ø± Ø­Ø§Ù„ Ø¨Ø±Ø±Ø³ÛŒ...",
    verifySignIn: "ØªØ§ÛŒÛŒØ¯ Ùˆ ÙˆØ±ÙˆØ¯",
    resendCode: "Ø§Ø±Ø³Ø§Ù„ Ø¯ÙˆØ¨Ø§Ø±Ù‡ Ú©Ø¯",
    resendCodeIn: "Ø§Ø±Ø³Ø§Ù„ Ø¯ÙˆØ¨Ø§Ø±Ù‡ ØªØ§ {seconds} Ø«Ø§Ù†ÛŒÙ‡",
    useAnotherAccount: "Ø§Ø³ØªÙØ§Ø¯Ù‡ Ø§Ø² Ø­Ø³Ø§Ø¨ Ø¯ÛŒÚ¯Ø±",
    pleaseWait: "Ù„Ø·ÙØ§ ØµØ¨Ø± Ú©Ù†...",
    signIn: "ÙˆØ±ÙˆØ¯",
    register: "Ø«Ø¨Øª Ù†Ø§Ù…",
    needAccount: "Ø­Ø³Ø§Ø¨ Ù†Ø¯Ø§Ø±ÛŒØŸ",
    haveAccount: "Ø­Ø³Ø§Ø¨ Ø¯Ø§Ø±Ù…",
    settings: "ØªÙ†Ø¸ÛŒÙ…Ø§Øª",
    privacySecurity: "Ø­Ø±ÛŒÙ… Ø®ØµÙˆØµÛŒ Ùˆ Ø§Ù…Ù†ÛŒØª",
    privacySecuritySub: "Ù†Ù…Ø§ÛŒØ´ØŒ Ù†Ø´Ø³Øªâ€ŒÙ‡Ø§ Ùˆ Ù…Ø­Ø§ÙØ¸Øª ÙˆØ±ÙˆØ¯",
    myAccount: "Ø­Ø³Ø§Ø¨ Ù…Ù†",
    myAccountSub: "Ù†Ø§Ù…ØŒ Ù†Ø§Ù… Ú©Ø§Ø±Ø¨Ø±ÛŒØŒ Ø¨ÛŒÙˆ Ùˆ ÙˆØ¶Ø¹ÛŒØª",
    help: "Ø±Ø§Ù‡Ù†Ù…Ø§",
    helpSub: "Ù¾Ø´ØªÛŒØ¨Ø§Ù†ÛŒØŒ Ø³ÙˆØ§Ù„Ø§Øª Ùˆ Ø±Ø§Ù‡Ù†Ù…Ø§ÛŒ Ø³Ø±ÛŒØ¹",
    friends: "Ø¯ÙˆØ³ØªØ§Ù†",
    friendsSub: "Ù…Ø®Ø§Ø·Ø¨ÛŒÙ† Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯ ØªÙˆ",
    pendingRequests: "{count} Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø±",
    editProfile: "حساب",
    logout: "Ø®Ø±ÙˆØ¬",
    controlCenter: "Ù…Ø±Ú©Ø² Ú©Ù†ØªØ±Ù„",
    privacyIntroTitle: "Ø§Ù†ØªØ®Ø§Ø¨ Ú©Ù† Ú†Ù‡ Ú©Ø³Ø§Ù†ÛŒ Ø¨Ù‡ ØªÙˆ Ø¯Ø³ØªØ±Ø³ÛŒ Ø¯Ø§Ø´ØªÙ‡ Ø¨Ø§Ø´Ù†Ø¯ Ùˆ Ú†Ù‡ Ú†ÛŒØ²Ù‡Ø§ÛŒÛŒ Ø±Ø§ Ø¨Ø¨ÛŒÙ†Ù†Ø¯.",
    privacyIntroSub: "Ù†Ù…Ø§ÛŒØ´ØŒ Ù†Ø´Ø³Øªâ€ŒÙ‡Ø§ÛŒ ÙØ¹Ø§Ù„ØŒ Ø±Ù…Ø² Ø¹Ø¨ÙˆØ± Ùˆ ØªØ§ÛŒÛŒØ¯ ÙˆØ±ÙˆØ¯ Ø±Ø§ Ù…Ø¯ÛŒØ±ÛŒØª Ú©Ù†.",
    save: "Ø°Ø®ÛŒØ±Ù‡",
    saving: "Ø¯Ø± Ø­Ø§Ù„ Ø°Ø®ÛŒØ±Ù‡...",
    enabled: "فعال",
    disabled: "غیرفعال",
    displayName: "Ù†Ø§Ù… Ù†Ù…Ø§ÛŒØ´ÛŒ",
    bio: "Ø¨ÛŒÙˆ",
    addBio: "Ø¨ÛŒÙˆ Ø§Ø¶Ø§ÙÙ‡ Ú©Ù†",
    online: "Ø¢Ù†Ù„Ø§ÛŒÙ†",
    busy: "Ù…Ø´ØºÙˆÙ„",
    away: "Ø¯ÙˆØ± Ø§Ø² Ø¯Ø³ØªØ±Ø³",
    offline: "Ø¢ÙÙ„Ø§ÛŒÙ†"
  }
};

const SITE_I18N_EXTRA: Record<SiteLanguage, Record<string, string>> = {
  en: {
    languageShortEn: "EN",
    languageShortFa: "FA",
    helpSupportPlaceholder: "Support content will appear here.",
    helpFaqPlaceholder: "FAQ content will appear here.",
    friendRequests: "Friend Requests",
    noPendingInvites: "No pending invites",
    reviewPendingInvites: "Review pending invites",
    noFriendsYet: "No friends to show yet.",
    noPendingFriendRequests: "No pending friend requests.",
    expiresInMinutes: "expires in {minutes}m",
    ignore: "Ignore",
    deny: "Deny",
    accept: "Accept",
    noExactMatch: "No exact match",
    noMessagesYet: "No messages yet",
    savedMessages: "Saved Messages",
    newChannel: "New Channel",
    newGroup: "New Group",
    newMessage: "New Message",
    delete: "Delete",
    upload: "Upload",
    privateDiscovery: "Private Discovery",
    privateDiscoverySub: "When enabled, people can only find you with your user link.",
    userLink: "User Link",
    saveProfileOnce: "Save profile once to generate your link",
    copyLink: "Copy Link",
    changeLink: "Change Link",
    changing: "Changing...",
    renderQuality: "Render Quality",
    renderQualitySub: "Choose how much glow, tilt and motion the interface should render.",
    groupInvites: "Group Invites",
    messageForwarding: "Message Forwarding",
    onlineStatus: "Online Status",
    profileVisibility: "Profile Visibility",
    newLoginVerification: "New Login Verification",
    everyone: "Everyone",
    friendsOnly: "Friends Only",
    nobody: "Nobody",
    selectedUsers: "Selected Users",
    allowAskTrusted: "Allow + Ask Trusted",
    blockUntilApproved: "Block Until Approved",
    allowAlertOnly: "Allow + Alert Only",
    onlineStatusTrustedHint: "Online status visibility uses your Trusted Users list.",
    profileVisibilityTrustedHint: "Profile visibility uses your Trusted Users list.",
    trustedUsers: "Trusted Users",
    trustedUsersSub: "Selected users for profile and online visibility",
    activeSessions: "Active Sessions",
    activeSessionsSub: "Review and sign out devices",
    changePassword: "Change Password",
    changePasswordSub: "Refresh account credentials",
    newLoginAlerts: "New Login Alerts",
    newLoginAlertsSub: "Approve or deny suspicious logins",
    deleteAccount: "Delete Account",
    cancelAccountDeletion: "Cancel Account Deletion",
    deleteAccountSub: "Schedule account deletion or cancel a pending request",
    scheduledDeletionIn: "Scheduled deletion in {time}",
    addTrustedUser: "Add Trusted User",
    exactTrustedUserHint: "Use an exact @username or CupTalk profile link. This list is used when visibility is set to Selected Users.",
    remove: "Remove",
    createChannel: "Create Channel",
    channelName: "Channel Name",
    channelNamePlaceholder: "Channel name",
    channelId: "Channel ID",
    channelIdPlaceholder: "Test",
    channelSearchHint: "People search public channels with #id. Use 3-32 letters, numbers, or underscores.",
    overview: "Overview",
    permissions: "Permissions",
    admins: "Admins",
    members: "Members",
    public: "Public",
    privateId: "Private ID",
    channelLink: "Channel Link",
    hiddenByPermissions: "Hidden by permissions",
    copy: "Copy",
    regenerate: "Regenerate",
    saveOverview: "Save Overview",
    savePermissions: "Save Permissions",
    onlyChannelOwnerOverview: "Only channel owner can edit overview settings.",
    privateChannel: "Private Channel",
    privateChannelHint: "Hide from # search and allow discovery only by channel link.",
    showAdminNamesInfoHint: "Show real admin usernames instead of Channel Admin.",
    membersCanCopyIdLink: "Members Can Copy ID/Link",
    membersCanCopyIdLinkHint: "Allow members to see and copy #id and /c link.",
    private: "Private",
    privateHint: "Only people with the /c link can preview and join.",
    showAdminNames: "Show Admin Names",
    showAdminNamesHint: "Show real admin usernames on channel messages.",
    membersCanChat: "Members Can Chat",
    membersCanChatHint: "Members can post into the channel timeline.",
    membersCanReact: "Members Can React",
    membersCanReactHint: "Members can react to channel messages.",
    membersCanCopyLink: "Members Can Copy Link",
    membersCanCopyLinkHint: "Members can see and copy the channel id/link.",
    creating: "Creating...",
    cancel: "Cancel",
    createNewGroup: "Create New Group",
    addMembers: "Add Members",
    groupName: "Group Name",
    groupTitlePlaceholder: "Group title",
    addPeople: "Add people",
    groupSearchPlaceholder: "Search by @username, name, or profile link",
    eligiblePeopleHint: "Eligible people are shown automatically. Everyone users appear only after 5 messages each way, while friends-only users must already be your friend.",
    noMembersSelected: "No members selected yet.",
    noEligiblePeople: "No eligible people available yet.",
    noEligibleUser: "No eligible user found.",
    createGroup: "Create Group"
  },
  fa: {
    languageShortEn: "EN",
    languageShortFa: "FA",
    helpSupportPlaceholder: "Ù…Ø­ØªÙˆØ§ÛŒ Ù¾Ø´ØªÛŒØ¨Ø§Ù†ÛŒ Ø§ÛŒÙ†Ø¬Ø§ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯.",
    helpFaqPlaceholder: "Ù…Ø­ØªÙˆØ§ÛŒ Ø³ÙˆØ§Ù„Ø§Øª Ù¾Ø±ØªÚ©Ø±Ø§Ø± Ø§ÛŒÙ†Ø¬Ø§ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯.",
    friendRequests: "Ø¯Ø±Ø®ÙˆØ§Ø³Øªâ€ŒÙ‡Ø§ÛŒ Ø¯ÙˆØ³ØªÛŒ",
    noPendingInvites: "Ø¯Ø±Ø®ÙˆØ§Ø³ØªÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ù†ÛŒØ³Øª",
    reviewPendingInvites: "Ø¯Ø±Ø®ÙˆØ§Ø³Øªâ€ŒÙ‡Ø§ÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ø±Ø§ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ù†",
    noFriendsYet: "Ù‡Ù†ÙˆØ² Ø¯ÙˆØ³ØªÛŒ Ø¨Ø±Ø§ÛŒ Ù†Ù…Ø§ÛŒØ´ Ù†Ø¯Ø§Ø±ÛŒ.",
    noPendingFriendRequests: "Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø¯ÙˆØ³ØªÛŒ Ø¯Ø± Ø§Ù†ØªØ¸Ø§Ø± Ù†Ø¯Ø§Ø±ÛŒ.",
    expiresInMinutes: "Ø§Ù†Ù‚Ø¶Ø§ ØªØ§ {minutes} Ø¯Ù‚ÛŒÙ‚Ù‡ Ø¯ÛŒÚ¯Ø±",
    ignore: "Ù†Ø§Ø¯ÛŒØ¯Ù‡ Ú¯Ø±ÙØªÙ†",
    deny: "Ø±Ø¯ Ú©Ø±Ø¯Ù†",
    accept: "Ù‚Ø¨ÙˆÙ„ Ú©Ø±Ø¯Ù†",
    noExactMatch: "Ù†ØªÛŒØ¬Ù‡ Ø¯Ù‚ÛŒÙ‚ÛŒ Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯",
    noMessagesYet: "Ù‡Ù†ÙˆØ² Ù¾ÛŒØ§Ù…ÛŒ Ù†ÛŒØ³Øª",
    savedMessages: "Ù¾ÛŒØ§Ù…â€ŒÙ‡Ø§ÛŒ Ø°Ø®ÛŒØ±Ù‡â€ŒØ´Ø¯Ù‡",
    newChannel: "Ú©Ø§Ù†Ø§Ù„ Ø¬Ø¯ÛŒØ¯",
    newGroup: "Ú¯Ø±ÙˆÙ‡ Ø¬Ø¯ÛŒØ¯",
    newMessage: "Ù¾ÛŒØ§Ù… Ø¬Ø¯ÛŒØ¯",
    delete: "Ø­Ø°Ù",
    upload: "Ø¢Ù¾Ù„ÙˆØ¯",
    privateDiscovery: "Ú©Ø´Ù Ø®ØµÙˆØµÛŒ",
    privateDiscoverySub: "اگه روشنش کنی، فقط کسی که لینک پروفایلت رو داره می‌تونه پیدات کنه.",
    userLink: "Ù„ÛŒÙ†Ú© Ú©Ø§Ø±Ø¨Ø±",
    saveProfileOnce: "ÛŒÚ©â€ŒØ¨Ø§Ø± Ù¾Ø±ÙˆÙØ§ÛŒÙ„ Ø±Ø§ Ø°Ø®ÛŒØ±Ù‡ Ú©Ù† ØªØ§ Ù„ÛŒÙ†Ú© Ø³Ø§Ø®ØªÙ‡ Ø´ÙˆØ¯",
    copyLink: "Ú©Ù¾ÛŒ Ù„ÛŒÙ†Ú©",
    changeLink: "ØªØºÛŒÛŒØ± Ù„ÛŒÙ†Ú©",
    changing: "Ø¯Ø± Ø­Ø§Ù„ ØªØºÛŒÛŒØ±...",
    renderQuality: "Ú©ÛŒÙÛŒØª Ù†Ù…Ø§ÛŒØ´",
    renderQualitySub: "نورپردازی و حرکت‌های صفحه رو به سلیقه و توان دستگاهت تنظیم کن.",
    groupInvites: "Ø¯Ø¹ÙˆØª Ø¨Ù‡ Ú¯Ø±ÙˆÙ‡",
    messageForwarding: "ÙÙˆØ±ÙˆØ§Ø±Ø¯ Ù¾ÛŒØ§Ù…",
    onlineStatus: "ÙˆØ¶Ø¹ÛŒØª Ø¢Ù†Ù„Ø§ÛŒÙ†",
    profileVisibility: "Ù†Ù…Ø§ÛŒØ´ Ù¾Ø±ÙˆÙØ§ÛŒÙ„",
    newLoginVerification: "ØªØ§ÛŒÛŒØ¯ ÙˆØ±ÙˆØ¯ Ø¬Ø¯ÛŒØ¯",
    everyone: "Ù‡Ù…Ù‡",
    friendsOnly: "ÙÙ‚Ø· Ø¯ÙˆØ³ØªØ§Ù†",
    nobody: "Ù‡ÛŒÚ†â€ŒÚ©Ø³",
    selectedUsers: "Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Ù…Ù†ØªØ®Ø¨",
    allowAskTrusted: "Ø§Ø¬Ø§Ø²Ù‡ Ø¨Ø¯Ù‡ Ùˆ Ø§Ø² Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯Ù‡Ø§ Ø¨Ù¾Ø±Ø³",
    blockUntilApproved: "ØªØ§ ØªØ§ÛŒÛŒØ¯ØŒ ÙˆØ±ÙˆØ¯ Ø±Ø§ Ù…Ø³Ø¯ÙˆØ¯ Ú©Ù†",
    allowAlertOnly: "Ø§Ø¬Ø§Ø²Ù‡ Ø¨Ø¯Ù‡ Ùˆ ÙÙ‚Ø· Ù‡Ø´Ø¯Ø§Ø± Ø¨Ø¯Ù‡",
    onlineStatusTrustedHint: "Ù†Ù…Ø§ÛŒØ´ ÙˆØ¶Ø¹ÛŒØª Ø¢Ù†Ù„Ø§ÛŒÙ† Ø§Ø² ÙÙ‡Ø±Ø³Øª Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ø³ØªÙØ§Ø¯Ù‡ Ù…ÛŒâ€ŒÚ©Ù†Ø¯.",
    profileVisibilityTrustedHint: "Ù†Ù…Ø§ÛŒØ´ Ù¾Ø±ÙˆÙØ§ÛŒÙ„ Ø§Ø² ÙÙ‡Ø±Ø³Øª Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯ Ø§Ø³ØªÙØ§Ø¯Ù‡ Ù…ÛŒâ€ŒÚ©Ù†Ø¯.",
    trustedUsers: "Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯",
    trustedUsersSub: "Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Ù…Ù†ØªØ®Ø¨ Ø¨Ø±Ø§ÛŒ Ù†Ù…Ø§ÛŒØ´ Ù¾Ø±ÙˆÙØ§ÛŒÙ„ Ùˆ ÙˆØ¶Ø¹ÛŒØª Ø¢Ù†Ù„Ø§ÛŒÙ†",
    activeSessions: "Ù†Ø´Ø³Øªâ€ŒÙ‡Ø§ÛŒ ÙØ¹Ø§Ù„",
    activeSessionsSub: "Ø¯Ø³ØªÚ¯Ø§Ù‡â€ŒÙ‡Ø§ Ø±Ø§ Ø¨Ø±Ø±Ø³ÛŒ ÛŒØ§ Ø®Ø§Ø±Ø¬ Ú©Ù†",
    changePassword: "ØªØºÛŒÛŒØ± Ø±Ù…Ø² Ø¹Ø¨ÙˆØ±",
    changePasswordSub: "Ø§Ø·Ù„Ø§Ø¹Ø§Øª ÙˆØ±ÙˆØ¯ Ø­Ø³Ø§Ø¨ Ø±Ø§ ØªØ§Ø²Ù‡ Ú©Ù†",
    newLoginAlerts: "Ù‡Ø´Ø¯Ø§Ø±Ù‡Ø§ÛŒ ÙˆØ±ÙˆØ¯ Ø¬Ø¯ÛŒØ¯",
    newLoginAlertsSub: "ÙˆØ±ÙˆØ¯Ù‡Ø§ÛŒ Ù…Ø´Ú©ÙˆÚ© Ø±Ø§ ØªØ§ÛŒÛŒØ¯ ÛŒØ§ Ø±Ø¯ Ú©Ù†",
    deleteAccount: "Ø­Ø°Ù Ø­Ø³Ø§Ø¨",
    cancelAccountDeletion: "Ù„ØºÙˆ Ø­Ø°Ù Ø­Ø³Ø§Ø¨",
    deleteAccountSub: "زمان‌بندی حذف حساب و لغو درخواست",
    scheduledDeletionIn: "Ø­Ø°Ù Ø¨Ø±Ù†Ø§Ù…Ù‡â€ŒØ±ÛŒØ²ÛŒâ€ŒØ´Ø¯Ù‡ ØªØ§ {time}",
    addTrustedUser: "Ø§ÙØ²ÙˆØ¯Ù† Ú©Ø§Ø±Ø¨Ø± Ù…ÙˆØ±Ø¯ Ø§Ø¹ØªÙ…Ø§Ø¯",
    exactTrustedUserHint: "ÛŒÚ© @username Ø¯Ù‚ÛŒÙ‚ ÛŒØ§ Ù„ÛŒÙ†Ú© Ù¾Ø±ÙˆÙØ§ÛŒÙ„ CupTalk ÙˆØ§Ø±Ø¯ Ú©Ù†. Ø§ÛŒÙ† ÙÙ‡Ø±Ø³Øª ÙˆÙ‚ØªÛŒ Ø§Ø³ØªÙØ§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯ Ú©Ù‡ Ù†Ù…Ø§ÛŒØ´ Ø±ÙˆÛŒ Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Ù…Ù†ØªØ®Ø¨ Ø¨Ø§Ø´Ø¯.",
    remove: "Ø­Ø°Ù",
    createChannel: "Ø³Ø§Ø®Øª Ú©Ø§Ù†Ø§Ù„",
    channelName: "Ù†Ø§Ù… Ú©Ø§Ù†Ø§Ù„",
    channelNamePlaceholder: "Ù†Ø§Ù… Ú©Ø§Ù†Ø§Ù„",
    channelId: "Ø´Ù†Ø§Ø³Ù‡ Ú©Ø§Ù†Ø§Ù„",
    channelIdPlaceholder: "Test",
    channelSearchHint: "Ú©Ø§Ù†Ø§Ù„â€ŒÙ‡Ø§ÛŒ Ø¹Ù…ÙˆÙ…ÛŒ Ø¨Ø§ #id Ø¬Ø³ØªØ¬Ùˆ Ù…ÛŒâ€ŒØ´ÙˆÙ†Ø¯. Ø§Ø² Û³ ØªØ§ Û³Û² Ø­Ø±ÙØŒ Ø¹Ø¯Ø¯ ÛŒØ§ underscore Ø§Ø³ØªÙØ§Ø¯Ù‡ Ú©Ù†.",
    overview: "Ù†Ù…Ø§ÛŒ Ú©Ù„ÛŒ",
    permissions: "Ø¯Ø³ØªØ±Ø³ÛŒâ€ŒÙ‡Ø§",
    admins: "Ø§Ø¯Ù…ÛŒÙ†â€ŒÙ‡Ø§",
    members: "Ø§Ø¹Ø¶Ø§",
    public: "Ø¹Ù…ÙˆÙ…ÛŒ",
    privateId: "Ø´Ù†Ø§Ø³Ù‡ Ø®ØµÙˆØµÛŒ",
    channelLink: "Ù„ÛŒÙ†Ú© Ú©Ø§Ù†Ø§Ù„",
    hiddenByPermissions: "Ø¨Ù‡â€ŒØ®Ø§Ø·Ø± Ø¯Ø³ØªØ±Ø³ÛŒâ€ŒÙ‡Ø§ Ù…Ø®ÙÛŒ Ø§Ø³Øª",
    copy: "Ú©Ù¾ÛŒ",
    regenerate: "Ø³Ø§Ø®Øª Ù„ÛŒÙ†Ú© Ø¬Ø¯ÛŒØ¯",
    saveOverview: "Ø°Ø®ÛŒØ±Ù‡ Ù†Ù…Ø§ÛŒ Ú©Ù„ÛŒ",
    savePermissions: "Ø°Ø®ÛŒØ±Ù‡ Ø¯Ø³ØªØ±Ø³ÛŒâ€ŒÙ‡Ø§",
    onlyChannelOwnerOverview: "ÙÙ‚Ø· Ù…Ø§Ù„Ú© Ú©Ø§Ù†Ø§Ù„ Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ø¯ ØªÙ†Ø¸ÛŒÙ…Ø§Øª Ù†Ù…Ø§ÛŒ Ú©Ù„ÛŒ Ø±Ø§ ÙˆÛŒØ±Ø§ÛŒØ´ Ú©Ù†Ø¯.",
    privateChannel: "Ú©Ø§Ù†Ø§Ù„ Ø®ØµÙˆØµÛŒ",
    privateChannelHint: "Ø§Ø² Ø¬Ø³ØªØ¬ÙˆÛŒ # Ù…Ø®ÙÛŒ Ø´ÙˆØ¯ Ùˆ ÙÙ‚Ø· Ø¨Ø§ Ù„ÛŒÙ†Ú© Ú©Ø§Ù†Ø§Ù„ Ù‚Ø§Ø¨Ù„ Ù¾ÛŒØ¯Ø§ Ø´Ø¯Ù† Ø¨Ø§Ø´Ø¯.",
    showAdminNamesInfoHint: "Ù†Ø§Ù… ÙˆØ§Ù‚Ø¹ÛŒ Ø§Ø¯Ù…ÛŒÙ†â€ŒÙ‡Ø§ Ø¨Ù‡â€ŒØ¬Ø§ÛŒ Channel Admin Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ø´ÙˆØ¯.",
    membersCanCopyIdLink: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ø´Ù†Ø§Ø³Ù‡/Ù„ÛŒÙ†Ú© Ø±Ø§ Ú©Ù¾ÛŒ Ú©Ù†Ù†Ø¯",
    membersCanCopyIdLinkHint: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ #id Ùˆ Ù„ÛŒÙ†Ú© /c Ø±Ø§ Ø¨Ø¨ÛŒÙ†Ù†Ø¯ Ùˆ Ú©Ù¾ÛŒ Ú©Ù†Ù†Ø¯.",
    private: "Ø®ØµÙˆØµÛŒ",
    privateHint: "ÙÙ‚Ø· Ú©Ø³Ø§Ù†ÛŒ Ú©Ù‡ Ù„ÛŒÙ†Ú© /c Ø±Ø§ Ø¯Ø§Ø±Ù†Ø¯ Ù…ÛŒâ€ŒØªÙˆØ§Ù†Ù†Ø¯ Ù¾ÛŒØ´â€ŒÙ†Ù…Ø§ÛŒØ´ Ø±Ø§ Ø¨Ø¨ÛŒÙ†Ù†Ø¯ Ùˆ Ø¹Ø¶Ùˆ Ø´ÙˆÙ†Ø¯.",
    showAdminNames: "Ù†Ù…Ø§ÛŒØ´ Ù†Ø§Ù… Ø§Ø¯Ù…ÛŒÙ†â€ŒÙ‡Ø§",
    showAdminNamesHint: "Ù†Ø§Ù… ÙˆØ§Ù‚Ø¹ÛŒ Ø§Ø¯Ù…ÛŒÙ†â€ŒÙ‡Ø§ Ø±ÙˆÛŒ Ù¾ÛŒØ§Ù…â€ŒÙ‡Ø§ÛŒ Ú©Ø§Ù†Ø§Ù„ Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ø´ÙˆØ¯.",
    membersCanChat: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ú†Øª Ú©Ù†Ù†Ø¯",
    membersCanChatHint: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ø¯Ø§Ø®Ù„ ØªØ§ÛŒÙ…â€ŒÙ„Ø§ÛŒÙ† Ú©Ø§Ù†Ø§Ù„ Ù¾Ø³Øª Ø¨Ú¯Ø°Ø§Ø±Ù†Ø¯.",
    membersCanReact: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ø±ÛŒâ€ŒØ§Ú©Ø´Ù† Ø¨Ø¯Ù‡Ù†Ø¯",
    membersCanReactHint: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ø¨Ù‡ Ù¾ÛŒØ§Ù…â€ŒÙ‡Ø§ÛŒ Ú©Ø§Ù†Ø§Ù„ Ø±ÛŒâ€ŒØ§Ú©Ø´Ù† Ø¨Ø¯Ù‡Ù†Ø¯.",
    membersCanCopyLink: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ù„ÛŒÙ†Ú© Ø±Ø§ Ú©Ù¾ÛŒ Ú©Ù†Ù†Ø¯",
    membersCanCopyLinkHint: "Ø§Ø¹Ø¶Ø§ Ø¨ØªÙˆØ§Ù†Ù†Ø¯ Ø´Ù†Ø§Ø³Ù‡ Ùˆ Ù„ÛŒÙ†Ú© Ú©Ø§Ù†Ø§Ù„ Ø±Ø§ Ø¨Ø¨ÛŒÙ†Ù†Ø¯ Ùˆ Ú©Ù¾ÛŒ Ú©Ù†Ù†Ø¯.",
    creating: "Ø¯Ø± Ø­Ø§Ù„ Ø³Ø§Ø®Øª...",
    cancel: "Ù„ØºÙˆ",
    createNewGroup: "Ø³Ø§Ø®Øª Ú¯Ø±ÙˆÙ‡ Ø¬Ø¯ÛŒØ¯",
    addMembers: "Ø§ÙØ²ÙˆØ¯Ù† Ø§Ø¹Ø¶Ø§",
    groupName: "Ù†Ø§Ù… Ú¯Ø±ÙˆÙ‡",
    groupTitlePlaceholder: "Ø¹Ù†ÙˆØ§Ù† Ú¯Ø±ÙˆÙ‡",
    addPeople: "Ø§ÙØ²ÙˆØ¯Ù† Ø§ÙØ±Ø§Ø¯",
    groupSearchPlaceholder: "Ø¬Ø³ØªØ¬Ùˆ Ø¨Ø§ @usernameØŒ Ù†Ø§Ù… ÛŒØ§ Ù„ÛŒÙ†Ú© Ù¾Ø±ÙˆÙØ§ÛŒÙ„",
    eligiblePeopleHint: "Ø§ÙØ±Ø§Ø¯ ÙˆØ§Ø¬Ø¯ Ø´Ø±Ø§ÛŒØ· Ø®ÙˆØ¯Ú©Ø§Ø± Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆÙ†Ø¯. Ú©Ø§Ø±Ø¨Ø±Ø§Ù† Everyone ÙÙ‚Ø· Ø¨Ø¹Ø¯ Ø§Ø² Ûµ Ù¾ÛŒØ§Ù… Ø¯ÙˆØ·Ø±ÙÙ‡ Ù…ÛŒâ€ŒØ¢ÛŒÙ†Ø¯ Ùˆ Ú©Ø§Ø±Ø¨Ø±Ø§Ù† friends-only Ø¨Ø§ÛŒØ¯ Ø§Ø² Ù‚Ø¨Ù„ Ø¯ÙˆØ³ØªØª Ø¨Ø§Ø´Ù†Ø¯.",
    noMembersSelected: "Ù‡Ù†ÙˆØ² Ø¹Ø¶ÙˆÛŒ Ø§Ù†ØªØ®Ø§Ø¨ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.",
    noEligiblePeople: "ÙØ¹Ù„Ø§ ÙØ±Ø¯ ÙˆØ§Ø¬Ø¯ Ø´Ø±Ø§ÛŒØ·ÛŒ ÙˆØ¬ÙˆØ¯ Ù†Ø¯Ø§Ø±Ø¯.",
    noEligibleUser: "Ú©Ø§Ø±Ø¨Ø± ÙˆØ§Ø¬Ø¯ Ø´Ø±Ø§ÛŒØ·ÛŒ Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯.",
    createGroup: "Ø³Ø§Ø®Øª Ú¯Ø±ÙˆÙ‡"
  }
};

function interpolateText(template: string, values?: Record<string, string | number>) {
  const normalizedTemplate = normalizeI18nText(template);
  if (!values) return normalizedTemplate;
  return normalizedTemplate.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));
}

const WINDOWS_1252_REVERSE_MAP: Record<number, number> = {
  0x20ac: 0x80,
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85,
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f
};

function normalizeI18nText(value: string) {
  if (!/[ØÙÛÚâ]/.test(value)) return value;
  const bytes = Array.from(value, (char) => {
    const codePoint = char.codePointAt(0) ?? 0;
    return codePoint <= 0xff ? codePoint : WINDOWS_1252_REVERSE_MAP[codePoint] ?? codePoint;
  });
  try {
    return new TextDecoder().decode(new Uint8Array(bytes));
  } catch {
    return value;
  }
}

const ATTACH_MENU = [
  { label: "Photo or Video", path: "M5 18h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2zm1.5-3.5l3.1-3.2 2.2 2.4 3.5-3.7 3.2 4.5" },
  { label: "File", path: "M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM14 3.5V8h4" }
];

function hasDragFiles(dataTransfer: DataTransfer | null): boolean {
  if (!dataTransfer) return false;
  return dataTransfer.files.length > 0 || Array.from(dataTransfer.types).includes("Files");
}

function detectUploadPreviewKind(file: File): UploadComposePreviewKind {
  const mime = (file.type || "").toLowerCase();
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "file";
}


function formatAccountDeletionCountdown(deletesAt?: string, now = Date.now()): string {
  if (!deletesAt) return "0:00";
  const remaining = Math.max(0, new Date(deletesAt).getTime() - now);
  const totalSeconds = Math.ceil(remaining / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Request failed");
  return data;
}

function readSessionJson<T>(key: string): T | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeSessionJson(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / serialization errors.
  }
}

function messageEtagQueryKey(chatId: string, mode: MessageQueryMode, cursor: string, limit: number) {
  return `${chatId}|m=${mode}|c=${cursor}|l=${limit}`;
}

function compareMessageOrder(left: MessageView, right: MessageView) {
  const tLeft = Date.parse(left.createdAt);
  const tRight = Date.parse(right.createdAt);
  if (Number.isFinite(tLeft) && Number.isFinite(tRight) && tLeft !== tRight) {
    return tLeft - tRight;
  }
  return left.id.localeCompare(right.id);
}

function MessageActionIcon({ type }: { type: MessageContextActionIcon }) {
  return (
    <span className="ctxMenuIcon" aria-hidden="true">
      {type === "reply" ? (
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M9 8 5 12l4 4" />
          <path d="M5 12h9a5 5 0 0 1 5 5v1" />
        </svg>
      ) : null}
      {type === "edit" ? (
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-3-3L5 17v3Z" />
          <path d="m14 8 2 2" />
        </svg>
      ) : null}
      {type === "copy" ? (
        <svg viewBox="0 0 24 24" fill="none">
          <rect x="8" y="8" width="11" height="11" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1" />
        </svg>
      ) : null}
      {type === "download" ? (
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M12 4v10" />
          <path d="m8 11 4 4 4-4" />
          <path d="M5 20h14" />
        </svg>
      ) : null}
      {type === "forward" ? (
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M15 8l4 4-4 4" />
          <path d="M5 12h14" />
          <path d="M5 18v-1a5 5 0 0 1 5-5h2" />
        </svg>
      ) : null}
      {type === "delete" ? (
        <svg viewBox="0 0 24 24" fill="none">
          <path d="M4 7h16" />
          <path d="M9 7V5h6v2" />
          <path d="M6 7l1 13h10l1-13" />
          <path d="M10 11v5" />
          <path d="M14 11v5" />
        </svg>
      ) : null}
    </span>
  );
}

function mergeAndSortMessages(base: MessageView[], incoming: MessageView[]) {
  if (incoming.length === 0) return base;
  const byId = new Map<string, MessageView>();
  for (const item of base) byId.set(item.id, item);
  for (const item of incoming) byId.set(item.id, item);
  return Array.from(byId.values()).sort(compareMessageOrder);
}

async function uploadMessageWithProgress(
  chatId: string,
  formData: FormData,
  onProgress?: (percent: number) => void,
  onAbortReady?: (abort: () => void) => void
): Promise<{ message: MessageView }> {
  const file=formData.get("file");
  const key=String(formData.get("clientMessageId")|| (file instanceof File ? uploadFileKey(file) : ""));
  const controller=new AbortController();
  let abortXhr: (()=>void)|undefined;
  onAbortReady?.(()=>{controller.abort();abortXhr?.();void discardResumableUpload(key);});
  try {
   if(file instanceof File && file.size>0){
    const token=await stageUpload(file,key,controller.signal,onProgress);
    formData.delete("file");formData.set("resumableUploadToken",token);
   }
   if(controller.signal.aborted)throw Error("Upload canceled.");
   const result=await new Promise<{message:MessageView}>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/chats/${encodeURIComponent(chatId)}/messages`);
    xhr.withCredentials = true;
    xhr.responseType = "text";

    xhr.upload.onprogress = (ev) => {
      if (formData.has("resumableUploadToken") || !onProgress || !ev.lengthComputable || ev.total <= 0) return;
      const percent = Math.min(99, Math.max(1, Math.round((ev.loaded / ev.total) * 100)));
      onProgress(percent);
    };

    xhr.onload = () => {
      const raw = typeof xhr.response === "string" ? xhr.response : xhr.responseText;
      let data: { message?: MessageView; error?: string } = {};
      try {
        data = raw ? (JSON.parse(raw) as { message?: MessageView; error?: string }) : {};
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300 && data.message) {
        onProgress?.(100);
        resolve({ message: data.message });
        return;
      }
      reject(new Error(data.error ?? (xhr.status === 504 || xhr.status === 502 ? "Video processing connection timed out. Try again or send original quality." : `Cannot send (HTTP ${xhr.status}).`)));
    };

    xhr.onerror = () => reject(new Error("Upload failed. Check network and try again."));
    xhr.onabort = () => reject(new Error("Upload canceled."));
    abortXhr=()=>xhr.abort();
    xhr.send(formData);
   });
   void discardResumableUpload(key);
   return result;
  } catch(error) {
   if(controller.signal.aborted){void discardResumableUpload(key);throw Error("Upload canceled.");}
   throw error;
  }
}

function fileNameFromUrl(url: string, fallback = "download"): string {
  try {
    const value = decodeURIComponent(url.split("?")[0] ?? "");
    const out = value.split("/").pop()?.trim();
    return out || fallback;
  } catch {
    return fallback;
  }
}

async function saveBlobToDisk(blob: Blob, suggestedName?: string, signal?:AbortSignal, exportId?:string) {
  signal?.throwIfAborted();
  if(nativeConfig()){
    const response=await fetch('/__native/files/save',{method:'POST',signal,headers:{'Content-Type':blob.type||'application/octet-stream','X-ChatBox-Filename':encodeURIComponent(suggestedName||'download'),...(exportId?{'X-ChatBox-Export-Id':exportId}:{})},body:blob});
    if(!response.ok)throw Error('The file could not be saved. Please try again.');
    const result=await response.json();if(result.cancelled||result.saved===false)throw new DOMException('Download cancelled.','AbortError');return;
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = suggestedName || "download";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60000);
}

async function downloadFileWithProgress(input: {
  userId?: string;
  url: string;
  suggestedName?: string;
  onProgress?: (percent: number) => void;
  onAbortReady?: (abort: () => void) => void;
}): Promise<void> {
  const blob = await fetchFileBlobWithProgress({
    userId:input.userId,
    url: input.url,
    onProgress: input.onProgress,
    onAbortReady: input.onAbortReady
  });
  await saveBlobToDisk(blob, input.suggestedName || fileNameFromUrl(input.url));
  input.onProgress?.(100);
}

async function fetchFileBlobWithProgress(input: {
  userId?: string;
  url: string;
  onProgress?: (percent: number) => void;
  onAbortReady?: (abort: () => void) => void;
}): Promise<Blob> {
  const controller = new AbortController();
  input.onAbortReady?.(() => controller.abort());
  if(input.userId && /^\/api\/chats\/[^/]+\/messages\/[^/]+\/file$/.test(input.url)) return downloadVideo(input.userId,input.url,input.onProgress??(()=>{}),controller.signal);
  const res = await fetch(input.url, {
    method: "GET",
    credentials: "include",
    signal: controller.signal
  });
  if (!res.ok) {
    throw new Error("Download failed.");
  }

  const totalRaw = res.headers.get("content-length");
  const total = totalRaw ? Number(totalRaw) : 0;
  const reader = res.body?.getReader();
  if (!reader) {
    const blob = await res.blob();
    input.onProgress?.(100);
    return blob;
  }

  const chunks: BlobPart[] = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    // Copy into a fresh ArrayBuffer-backed view so it matches BlobPart typing.
    const copy = new Uint8Array(value.byteLength);
    copy.set(value);
    chunks.push(copy);
    loaded += value.length;
    if (total > 0 && input.onProgress) {
      const percent = Math.min(99, Math.max(1, Math.round((loaded / total) * 100)));
      input.onProgress(percent);
    }
  }

  const blob = new Blob(chunks, {type:res.headers.get("content-type")?.split(";")[0].trim() || "application/octet-stream"});
  input.onProgress?.(100);
  return blob;
}

const av = (s: string) => (s.trim().slice(0, 2).toUpperCase() || "TG");
const hashChatId = () => {
  if (typeof window === "undefined") return "";
  try {
    return decodeURIComponent(window.location.hash.replace(/^#/, "").trim());
  } catch {
    return "";
  }
};
const authModeFromPath = (): AuthMode => {
  if (typeof window === "undefined") return "login";
  return window.location.pathname === "/register" ? "register" : "login";
};

function normalizeColorTheme(value: string | null | undefined): SiteColorTheme {
  if(value==='red')return 'sunset';
  if(value==='experimental'&&typeof window!=='undefined'&&isLocalThemeHost(window.location.hostname))return 'experimental';
  return COLOR_THEME_OPTIONS.some((theme) => theme.id === value) ? value as SiteColorTheme : "amethyst";
}

function sanitizeSdp(raw: string): string {
  const normalized = raw
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return `${lines.join("\r\n")}\r\n`;
}

function describeMediaAccessError(error: unknown, fallback: string): string {
  if (error instanceof DOMException) {
    if (error.name === "NotAllowedError" || error.name === "SecurityError") return "Camera or screen-share permission was denied.";
    if (error.name === "NotFoundError" || error.name === "DevicesNotFoundError") return "No available camera or share source was found.";
    if (error.name === "NotReadableError" || error.name === "TrackStartError") return "Camera or screen-share device is busy or blocked by the system.";
    if (error.name === "AbortError") return "Camera or screen-share request was canceled.";
    if (error.name === "NotSupportedError") return "Camera or screen share is unsupported in this browser.";
  }
  if (error instanceof Error && /permission|denied|notallowed/i.test(error.message)) {
    return "Camera or screen-share permission was denied.";
  }
  return error instanceof Error ? error.message : fallback;
}

function isMissingMediaText(value: string): boolean {
  const msg = value.toLowerCase();
  return msg.includes("enoent") || msg.includes("file not found") || msg.includes("404");
}

function parseReplyText(text?: string): { author: string; preview: string; body: string } | null {
  if (!text) return null;
  const match = text.match(/^\?\s*([^:\n]+):\s*([^\n]*)\n([\s\S]*)$/);
  if (!match) return null;
  const author = match[1]?.trim();
  const preview = match[2]?.trim();
  const body = match[3] ?? "";
  if (!author) return null;
  return { author, preview, body };
}

function unwrapReplyBody(text?: string) {
  let body = text ?? "";
  for (let i = 0; i < 6; i += 1) {
    const parsed = parseReplyText(body);
    if (!parsed) break;
    body = parsed.body;
  }
  return body;
}

function makeReplySnippet(value: string | undefined, fallback: string, maxLength = 60) {
  const cleaned = (value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  const source = cleaned || fallback;
  return source.length > maxLength ? `${source.slice(0, maxLength - 1).trimEnd()}...` : source;
}

function getReplyMessagePreview(message: MessageView, maxLength = 60) {
  if(message.replyAlbum)return makeReplySnippet("Album: "+(message.fileName||message.kind),"Album",maxLength);
  if (message.kind === "text") {
    return makeReplySnippet(unwrapReplyBody(message.text), "Message", maxLength);
  }
  return makeReplySnippet(message.fileName ?? message.kind, message.kind, maxLength);
}

function normalizeReplyComparable(value: string) {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function messagePartOffsets(source:string, parts:TextPart[], from=0) {
  let cursor=from;
  return parts.map(part=>{const value=part.type==='code'?part.code:part.content;const offset=source.indexOf(value,cursor);if(offset>=0)cursor=offset+value.length;return {...part,offset};});
}

function isCopyablePlainText(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (v.includes("\n")) return false;
  if (/(?:https?:\/\/|www\.)\S+/i.test(v)) return false;
  if (/^(npm|pnpm|yarn|bun|npx|node|python|pip|git|cd|ls|cat|mv|cp|rm|mkdir|touch|file|iconv|next)\b/.test(v)) return true;
  if (/[\\/]/.test(v) && /[.-]/.test(v) && !/[\u0600-\u06FF]/.test(v)) return true;
  return false;
}

function isUserDiscoveryQuery(value: string): boolean {
  const raw = value.trim();
  if (!raw) return false;
  return raw.startsWith("@") || raw.startsWith("#") || /(?:https?:\/\/[^\s]+)?\/u\/cbx_[a-z0-9]+/i.test(raw) || /^chatbox:\/\/user\/cbx_[a-z0-9]+$/i.test(raw);
}

function normalizeUsernameHandle(value: string): string {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

function sameUsers(a: PublicUser[], b: PublicUser[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (
      left.id !== right.id ||
      left.username !== right.username ||
      left.displayName !== right.displayName ||
      left.avatarUrl !== right.avatarUrl ||
      left.bio !== right.bio ||
      (left.presenceMode ?? "online") !== (right.presenceMode ?? "online")
    ) {
      return false;
    }
  }
  return true;
}

function samePublicUser(a: SelfUser | null, b: SelfUser | null) {
  if (a === b) return true;
  if (!a || !b) return !a && !b;
  const leftPrivacy = a.privacySettings ?? DEFAULT_PRIVACY_SETTINGS;
  const rightPrivacy = b.privacySettings ?? DEFAULT_PRIVACY_SETTINGS;
  return (
    JSON.stringify(a.identity)===JSON.stringify(b.identity) &&
    Boolean(a.chatModeration)===Boolean(b.chatModeration) &&
    JSON.stringify(a.sessionCapabilities)===JSON.stringify(b.sessionCapabilities) &&
    a.id === b.id &&
    a.username === b.username &&
    a.displayName === b.displayName &&
    a.avatarUrl === b.avatarUrl &&
    a.initialTheme === b.initialTheme &&
    a.themeSession?.id===b.themeSession?.id && a.themeSession?.theme===b.themeSession?.theme &&
    a.bio === b.bio &&
    Boolean(a.discoverableByLinkOnly) === Boolean(b.discoverableByLinkOnly) &&
    (a.presenceMode ?? "online") === (b.presenceMode ?? "online") &&
    (a.manualOfflineAt ?? "") === (b.manualOfflineAt ?? "") &&
    (a.profileLink ?? "") === (b.profileLink ?? "") &&
    (a.profileLinkToken ?? "") === (b.profileLinkToken ?? "") &&
    (a.accountDeletionRequestedAt ?? "") === (b.accountDeletionRequestedAt ?? "") &&
    (a.accountDeletionDeletesAt ?? "") === (b.accountDeletionDeletesAt ?? "") &&
    leftPrivacy.groupInvites === rightPrivacy.groupInvites &&
    leftPrivacy.messageForwarding === rightPrivacy.messageForwarding &&
    leftPrivacy.onlineStatusVisibility === rightPrivacy.onlineStatusVisibility &&
    leftPrivacy.profileVisibility === rightPrivacy.profileVisibility &&
    leftPrivacy.newLoginVerificationMode === rightPrivacy.newLoginVerificationMode &&
    Boolean(leftPrivacy.screenProtectionEnabled) === Boolean(rightPrivacy.screenProtectionEnabled) &&
    (leftPrivacy.onlineStatusSelectedUserIds ?? []).join("|") === (rightPrivacy.onlineStatusSelectedUserIds ?? []).join("|") &&
    (leftPrivacy.profileVisibilitySelectedUserIds ?? []).join("|") === (rightPrivacy.profileVisibilitySelectedUserIds ?? []).join("|")
  );
}

function sameFriendRequests(a: FriendRequestView[], b: FriendRequestView[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (
      left.id !== right.id ||
      left.status !== right.status ||
      left.createdAt !== right.createdAt ||
      left.expiresAt !== right.expiresAt ||
      left.fromUser.id !== right.fromUser.id ||
      left.fromUser.username !== right.fromUser.username ||
      left.fromUser.displayName !== right.fromUser.displayName ||
      left.fromUser.avatarUrl !== right.fromUser.avatarUrl
    ) {
      return false;
    }
  }
  return true;
}

function sameSentFriendRequests(a: SentFriendRequestView[], b: SentFriendRequestView[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (
      left.id !== right.id ||
      left.status !== right.status ||
      left.createdAt !== right.createdAt ||
      left.expiresAt !== right.expiresAt ||
      left.toUser.id !== right.toUser.id ||
      left.toUser.username !== right.toUser.username ||
      left.toUser.displayName !== right.toUser.displayName ||
      left.toUser.avatarUrl !== right.toUser.avatarUrl
    ) {
      return false;
    }
  }
  return true;
}

function sameChats(a: ChatListItem[], b: ChatListItem[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (
      left.id !== right.id || left.kind !== right.kind || left.isSavedMessages !== right.isSavedMessages ||
      left.isAdminSupport !== right.isAdminSupport || left.supportCustomerId !== right.supportCustomerId ||
      Boolean(left.archived) !== Boolean(right.archived) ||
      left.title !== right.title ||
      left.avatarUrl !== right.avatarUrl ||
      left.lastMessagePreview !== right.lastMessagePreview ||
      left.lastMessageAt !== right.lastMessageAt || left.mutedUntil !== right.mutedUntil ||
      left.peerUsername !== right.peerUsername ||
      left.peerUserId !== right.peerUserId ||
      left.channelId !== right.channelId ||
      left.channelLink !== right.channelLink ||
      Boolean(left.isPrivate) !== Boolean(right.isPrivate) ||
      Boolean(left.showAdminNames) !== Boolean(right.showAdminNames) ||
      Boolean(left.allowMemberMessages) !== Boolean(right.allowMemberMessages) ||
      Boolean(left.allowMemberReactions) !== Boolean(right.allowMemberReactions) ||
      Boolean(left.allowMemberLinkCopy) !== Boolean(right.allowMemberLinkCopy) ||
      Boolean(left.canPostToChannel) !== Boolean(right.canPostToChannel) ||
      Boolean(left.canReactToChannel) !== Boolean(right.canReactToChannel) ||
      Boolean(left.canInviteToChannel) !== Boolean(right.canInviteToChannel) ||
      Boolean(left.canKickFromChannel) !== Boolean(right.canKickFromChannel) ||
      Boolean(left.canBanFromChannel) !== Boolean(right.canBanFromChannel) ||
      Boolean(left.canDeleteChannelMessages) !== Boolean(right.canDeleteChannelMessages) ||
      Boolean(left.canManageChannel) !== Boolean(right.canManageChannel) ||
      Boolean(left.canCopyChannelLink) !== Boolean(right.canCopyChannelLink) ||
      Boolean(left.blockedByMe) !== Boolean(right.blockedByMe) ||
      Boolean(left.blockedMe) !== Boolean(right.blockedMe) ||
      Boolean(left.screenProtectionEnabled) !== Boolean(right.screenProtectionEnabled) ||
      Boolean(left.hasMessages) !== Boolean(right.hasMessages) ||
      left.memberCount !== right.memberCount ||
      (left.unreadCount ?? 0) !== (right.unreadCount ?? 0)
    ) {
      return false;
    }
  }
  return true;
}

function sameMessages(a: MessageView[], b: MessageView[]) {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const left = a[i];
    const right = b[i];
    if (
      left.id !== right.id ||
      left.albumId !== right.albumId || left.albumIndex !== right.albumIndex ||
      left.text !== right.text || left.editedAt !== right.editedAt ||
      JSON.stringify(left.references) !== JSON.stringify(right.references) ||
      left.fileUrl !== right.fileUrl ||
      left.fileName !== right.fileName || left.fileSize !== right.fileSize ||
      left.mimeType !== right.mimeType ||
      left.previewUrl !== right.previewUrl ||
      left.previewMimeType !== right.previewMimeType ||
      left.previewWidth !== right.previewWidth ||
      left.previewHeight !== right.previewHeight ||
      left.durationSec !== right.durationSec ||
      (left.waveform ?? []).length !== (right.waveform ?? []).length ||
      left.createdAt !== right.createdAt ||
      left.isSeenByOther !== right.isSeenByOther ||
      left.isReadByMe !== right.isReadByMe || left.isDeliveredToOther !== right.isDeliveredToOther ||
      left.forwardedFromUserId !== right.forwardedFromUserId ||
      left.forwardedFromUsername !== right.forwardedFromUsername ||
      left.forwardedFromDisplayName !== right.forwardedFromDisplayName ||
      left.reactions.length !== right.reactions.length
    ) {
      return false;
    }
    for (let j = 0; j < left.reactions.length; j += 1) {
      const lr = left.reactions[j];
      const rr = right.reactions[j];
      if (lr.emoji !== rr.emoji || lr.count !== rr.count || lr.reactedByMe !== rr.reactedByMe) {
        return false;
      }
      const leftReactors = lr.reactors ?? [];
      const rightReactors = rr.reactors ?? [];
      if (leftReactors.length !== rightReactors.length) {
        return false;
      }
      for (let k = 0; k < leftReactors.length; k += 1) {
        const lActor = leftReactors[k];
        const rActor = rightReactors[k];
        if (
          lActor.userId !== rActor.userId ||
          lActor.displayName !== rActor.displayName ||
          (lActor.avatarUrl ?? "") !== (rActor.avatarUrl ?? "")
        ) {
          return false;
        }
      }
    }
    const leftWaveform = left.waveform ?? [];
    const rightWaveform = right.waveform ?? [];
    for (let j = 0; j < leftWaveform.length; j += 1) {
      if (leftWaveform[j] !== rightWaveform[j]) return false;
    }
  }
  return true;
}

function readIncomingUserLink(): string {
  if (typeof window === "undefined") return "";
  const { pathname, search } = window.location;
  const tokenFromPath = pathname.match(/^\/u\/(cbx_[a-z0-9]+)$/i)?.[1];
  if (tokenFromPath) {
    return `${publicOrigin()}/u/${tokenFromPath.toLowerCase()}`;
  }
  const tokenFromQuery = new URLSearchParams(search).get("userLink")?.trim() ?? "";
  return tokenFromQuery;
}

function readIncomingChannelToken(): string {
  if (typeof window === "undefined") return "";
  const { pathname, search } = window.location;
  const tokenFromPath = pathname.match(/^\/c\/(cc_[a-z0-9]+)$/i)?.[1];
  if (tokenFromPath) return tokenFromPath.toLowerCase();
  const tokenFromQuery = new URLSearchParams(search).get("channelLink")?.trim() ?? "";
  const direct = tokenFromQuery.match(/(?:^|\/c\/|chatbox:\/\/channel\/)(cc_[a-z0-9]+)/i)?.[1] ?? "";
  return direct.toLowerCase();
}

function parseChannelInviteText(text?: string): ChannelInvitePayload | null {
  const raw = (text ?? "").trim();
  if (!raw) return null;
  const token = raw.match(/(?:^|\/c\/|chatbox:\/\/channel\/)(cc_[a-z0-9]+)/i)?.[1]?.toLowerCase() ?? "";
  if (!token) return null;
  const lines = raw.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const first = lines[0] ?? "";
  const modern = first.match(/^you are invited to\s+(.+?)!?$/i);
  const legacy = first.match(/^channel invite:\s*(.+)$/i);
  const title = (modern?.[1] ?? legacy?.[1] ?? "this channel").trim().replace(/[!.]+$/, "") || "this channel";
  const link = lines.find((line) => /(?:^|\/c\/|chatbox:\/\/channel\/)cc_[a-z0-9]+/i.test(line)) ?? `/c/${token}`;
  return { title, token, link };
}

function isLikelyCommandLine(value: string): boolean {
  const v = value.trim();
  if (!v) return false;
  if (/^\$ /.test(v)) return true;
  if (/^(npm|pnpm|yarn|bun|npx|node|python|pip|git|cd|ls|cat|mv|cp|rm|mkdir|touch|file|iconv|next)\b/.test(v)) return true;
  if (/^[./~]/.test(v) && /[\\/]/.test(v)) return true;
  if (/^[a-z0-9_.-]+\s+[-]{1,2}[a-z0-9-]+/i.test(v)) return true;
  return false;
}

function normalizePlainSegments(content: string): TextPart[] {
  const lines = content.split(/\r?\n/);
  const out: TextPart[] = [];
  let cmdBuf: string[] = [];
  let textBuf: string[] = [];

  const flushText = () => {
    if (!textBuf.length) return;
    const t = textBuf.join("\n").trim();
    if (t) out.push({ type: "text", content: t });
    textBuf = [];
  };
  const flushCmd = () => {
    if (!cmdBuf.length) return;
    out.push({ type: "code", lang: "bash", code: cmdBuf.join("\n") });
    cmdBuf = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      flushCmd();
      textBuf.push("");
      continue;
    }
    if (isLikelyCommandLine(trimmed)) {
      flushText();
      cmdBuf.push(trimmed);
      continue;
    }
    flushCmd();
    if (isCopyablePlainText(trimmed)) {
      flushText();
      out.push({ type: "copy", content: trimmed });
      continue;
    }
    textBuf.push(line);
  }

  flushCmd();
  flushText();
  return out.length ? out : [{ type: "text", content }];
}

function fitMenuToViewport(x: number, y: number, width: number, height: number) {
  if (typeof window === "undefined") {
    return { left: x, top: y };
  }
  const margin = 8;
  let left = x;
  let top = y;
  if (left + width > window.innerWidth - margin) {
    left = Math.max(margin, x - width);
  }
  if (top + height > window.innerHeight - margin) {
    top = Math.max(margin, window.innerHeight - height - margin);
  }
  return { left, top };
}

function I({ p }: { p: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={p} />
    </svg>
  );
}

function PresenceStatusText({ text,fa=false }: { text: string;fa?:boolean }) {
  const labels:Record<string,string>={online:"آنلاین",offline:"آفلاین",busy:"مشغول",away:"دور از دسترس","typing...":"داره می‌نویسه...","recording voice...":"داره ویس می‌گیره...","sending file...":"داره فایل می‌فرسته...","choosing file...":"داره فایل انتخاب می‌کنه..."};
  const display=fa?(labels[text]||text):text;
  const animated = ["typing...","recording voice...","sending file...","choosing file..."].includes(text);
  if (!animated) return <span>{display}</span>;
  const label = display.replace(/\.\.\.$/, "");
  return (
    <span className="presenceStatus" aria-label={text}>
      <span className="presenceStatusLabel">{label}</span>
      <span className="presenceStatusDots" aria-hidden="true">
        <span className="presenceStatusDot">.</span>
        <span className="presenceStatusDot">.</span>
        <span className="presenceStatusDot">.</span>
      </span>
    </span>
  );
}

function PresenceModeIcon({ mode }: { mode: PresenceMode }) { return <PresenceIcon mode={mode} />; }

function AvatarNode({ title, src, small = false, premium=false }: { title: string; src?: string; small?: boolean; premium?:boolean }) {
  return <PremiumAvatar premium={premium}><AvatarNodeWithStatus title={title} src={src} small={small} status="none" /></PremiumAvatar>;
}

function AvatarNodeWithStatus({ title, src, small = false, status = "none" }: { title: string; src?: string; small?: boolean; status?: PresenceRingState }) {
  const isSavedMessages = title.trim().toLowerCase() === "saved messages";
  if (src) {
    return (
      <div className={`avatar ${small ? "small" : ""} hasImage ${status !== "none" ? status : ""}`}>
        <AvatarImage className="avatarImg" src={src} identity={title} alt={title} />
      </div>
    );
  }
  if (isSavedMessages) {
    return (
      <div className={`avatar savedMessagesAvatar ${small ? "small" : ""} ${status !== "none" ? status : ""}`}>
        <svg className="savedMessagesIcon" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 3.5h12a1.5 1.5 0 0 1 1.5 1.5v15l-7.5-5-7.5 5V5A1.5 1.5 0 0 1 6 3.5z" />
        </svg>
      </div>
    );
  }
  return <div className={`avatar hasImage ${small ? "small" : ""} ${status !== "none" ? status : ""}`}><AvatarImage identity={title} alt={title} /></div>;
}


function RemoteVideoTile({ stream, name }: { stream: MediaStream; name: string }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    el.play().catch(() => undefined);
  }, [stream]);

  return (
    <div className="groupRemoteTile">
      <video ref={ref} autoPlay playsInline />
      <small>{name}</small>
    </div>
  );
}

function localizedSessionDeviceName(value: string, fa: boolean) {
  if (!fa) return value;
  const normalized = value.trim().toLowerCase();
  if (normalized.includes("desktop")) return "دسکتاپ";
  if (normalized.includes("android")) return "گوشی اندرویدی";
  if (normalized.includes("iphone") || normalized.includes("ipad")) return "دستگاه اپل";
  if (normalized.includes("windows")) return "رایانهٔ ویندوزی";
  if (normalized.includes("mac")) return "رایانهٔ مک";
  if (normalized.includes("linux")) return "رایانهٔ لینوکس";
  if (normalized.includes("unknown")) return "دستگاه ناشناس";
  return value;
}

function localizedSessionBrowser(value: string, fa: boolean) {
  if (!fa) return value;
  const normalized = value.trim().toLowerCase();
  if (normalized.includes("chrome")) return "کروم";
  if (normalized.includes("edge")) return "اج";
  if (normalized.includes("firefox")) return "فایرفاکس";
  if (normalized.includes("safari")) return "سافاری";
  if (normalized.includes("opera")) return "اپرا";
  return value;
}

export default function Page() {
  const [authReady, setAuthReady] = useState(false);
  const [authBootError, setAuthBootError] = useState(false);
  const [authBootAttempt, setAuthBootAttempt] = useState(0);
  const [me, setMe] = useState<SelfUser | null>(null);
  const [sharedMediaView,setSharedMediaView]=useState<{search?:boolean;chatId:string;kind:'image'|'video'|'file'|'voice'|'links'|'music'}|null>(null);
  const canManageSecurity=Boolean(me?.sessionCapabilities?.canManageSecurity);
  const canBrowseArchive=Boolean(me?.sessionCapabilities?.approved&&(me.sessionCapabilities.isPrimary||me.sessionCapabilities.trusted));
  useEffect(()=>{if(me?.id)warmDiscovery(me.id);},[me?.id]);
  const [reportTarget,setReportTarget]=useState<ReportTarget|null>(null);
  const skipInitialThemePersist=useRef(false);
  const [mode, setMode] = useState<AuthMode>("login");
  const [siteLanguage, setSiteLanguage] = useState<SiteLanguage>("en");
  const t=(iso:string)=>new Intl.DateTimeFormat(siteLanguage==='fa'?'fa-IR':'en-US',{hour:'2-digit',minute:'2-digit',hour12:siteLanguage!=='fa'}).format(new Date(iso));
  const sd=(iso:string)=>new Intl.DateTimeFormat(siteLanguage==='fa'?'fa-IR':'en-US',{month:'short',day:'numeric'}).format(new Date(iso));
  const formatFileSize=(bytes:number)=>formatMediaFileSize(bytes,siteLanguage==='fa');
  const sessionLockMessage=siteLanguage==='fa'?'این نشست هنوز مورداعتماد نیست و ۴۸ ساعت هم از ورودش نگذشته؛ تغییر تنظیمات مهم امنیتی و خروج از نشست‌های دیگر قفله. از نشست اصلی بهش اعتماد بده یا بعد از ۴۸ ساعت دوباره امتحان کن.':'This session is not trusted and is less than 48 hours old. Security changes and session revocation are locked. Trust it from your primary session or wait 48 hours.';
  useEffect(()=>{if(me){try{localStorage.setItem("chatbox:known-account","1");}catch{}}},[me?.id]);
  useEffect(()=>{
    if(!me?.id||me.identity?.requiresEmail&&!me.identity.nationalMode)return;const controller=new AbortController();
    const timer=setTimeout(()=>{void fetch('/api/security/device-observation',{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({deviceSignals:collectDeviceSignals()}),signal:controller.signal}).then(response=>{if(response.status===401)void fetch('/api/me',{credentials:'include',cache:'no-store'}).then(r=>{if(r.status===401)location.assign('/login');});}).catch(()=>{});},1200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[me?.id,me?.identity?.requiresEmail,me?.identity?.nationalMode]);
  const [languageReady, setLanguageReady] = useState(false);
  const [u, setU] = useState("");
  const [p, setP] = useState("");
  const [n, setN] = useState("");
  const [registrationEmail,setRegistrationEmail]=useState("");
  const [busy, setBusy] = useState(false);
  const [aerr, setAerr] = useState("");
  const [supportAvailable,setSupportAvailable]=useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [loginChallenge, setLoginChallenge] = useState<LoginChallengeState>(null);
  const [loginCode, setLoginCode] = useState("");
  const [loginChallengeNow, setLoginChallengeNow] = useState(() => Date.now());

  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [transientChats, setTransientChats] = useState<Record<string, ChatListItem>>({});
  const [cid, setCid] = useState("");
  const [archiveOpen,setArchiveOpen]=useState(false),[archiveRevealed,setArchiveRevealed]=useState(false);
  const archivePull=useRef<number|null>(null);
  useEffect(()=>{if(!canBrowseArchive){setArchiveOpen(false);setArchiveRevealed(false);if(chats.some(chat=>chat.id===cid&&chat.archived))setCid('');}},[canBrowseArchive,chats,cid]);
  useEffect(()=>{const hide=()=>{setArchiveOpen(false);setArchiveRevealed(false);};window.addEventListener('blur',hide);window.addEventListener('pagehide',hide);document.addEventListener('visibilitychange',hide);return()=>{window.removeEventListener('blur',hide);window.removeEventListener('pagehide',hide);document.removeEventListener('visibilitychange',hide);};},[]);

  const [msgs, setMsgs] = useState<MessageView[]>([]);
  const [cerr, setCerr] = useState("");
  const preparingExportIds=useRef(new Set<string>());
  const exportQueue=useMemo(()=>me?.id?new DownloadQueue(async(job,signal,progress,saving)=>{
    let saved=false;
    try{
      if(job.destination?.browser){const a=document.createElement('a');const url=new URL(job.url,location.origin);url.searchParams.set('download','1');a.href=url.href;a.download=job.name;document.body.appendChild(a);a.click();a.remove();return 'handed-off';}
      const cached=job.kind==='image'?await readPhotoCache(me.id,job.url):null;
      const blob=cached??await fetchFileBlobWithProgress({url:job.url,userId:me.id,onProgress:progress,onAbortReady:abort=>{if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});}});
      signal.throwIfAborted();saving();
      if(job.destination?.handle){const writable=await job.destination.handle.createWritable();try{await writable.write(blob);signal.throwIfAborted();await writable.close();}catch(e){await writable.abort().catch(()=>{});throw e;}}
      else await saveBlobToDisk(blob,job.name,signal,job.destination?.nativeId);
      saved=true;
    }finally{if(!saved)await discardExportDestination(job);}
  },discardExportDestination):null,[me?.id]);
  useEffect(()=>()=>exportQueue?.dispose(),[exportQueue]);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const [q, setQ] = useState("");
  const [users, setUsers] = useState<PublicUser[]>([]);
  const [channelResults, setChannelResults] = useState<PublicChannel[]>([]);
  const [searching, setSearching] = useState(false);
  const [groupSearch, setGroupSearch] = useState("");
  const [groupResults, setGroupResults] = useState<PublicUser[]>([]);
  const [groupSearching, setGroupSearching] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [groupModalMode, setGroupModalMode] = useState<GroupModalMode>("create");
  const [groupTitleDraft, setGroupTitleDraft] = useState("");
  const [groupTargetChatId, setGroupTargetChatId] = useState("");
  const [groupSelectedMembers, setGroupSelectedMembers] = useState<PublicUser[]>([]);
  const [groupSaving, setGroupSaving] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [groupInfoLoading, setGroupInfoLoading] = useState(false);
  const [groupInfoSaving, setGroupInfoSaving] = useState(false);
  const [groupInfo, setGroupInfo] = useState<GroupDetails | null>(null);
  const [groupInfoTitle, setGroupInfoTitle] = useState("");
  const [groupCropFile,setGroupCropFile]=useState<File|null>(null);
  const [newGroupAvatar,setNewGroupAvatar]=useState<File|null>(null);
  const [newGroupAvatarPreview,setNewGroupAvatarPreview]=useState("");
  useEffect(() => {
    const preview = newGroupAvatar ? URL.createObjectURL(newGroupAvatar) : "";
    setNewGroupAvatarPreview(preview);
    return () => { if (preview) URL.revokeObjectURL(preview); };
  }, [newGroupAvatar]);
  const [groupInfoAvatarBusy, setGroupInfoAvatarBusy] = useState(false);
  const [editingGroupTitle,setEditingGroupTitle]=useState(false);
  const [armedGroupAction,setArmedGroupAction]=useState<"leave"|"delete"|null>(null);

  const [groupMemberActionState, setGroupMemberActionState] = useState<GroupMemberActionState>(null);
  const [channelCreateOpen, setChannelCreateOpen] = useState(false);
  const [channelCreateDraft, setChannelCreateDraft] = useState<ChannelCreateDraft>({
    title: "",
    channelId: "",
    isPrivate: false,
    showAdminNames: true,
    allowMemberMessages: false,
    allowMemberReactions: true,
    allowMemberLinkCopy: true
  });
  const [channelSaving, setChannelSaving] = useState(false);
  const [channelPanelId,setChannelPanelId]=useState<string|null>(null);
  const [channelPanelAction,setChannelPanelAction]=useState<'leave'|'delete'|null>(null);
  const [channelInfoOpen, setChannelInfoOpen] = useState(false);
  const [channelInfoLoading, setChannelInfoLoading] = useState(false);
  const [channelInfoSaving, setChannelInfoSaving] = useState(false);
  const [channelInfo, setChannelInfo] = useState<PublicChannel | null>(null);
  const [channelInfoTab, setChannelInfoTab] = useState<ChannelInfoTab>("overview");
  const [channelAdminUsername, setChannelAdminUsername] = useState("");
  const [channelAdminDraft, setChannelAdminDraft] = useState<ChannelAdminPermissions>({
    canPost: true,
    canInvite: true,
    canKick: false,
    canBan: false,
    canDeleteMessages: false
  });
  const [channelMemberActionState, setChannelMemberActionState] = useState<ChannelMemberActionState>(null);
  const [channelInviteOpen, setChannelInviteOpen] = useState(false);
  const [channelInviteSelectedChatIds, setChannelInviteSelectedChatIds] = useState<string[]>([]);
  const [channelInviteSending, setChannelInviteSending] = useState(false);
  const [channelPreviewOpen, setChannelPreviewOpen] = useState(false);
  const [channelPreview, setChannelPreview] = useState<PublicChannel | null>(null);
  const [channelPreviewToken, setChannelPreviewToken] = useState("");
  const [channelJoinBusy, setChannelJoinBusy] = useState(false);
  const [blockedUsers, setBlockedUsers] = useState<PublicUser[]>([]);
  const [unblockingUserId, setUnblockingUserId] = useState("");
  const [friendRequests, setFriendRequests] = useState<FriendRequestView[]>([]);
  const [sentFriendRequests, setSentFriendRequests] = useState<SentFriendRequestView[]>([]);
  const [friends, setFriends] = useState<PublicUser[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [lastSeenByUserId, setLastSeenByUserId] = useState<Record<string, string>>({});
  const [manualOfflineAtByUserId, setManualOfflineAtByUserId] = useState<Record<string, string>>({});
  const [userActivities, setUserActivities] = useState<Record<string, UserActivityState>>({});
  const [presenceModes, setPresenceModes] = useState<Record<string, PresenceMode>>({});

  const [emojiOpen, setEmojiOpen] = useState(false);
  const [reactionPickerTarget,setReactionPickerTarget]=useState<string|null>(null);
  const liveActionsRef=useRef<{refresh:()=>Promise<void>;messages:(mode:MessageQueryMode)=>Promise<void>}>({refresh:async()=>{},messages:async()=>{}});
  const liveRefreshBusyRef=useRef(false);
  const liveRefreshPendingRef=useRef(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickMenuVisible, setQuickMenuVisible] = useState(false);
  const [quickMenuClosing, setQuickMenuClosing] = useState(false);
  // One page owns navigation, so selecting a section cannot leave another active.
  const nativeOffline=useNativeOffline();
  const [workspacePage, commitWorkspacePage] = useState<WorkspacePage>("chats");
  useEffect(()=>{if(nativeConfig())document.documentElement.dataset.nativeWorkspace=workspacePage;},[workspacePage]);
  const workspacePageRef=useRef(workspacePage);workspacePageRef.current=workspacePage;
  const workspaceNavigationGuardRef=useRef<((page:WorkspacePage)=>void)|null>(null);
  const [pendingUnsavedNavigation,setPendingUnsavedNavigation]=useState<{page:WorkspacePage;from:WorkspacePage}|null>(null);
  const [unsavedBusy,setUnsavedBusy]=useState(false),[unsavedError,setUnsavedError]=useState("");
  const unsavedBusyRef=useRef(false);
  const setWorkspacePage=useCallback((update:SetStateAction<WorkspacePage>)=>{
    const requested=typeof update==="function"?update(workspacePageRef.current):update;
    const next=requested==="profile"?"editProfile":requested;
    if(next===workspacePageRef.current)return;
    if(workspaceNavigationGuardRef.current)workspaceNavigationGuardRef.current(next);else commitWorkspacePage(next);
  },[]);
  const settingsOpen = workspacePage === "editProfile";
  const settingsPageOpen = ["settings", "appearance", "privacy", "help", "profile", "editProfile"].includes(workspacePage);
  const setSettingsOpen = useCallback((open: boolean) => setWorkspacePage(page => open ? "editProfile" : page === "editProfile" ? "settings" : page), []);
  const setSettingsPageOpen = useCallback((open: boolean) => setWorkspacePage(page => open ? "settings" : page === "settings" ? "chats" : page), []);
  const [appSettingsOpen, setAppSettingsOpen] = useState(false);
  const myAccountOpen = settingsOpen;
  const setMyAccountOpen = useCallback((open: boolean) => setWorkspacePage(page => open ? "editProfile" : page === "editProfile" ? "settings" : page), []);
  const privacyOpen = workspacePage === "privacy";
  const setPrivacyOpen = useCallback((open: boolean) => setWorkspacePage(page => open ? "privacy" : page === "privacy" ? "settings" : page), []);
  const [privacySection, setPrivacySection] = useState<PrivacyModalSection>("main");
  const [locationOwner,setLocationOwner]=useState<string|null>(null);
  useEffect(()=>{
    if(!me?.id){setLocationOwner(null);return;}
    let restored:ReturnType<typeof parseWorkspaceLocation>=null;
    try{restored=parseWorkspaceLocation(localStorage.getItem(workspaceLocationKey(me.id)));}catch{/* Optional local storage. */}
    commitWorkspacePage(restored?.page==='application'&&!nativeConfig()?'settings':restored?.page??'chats');
    setPrivacySection(restored?.privacySection??'main');
    setLocationOwner(me.id);
  },[me?.id]);
  useEffect(()=>{
    if(!me?.id||locationOwner!==me.id)return;
    try{localStorage.setItem(workspaceLocationKey(me.id),JSON.stringify({page:workspacePage,privacySection:workspacePage==='privacy'?privacySection:'main'}));}catch{/* Browsing still works with storage disabled. */}
  },[me?.id,locationOwner,workspacePage,privacySection]);
  const [savingPrivacy, setSavingPrivacy] = useState(false);
  const [privacySavedFlash, setPrivacySavedFlash] = useState(false);
  const [privacyDropdownOpen, setPrivacyDropdownOpen] = useState<string | null>(null);
  const [privacyDraft, setPrivacyDraft] = useState<PrivacySettings>(DEFAULT_PRIVACY_SETTINGS);
  const [privacySavedSnapshot, setPrivacySavedSnapshot] = useState<PrivacySettings>(DEFAULT_PRIVACY_SETTINGS);
  const [trustedUsersInput, setTrustedUsersInput] = useState("");
  const [trustedUsersError, setTrustedUsersError] = useState("");
  const [trustedUsersById, setTrustedUsersById] = useState<Record<string, PublicUser>>({});
  const [securitySessions,setSecuritySessions]=useState<SecuritySessionRow[]>([]);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [sessionReportPrompt,setSessionReportPrompt]=useState<string|null>(null);
  const [sessionReportMode,setSessionReportMode]=useState<"signout"|"report">("signout");
  const [rememberSessionReportChoice,setRememberSessionReportChoice]=useState(false);
  const [sessionReportError,setSessionReportError]=useState("");
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmNewPassword: "" });
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [loginAlerts, setLoginAlerts] = useState<LoginAlertView[]>([]);
  const [seenInformationAlerts, setSeenInformationAlerts] = useState<string[]>([]);
  const unreadInformationAlertCount = loginAlerts.filter(alert => alert.informationOnly && !seenInformationAlerts.includes(alert.id)).length;
  const pendingLoginCodeAlerts = useMemo(
    () => loginAlerts.filter((alert) => alert.status === "pending" && Boolean(alert.codeExpiresAt)),
    [loginAlerts]
  );
  const [loginAlertBusy, setLoginAlertBusy] = useState(false);
  const loginChallengeExpiresInMs = loginChallenge ? Math.max(0, new Date(loginChallenge.expiresAt).getTime() - loginChallengeNow) : 0;
  const loginChallengeSecondsLeft = loginChallenge ? Math.ceil(loginChallengeExpiresInMs / 1000) : 0;
  const loginChallengeExpired = Boolean(loginChallenge && loginChallengeExpiresInMs <= 0);
  const loginResendAvailableInMs = loginChallenge ? Math.max(0, new Date(loginChallenge.resendAvailableAt).getTime() - loginChallengeNow) : 0;
  const loginResendSecondsLeft = loginChallenge ? Math.ceil(loginResendAvailableInMs / 1000) : 0;
  const loginResendAvailable = Boolean(loginChallenge && loginResendAvailableInMs <= 0);
  const [helpOpen,setHelpOpen]=useState(false);
  useEffect(()=>setHelpOpen(false),[me?.id]);
  const friendsOpen = workspacePage === "friends";
  const setFriendsOpen = useCallback((open: boolean) => setWorkspacePage(page => open ? "friends" : page === "friends" ? "chats" : page), []);
  const friendRequestsOpen = workspacePage === "requests";
  const setFriendRequestsOpen = useCallback((open: boolean) => setWorkspacePage(page => open ? "requests" : page === "requests" ? "friends" : page), []);
  const [friendRequestBusyId, setFriendRequestBusyId] = useState("");
  const [myAccountAvatarPromptOpen, setMyAccountAvatarPromptOpen] = useState(false);
  const [myAccountStatusMenuOpen, setMyAccountStatusMenuOpen] = useState(false);
  const [myAccountDisplayName, setMyAccountDisplayName] = useState("");
  const [myAccountUsername, setMyAccountUsername] = useState("");
  const [myAccountBio, setMyAccountBio] = useState("");
  const [savingMyAccount, setSavingMyAccount] = useState(false);
  // render quality is local-only and drives which visual effects survive outside high mode.
  const adaptiveQuality = useAdaptiveQuality(workspacePage);
  const renderQuality = adaptiveQuality.effective;
  const workspacePointerEffects = useWorkspacePointerEffects(renderQuality, workspacePage);
  useEffect(()=>{
    if(renderQuality==='low'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const surface=document.querySelector<HTMLElement>('.tgMain');if(!surface)return;
    const detailed=renderQuality==='ultra',simple=renderQuality==='medium';
    const animation=surface.animate(detailed?[
      {opacity:.35,transform:'translateY(12px) scale(.985)'},
      {opacity:1,transform:'translateY(-1px) scale(1.002)',offset:.8},
      {opacity:1,transform:'none'}
    ]:[{opacity:.45,transform:`translateY(${simple?4:9}px)`},{opacity:1,transform:'none'}],
      {duration:simple?140:detailed?280:220,easing:'cubic-bezier(.2,.8,.2,1)'});
    return()=>animation.cancel();
  },[workspacePage,renderQuality]);
  const [savedColorTheme, setColorTheme] = useState<SiteColorTheme>("amethyst");
  const sunsetEvent = useSunsetEvent(me?.id);
  const colorTheme = sunsetEvent.selected ? 'vice_sunset' : savedColorTheme;
  const experimentalTheme=useExperimentalTheme(me?.id);
  const themeEdition=useThemeEdition(me?.id,me?.themeSession);
  const themeNames:Record<string,string>={amethyst:'آمتیست',cyan:'فیروزه‌ای',rose:'صورتی',orange:'نارنجی',green:'سبز',aurora:'شفق',black_glass:'شیشهٔ مشکی',sunset:'قرمز',ocean:'اقیانوس'};
  const namedThemes: Array<{id:SiteColorTheme|"vice_sunset";label:string;colors:[string,string]}> = COLOR_THEME_OPTIONS.map(option=>({...option,label:siteLanguage==='fa'?themeNames[option.id]||option.label:option.label}));
  if(sunsetEvent.available) namedThemes.push({id:'vice_sunset',label:siteLanguage==='fa'?'غروب وایس‌سیتی · GTA VI':'Vice Sunset · GTA VI',colors:['#af68ff','#54caff']});
  const colorThemeOptions=themeEdition.edition==='modern'?namedThemes.map(option=>{const palette=VIVID_THEMES[option.id as VividThemeId];return palette?{...option,colors:[palette.colors.primary,palette.colors.secondary] as [string,string]}:option;}):namedThemes;
  const wallpaper = useWallpaper(me?.id);
  const [appearanceReady, setAppearanceReady] = useState(false);
  const [mobileSide, setMobileSide] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [isPhoneViewport, setIsPhoneViewport] = useState(false);
  const callDevices=useCallDevices();
  const [callOutputMenu,setCallOutputMenu]=useState(false);
  const [callOutputId,setCallOutputId]=useState('');
  const [callHistory,setCallHistory]=useState<{chatId:string;items:CallHistoryItem[]}>({chatId:'',items:[]});
  const reportedConnectedRef=useRef('');
  const connectedCueRef=useRef(''),endedCueRef=useRef('');
  const liveCallIdsRef=useRef(new Set<string>());
  const hiddenCallIdsRef=useRef(new Set<string>());
  const [call, setCall] = useState<CallSessionView | null>(null);
  const [endedCall,setEndedCall]=useState<EndedCall|null>(null);
  const endedShown=useRef<string|null>(null),connectedAt=useRef(0);
  const callSetupRef=useRef(false),callEpochRef=useRef(0);
  const [callExpanded,setCallExpanded]=useState(false);
  const callQuality:CallQuality='high';
  const localVideoIntentRef=useRef(false),remoteVideoIntentRef=useRef(false);
  const muteChannelRef=useRef<RTCDataChannel|null>(null);
  const [remoteCallMuted,setRemoteCallMuted]=useState(false);
  const [callSignaling,setCallSignaling]=useState<RTCSignalingState>('stable');
  const [callTransport,setCallTransport]=useState<RTCPeerConnectionState>('new');
  const candidateOutboxRef=useRef<CallCandidateOutbox|null>(null);
  const peerObserverRef=useRef<(()=>void)|null>(null);
  const answeringCallRef=useRef(false);
  const handlingRemoteOfferRef=useRef(false);
  const signalSyncRef=useRef<Promise<void>>(Promise.resolve());
  const [liveCallRequest,setLiveCallRequest]=useState<{chatId:string;nonce:number;intent:"audio"|"video"}|null>(null);
  const [copiedMessageKey,setCopiedMessageKey]=useState('');
  useEffect(()=>{if(!copiedMessageKey)return;const timer=setTimeout(()=>setCopiedMessageKey(''),2200);return()=>clearTimeout(timer);},[copiedMessageKey]);
  const [callPanelOpen, setCallPanelOpen] = useState(false);
  const [incomingCall, setIncomingCall] = useState(false);
  const [callMuted, setCallMuted] = useState(false);
  const [callCamOff, setCallCamOff] = useState(true);
  const [callSharing, setCallSharing] = useState(false);
  const [callErr, setCallErr] = useState("");
  const [callConnecting, setCallConnecting] = useState(false);
  const [answeringCall, setAnsweringCall] = useState(false);
  const [remoteVideoOn, setRemoteVideoOn] = useState(false);
  const [remotePeers, setRemotePeers] = useState<Array<{ peerId: string; stream: MediaStream; hasVideo: boolean }>>([]);
  const [profileDisplayName, setProfileDisplayName] = useState("");
  const [profileUsername, setProfileUsername] = useState("");
  const [profileBio, setProfileBio] = useState("");
  const [profileLinkOnly, setProfileLinkOnly] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [changingProfileLink, setChangingProfileLink] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarDraft, setAvatarDraft] = useState<AvatarDraft>(null);
  const [avatarEditorError, setAvatarEditorError] = useState("");
  const [avatarCropState, setAvatarCropState] = useState<AvatarCropState | null>(null);
  const [avatarCropPan, setAvatarCropPan] = useState<Point2D>({ x: 0, y: 0 });
  const [avatarCropZoom, setAvatarCropZoom] = useState(AVATAR_CROP_ZOOM_MIN);
  const [avatarCropImageMeta, setAvatarCropImageMeta] = useState<AvatarCropImageMeta | null>(null);
  const [avatarCropFrameSize, setAvatarCropFrameSize] = useState(0);
  const [avatarCropSaving, setAvatarCropSaving] = useState(false);
  const [avatarCropDragging, setAvatarCropDragging] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<"user" | "environment">("user");
  const [replyTo, setReplyTo] = useState<MessageView | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const composerDraft=useChatDrafts(me?.id,cid,setText,Boolean(editingMessageId),()=>setEditingMessageId(null));
  const draftsRef=useRef(composerDraft.drafts);draftsRef.current=composerDraft.drafts;
  const [clockNow,setClockNow]=useState(Date.now());
  useEffect(()=>{const timer=setInterval(()=>setClockNow(Date.now()),15000);return()=>clearInterval(timer);},[]);
  const [messageMenu, setMessageMenu] = useState<MessageMenuState>(null);
  const [chatCtxMenu, setChatCtxMenu] = useState<ChatMenuState>(null);
  const [pinnedChatIds, setPinnedChatIds] = useState<string[]>([]);
  const [transferProgressPct, setTransferProgressPct] = useState<number | null>(null);
  const [transferProgressLabel, setTransferProgressLabel] = useState("");
  const [transferProgressKind, setTransferProgressKind] = useState<"upload" | "download">("upload");
  const [dragUploadOverlayOpen, setDragUploadOverlayOpen] = useState(false);
  const [dragUploadWarning, setDragUploadWarning] = useState("");
  const [dragUploadWarningPulse, setDragUploadWarningPulse] = useState(false);
  const [pendingUploadCompose, setPendingUploadCompose] = useState<PendingUploadCompose | null>(null);
  const [pendingInlineUploads, setPendingInlineUploads] = useState<Record<string, PendingInlineUpload>>({});
  const [failedPendingSend, setFailedPendingSend] = useState<PendingInlineUpload | null>(null);
  const [dragUploadBorderSize, setDragUploadBorderSize] = useState({ width: 100, height: 100 });
  const [contactFlashChatId, setContactFlashChatId] = useState<string | null>(null);
  const [hoverReactionMessageId, setHoverReactionMessageId] = useState<string | null>(null);
  const [reactionPulseKey, setReactionPulseKey] = useState<string | null>(null);
  const [copiedCodeKey, setCopiedCodeKey] = useState<string | null>(null);
  const [replyJumpMessageId, setReplyJumpMessageId] = useState<string | null>(null);
  const [forwardModalOpen, setForwardModalOpen] = useState(false);
  const [adminForwardConfirm,setAdminForwardConfirm]=useState(false);
  const [forwardTargetMessageIds, setForwardTargetMessageIds] = useState<string[]>([]);
  const [forwardSelectedChatIds, setForwardSelectedChatIds] = useState<string[]>([]);
  const [forwardSending, setForwardSending] = useState(false);
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>(null);
  const [bulkDeleteModal, setBulkDeleteModal] = useState<BulkDeleteModalState>(null);
  const [blockConfirm, setBlockConfirm] = useState<BlockConfirmState>(null);
  const [deleteAccountConfirm, setDeleteAccountConfirm] = useState<DeleteAccountConfirmState>(null);
  const [deleteForEveryoneChecked, setDeleteForEveryoneChecked] = useState(false);
  const [deleteSending, setDeleteSending] = useState(false);
  const [bulkDeleteSending, setBulkDeleteSending] = useState(false);
  const [blockSending, setBlockSending] = useState(false);
  const [deleteAccountBusy, setDeleteAccountBusy] = useState(false);
  const [deleteAccountNow, setDeleteAccountNow] = useState(() => Date.now());
  const [removeChatModal, setRemoveChatModal] = useState<RemoveChatModalState>(null);
  const [removeChatSending, setRemoveChatSending] = useState(false);
  const [removeForEveryone, setRemoveForEveryone] = useState(false);
  const [removeFriendModal, setRemoveFriendModal] = useState<RemoveFriendModalState>(null);
  const [removeFriendSending, setRemoveFriendSending] = useState(false);
  const [peerProfileOpen, setPeerProfileOpen] = useState(false);
  const [peerProfileClosing, setPeerProfileClosing] = useState(false);
  const [peerProfile, setPeerProfile] = useState<PublicUser | null>(null);
  const [imageViewer, setImageViewer] = useState<ImageViewerState>(null);
  const [imageViewerZoom, setImageViewerZoom] = useState(0);
  const [imageViewerPan, setImageViewerPan] = useState<Point2D>({ x: 0, y: 0 });
  const [imageViewerDragging, setImageViewerDragging] = useState(false);

  const [inlineMediaDownloads, setInlineMediaDownloads] = useState<Record<string, MediaInlineDownloadState>>({});
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [showScrollBottomButton, setShowScrollBottomButton] = useState(false);
  const scrollToLatestInProgressRef = useRef(false);
  const [friendDiscoveryOpen, setFriendDiscoveryOpen] = useState(false);
  const [channelDiscoveryOpen, setChannelDiscoveryOpen] = useState(false);
  const [newMessagesBelowCount, setNewMessagesBelowCount] = useState(0);
  const voiceMeterRef = useRef<RecordingWaveformHandle>(null);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [selectionActionPulse, setSelectionActionPulse] = useState<SelectionActionKind | null>(null);
  const blockingOverlayOpen = Boolean(
    helpOpen ||
    myAccountAvatarPromptOpen ||
    groupModalOpen ||
    groupInfoOpen ||

    groupMemberActionState ||
    channelCreateOpen ||
    channelInfoOpen || channelPanelId ||
    channelMemberActionState ||
    channelInviteOpen ||
    channelPreviewOpen ||
    forwardModalOpen ||
    blockConfirm ||
    deleteAccountConfirm ||
    bulkDeleteModal ||
    deleteModal ||
    removeChatModal ||
    removeFriendModal ||
    peerProfileOpen ||
    pendingUploadCompose ||
    savingProfile ||
    avatarCropState ||
    imageViewer ||
    mobileSide ||
    callPanelOpen ||
    incomingCall
  );

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const analyserDataRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const recordingEnvelopeRef = useRef(new RecordingEnvelope());
  const waveformFrameRef = useRef<number | null>(null);
  const fref = useRef<HTMLInputElement | null>(null);
  const documentUploadRef = useRef(false);
  const textAreaRef = useRef<MessageEditorHandle | null>(null);
  const avatarFileRef = useRef<HTMLInputElement | null>(null);
  const avatarCropFrameRef = useRef<HTMLDivElement | null>(null);
  const avatarCropImageRef = useRef<HTMLImageElement | null>(null);
  const groupAvatarFileRef = useRef<HTMLInputElement | null>(null);
  const mref = useRef<HTMLDivElement | null>(null);
  const dragUploadCardRef = useRef<HTMLDivElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const groupPcRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const callStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoBackdropRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const callRef = useRef<CallSessionView | null>(null);
  const localDescTypeRef = useRef<"offer" | "answer" | null>(null);
  const seenRemoteCandidates = useRef<Set<string>>(new Set());
  const videoSenderRef = useRef<RTCRtpSender | null>(null);
  const cameraTrackRef = useRef<MediaStreamTrack | null>(null);
  const shareAudioRef=useRef<Awaited<ReturnType<typeof mixShareAudio>>|null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const callRecoveryRef = useRef<CallRecovery | null>(null);
  const pendingIceRestartRef = useRef(false);
  const preferredFacingRef = useRef<"user" | "environment">("user");
  const previewStreamRef = useRef<MediaStream | null>(null);
  const remoteAudioStreamRef = useRef<MediaStream | null>(null);
  const remoteVideoStreamRef = useRef<MediaStream | null>(null);
  const parkedVideoStreamRef = useRef<MediaStream | null>(null);
  const parkedVideoTrackRef = useRef<MediaStreamTrack | null>(null);
  const iceServersRef = useRef<RTCIceServer[] | null>(null);
  const icePolicyRef = useRef<RTCIceTransportPolicy>("relay");
  const shouldStickToBottomRef = useRef(true);
  const newMessagesBelowCountRef = useRef(0);
  const processedGroupSignalIdsRef = useRef<Set<string>>(new Set());
  const processedDirectSignalIdsRef = useRef<Set<string>>(new Set());
  const pendingDirectRenegotiationRef = useRef<"audio" | "video" | null>(null);
  const directRenegotiatingRef = useRef(false);
  const transferCancelRef = useRef<(() => void) | null>(null);
  const missingMediaUrlRef = useRef<Map<string,number>>(new Map());
  const hoverReactionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverReactionHideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reactionPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messageSelectHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messageTouchHoldTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messageTouchHoldStartRef = useRef<{ messageId: string; x: number; y: number } | null>(null);
  const imageViewerFrameRef = useRef<HTMLDivElement | null>(null);
  const imageViewerImageRef = useRef<HTMLImageElement | null>(null);
  const imageViewerBlobRef=useRef<string|null>(null);
  const imageViewerRequestRef=useRef(0);
  const imageViewerZoomRef = useRef(0);
  const imageViewerPanRef = useRef<Point2D>({ x: 0, y: 0 });
  const imageViewerLastPointerClientRef = useRef<Point2D | null>(null);
  const imageViewerDragRef = useRef<ImageViewerPanDragState | null>(null);
  const imageViewerTouchPanRef = useRef<ImageViewerPanDragState | null>(null);
  const imageViewerPinchRef = useRef<ImageViewerPinchState | null>(null);
  const avatarCropZoomRef = useRef(AVATAR_CROP_ZOOM_MIN);
  const avatarCropPanRef = useRef<Point2D>({ x: 0, y: 0 });
  const avatarCropDragRef = useRef<ImageViewerPanDragState | null>(null);
  const avatarCropTouchPanRef = useRef<ImageViewerPanDragState | null>(null);
  const avatarCropPinchRef = useRef<AvatarCropPinchState | null>(null);
  const avatarCropObjectUrlRef = useRef<string | null>(null);
  const selectionActionPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const selectedMessageIdsRef = useRef<string[]>([]);
  const selectionScrollRestoreRef = useRef<{ top: number; left: number } | null>(null);
  const discardedEmptyChatIdsRef = useRef<Set<string>>(new Set());
  const selectionDragActiveRef = useRef(false);
  const selectionAutoFrameRef=useRef(0),selectionPointerRef=useRef<{x:number;y:number}|null>(null);
  const selectionMouseStartRef=useRef<{id:string;x:number;y:number;bubble:HTMLElement;fromText:boolean}|null>(null);
  const selectionDragMovedRef = useRef(false);
  const selectionDragAnchorIdRef = useRef<string | null>(null);
  const selectionDragBaseSelectionRef = useRef<Set<string>>(new Set());
  const replySwipeGestureRef = useRef<ReplySwipeGestureState | null>(null);
  const replySwipeVisualMessageIdRef = useRef<string | null>(null);
  const suppressMessageClickRef = useRef(false);
  const contactFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedCodeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replyJumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressMediaOpenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peerProfileCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const quickMenuCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const choosingActivityRef = useRef<string | null>(null);
  const activityPriorityRef = useRef<{chatId:string|null;recording:boolean;sending:boolean}>({chatId:null,recording:false,sending:false});
  const activityIdleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragUploadWarningTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const phoneChatListInitializedRef = useRef(false);
  const dragUploadDepthRef = useRef(0);
  const fileDragHandlersRef = useRef<{ enter: (ev: globalThis.DragEvent) => void; over: (ev: globalThis.DragEvent) => void; leave: (ev: globalThis.DragEvent) => void; drop: (ev: globalThis.DragEvent) => void } | null>(null);
  const pendingUploadPreviewUrlRef = useRef<string | null>(null);
  const pendingInlineUploadsRef = useRef<Record<string, PendingInlineUpload>>({});
  const confirmedSendsRef = useRef<Record<string, MessageView[]>>({});
  const pendingInlineUploadAbortRef = useRef<Record<string, () => void>>({});
  const inlineMediaDownloadsRef = useRef<Record<string, MediaInlineDownloadState>>({});
  const inlineDownloadControllers = useRef(new Map<string,AbortController>());
  useEffect(()=>()=>{for(const controller of inlineDownloadControllers.current.values())controller.abort();inlineDownloadControllers.current.clear();},[me?.id]);
  const lastActivityChatIdRef = useRef("");
  const activeChatIdRef = useRef("");
  const notificationTargetRef = useRef<{chatId:string;messageId:string}|null>(null);
  const chatViewEpochRef = useRef(0);
  const handledIncomingLinkRef = useRef("");
  const chatsEtagRef = useRef<string>("");
  const messagesEtagByQueryRef = useRef<Record<string, string>>({});
  const messagePageInfoByChatRef = useRef<Record<string, MessagePageInfo>>({});
  const messagesCacheByChatRef = useRef<Record<string, MessageView[]>>({});
  const callHistoryByChatRef=useRef<Record<string,CallHistoryItem[]>>({});
  const loadingOlderMessagesRef = useRef(false);
  const cacheHydratedForUserRef = useRef<string>("");
  const messageNodeRefs = useRef<Record<string, HTMLElement | null>>({});
  const chatsRef = useRef<ChatListItem[]>([]);
  const transientChatsRef = useRef<Record<string, ChatListItem>>({});
  const msgsRef = useRef<MessageView[]>([]);
  const friendsRef = useRef<PublicUser[]>([]);
  const blockedUsersRef = useRef<PublicUser[]>([]);
  const friendRequestsRef = useRef<FriendRequestView[]>([]);
  const sentFriendRequestsRef = useRef<SentFriendRequestView[]>([]);
  const onlineUserIdsRef = useRef<string[]>([]);
  const lastSeenByUserIdRef = useRef<Record<string, string>>({});
  const manualOfflineAtByUserIdRef = useRef<Record<string, string>>({});
  const userActivitiesRef = useRef<Record<string, UserActivityState>>({});
  const presenceModesRef = useRef<Record<string, PresenceMode>>({});
  const suppressMediaOpenRef = useRef(false);

  function makePendingUploadId() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (Number(c) ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> Number(c) / 4).toString(16));
  }

  function addPendingInlineUpload(upload: PendingInlineUpload) {
    const next = { ...pendingInlineUploadsRef.current, [upload.id]: upload };
    pendingInlineUploadsRef.current = next;
    setPendingInlineUploads(next);
  }

  function patchPendingInlineUpload(uploadId: string, patch: Partial<PendingInlineUpload>) {
    const current = pendingInlineUploadsRef.current[uploadId];
    if (!current) return;
    const next = { ...pendingInlineUploadsRef.current, [uploadId]: { ...current, ...patch } };
    pendingInlineUploadsRef.current = next;
    setPendingInlineUploads(next);
  }

  function removePendingInlineUpload(uploadId: string) {
    const current = pendingInlineUploadsRef.current[uploadId];
    if (current?.previewUrl) {
      URL.revokeObjectURL(current.previewUrl);
    }
    const next = { ...pendingInlineUploadsRef.current };
    delete next[uploadId];
    pendingInlineUploadsRef.current = next;
    setPendingInlineUploads(next);
  }

  function clearPendingInlineUploads(abortActive = false) {
    if (abortActive) {
      for (const abort of Object.values(pendingInlineUploadAbortRef.current)) {
        abort();
      }
    }
    pendingInlineUploadAbortRef.current = {};
    for (const upload of Object.values(pendingInlineUploadsRef.current)) {
      if (upload.previewUrl) {
        URL.revokeObjectURL(upload.previewUrl);
      }
    }
    pendingInlineUploadsRef.current = {};
    setPendingInlineUploads({});
  }

  function cancelPendingInlineUpload(uploadId: string) {
    const abort = pendingInlineUploadAbortRef.current[uploadId];
    delete pendingInlineUploadAbortRef.current[uploadId];
    abort?.();
    void discardResumableUpload(uploadId);
    const preparedToken=pendingInlineUploadsRef.current[uploadId]?.preparedMediaToken;
    if(preparedToken)void discardPreparedVideo(preparedToken);
    if (failedPendingSend?.id === uploadId) {
      setFailedPendingSend(null);
    }
    removePendingInlineUpload(uploadId);
  }

  const activeUploadIds = useRef(new Set<string>());

  async function retryPendingInlineUpload(upload: PendingInlineUpload) {
    if (!pendingInlineUploadsRef.current[upload.id] || activeUploadIds.current.has(upload.id)) return;
    activeUploadIds.current.add(upload.id);
    patchPendingInlineUpload(upload.id, {status:"uploading",error:undefined});
    try {
      if (upload.file) await uploadJob(() => sendPendingInlineUpload(upload.id));
      else await sendPendingInlineUpload(upload.id);
    } finally {
      activeUploadIds.current.delete(upload.id);
    }
  }

  async function sendPendingInlineUpload(id: string) {
    let upload = pendingInlineUploadsRef.current[id];
    if (!upload) return;
    if (upload.file && !upload.originalQuality && !upload.forceFile && !upload.preparedMediaToken && !upload.preparedFile && ["image","video"].includes(upload.previewKind)) {
      const file = upload.file;
      const controller = new AbortController();
      const deadline = setTimeout(() => controller.abort(), 60000);
      const canceled = new Promise<never>((_,reject) => controller.signal.addEventListener("abort", () => reject(Error("Preparation stopped.")), {once:true}));
      pendingInlineUploadAbortRef.current[id] = () => controller.abort();
      try {
        if (upload.previewKind === "video") {
          const preparation = prepareVideo(file,controller.signal,(phase,progress) => {
            patchPendingInlineUpload(id,{progress:phase==="uploading"?Math.floor(progress/2):50});
          });
          void preparation.then(result => { if (controller.signal.aborted) void discardPreparedVideo(result.token); }, () => {});
          const prepared = await Promise.race([preparation,canceled]);
          patchPendingInlineUpload(id,{preparedMediaToken:prepared.token,fileSize:prepared.bytes});
        } else {
          const prepared = await Promise.race([compressPhoto(file),canceled]);
          patchPendingInlineUpload(id,{preparedFile:prepared,fileSize:prepared.size});
        }
      } catch {
        if (pendingInlineUploadsRef.current[id]) patchPendingInlineUpload(id,{originalQuality:true,compressionFallback:true});
      } finally {
        clearTimeout(deadline);
        delete pendingInlineUploadAbortRef.current[id];
      }
      upload = pendingInlineUploadsRef.current[id];
      if (!upload) return;
    }
    if (!pendingInlineUploadsRef.current[upload.id]) return;
    patchPendingInlineUpload(upload.id, { status: "uploading", progress: 0, error: undefined });
    setFailedPendingSend(null);

    const fd = new FormData();
    if(upload.replyToMessageId)fd.set("replyToMessageId",upload.replyToMessageId);
    if (upload.forceFile) fd.set("forceFile", "1");
    if (upload.originalQuality) fd.set("originalQuality", "1");
    if (upload.previewKind === "video" && !upload.originalQuality && !upload.forceFile) fd.set("streamProcessing", "1");
    if (upload.albumId) { fd.set("albumId", upload.albumId); fd.set("albumIndex", String(upload.albumIndex ?? 0)); }
    if (upload.text !== undefined) {
      fd.set("text", upload.text);
    } else if (upload.file) {
      if(upload.preparedMediaToken)fd.set("preparedMediaToken",upload.preparedMediaToken);else fd.set("file", upload.preparedFile ?? upload.file);
      if (upload.caption) {
        fd.set("text", upload.caption);
      }
    } else {
      patchPendingInlineUpload(upload.id, { status: "failed" });
      setCerr("Cannot retry this message.");
      return;
    }

    try {
      await post(fd, upload.chatId, {
        pendingId: upload.id,
        suppressGlobalTransferProgress: true,
        suppressCancelError: true,
        onUploadProgress: (percent) => patchPendingInlineUpload(upload.id, { progress: percent }),
        onUploadAbortReady: (abort) => {
          pendingInlineUploadAbortRef.current[upload.id] = abort;
        }
      });
      delete pendingInlineUploadAbortRef.current[upload.id];
      removePendingInlineUpload(upload.id);
    } catch (err) {
      delete pendingInlineUploadAbortRef.current[upload.id];
      const message = err instanceof Error ? err.message : "Cannot send";
      if (message === "Upload canceled.") {
        removePendingInlineUpload(upload.id);
        return;
      }
      patchPendingInlineUpload(upload.id, { status: "failed", error: message });
    }
  }

  const chat = useMemo(() => chats.find((c) => c.id === cid) ?? transientChats[cid] ?? null, [chats, cid, transientChats]);

  const isSavedMessagesChat = chat?.isSavedMessages === true;
  const menuMessage = useMemo(
    () => messageMenu ? msgs.find((m) => m.id === messageMenu.messageId) ?? null : null,
    [messageMenu, msgs]
  );
  const messageMenuStyle = useMemo(
    () => {
      if (!messageMenu) return null;
      return fitMenuToViewport(messageMenu.x, isMobileViewport ? Math.max(60, messageMenu.y) : messageMenu.y, 220, 260);
    },
    [messageMenu, isMobileViewport]
  );
  const messageReactionDockStyle = useMemo(() => {
    if (!messageMenu || !messageMenuStyle) return null;
    const viewportWidth = typeof window === "undefined" ? 1024 : window.innerWidth;
    // Nine quick reactions plus More, including gaps, padding and the border.
    const width = Math.min((MESSAGE_REACTIONS.length + 1) * 28 + MESSAGE_REACTIONS.length * 3 + 14, Math.max(0, viewportWidth - 16));
    return {
      left: Math.max(8, Math.min(messageMenuStyle.left, viewportWidth - width - 8)),
      top: Math.max(8, messageMenuStyle.top - 46),
      width
    };
  }, [messageMenu, messageMenuStyle]);
  const chatMenuStyle = useMemo(
    () => chatCtxMenu ? fitMenuToViewport(chatCtxMenu.x, chatCtxMenu.y, 220, 285) : null,
    [chatCtxMenu]
  );
  useEffect(()=>{if(!chatCtxMenu&&!messageMenu)return;const fit=()=>{document.querySelectorAll<HTMLElement>('.ctxMenu').forEach(node=>{const viewport=window.visualViewport,w=viewport?.width||innerWidth,h=viewport?.height||innerHeight;node.style.maxHeight=Math.max(80,h-16)+'px';node.style.overflowY='auto';const rect=node.getBoundingClientRect();node.style.left=Math.max(8,Math.min(rect.left,w-rect.width-8))+'px';node.style.top=Math.max(8,Math.min(rect.top,h-rect.height-8))+'px';});};const frame=requestAnimationFrame(fit);window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);};},[chatCtxMenu,messageMenu]);
  const chatCtxMenuItem = useMemo(
    () => chatCtxMenu ? chats.find((x) => x.id === chatCtxMenu.chatId) ?? null : null,
    [chatCtxMenu, chats]
  );
  const blockedSet = useMemo(
    () => new Set(blockedUsers.map((x) => x.username.toLowerCase())),
    [blockedUsers]
  );
  const friendSet = useMemo(
    () => new Set(friends.map((x) => x.username.toLowerCase())),
    [friends]
  );
  const incomingFriendRequestByUsername = useMemo(() => {
    const map = new Map<string, FriendRequestView>();
    for (const req of friendRequests) {
      map.set(req.fromUser.username.toLowerCase(), req);
    }
    return map;
  }, [friendRequests]);
  const sentFriendRequestByUsername = useMemo(() => {
    const map = new Map<string, SentFriendRequestView>();
    for (const req of sentFriendRequests) {
      map.set(req.toUser.username.toLowerCase(), req);
    }
    return map;
  }, [sentFriendRequests]);
  const onlineSet = useMemo(() => new Set(onlineUserIds), [onlineUserIds]);
  const chatPeerUsername = chat?.kind === "direct" ? (chat.peerUsername ?? null) : null;
  const accountDeletionDeletesAt = me?.accountDeletionDeletesAt ?? "";
  const accountDeletionPending = Boolean(accountDeletionDeletesAt && new Date(accountDeletionDeletesAt).getTime() > deleteAccountNow);
  const accountDeletionCountdown = accountDeletionPending
    ? formatAccountDeletionCountdown(accountDeletionDeletesAt, deleteAccountNow)
    : "0:00";
  const tx = useCallback((key: string, values?: Record<string, string | number>) => (
    interpolateText(
      SITE_I18N_EXTRA[siteLanguage][key] ??
      SITE_I18N[siteLanguage][key] ??
      SITE_I18N_EXTRA.en[key] ??
      SITE_I18N.en[key] ??
      key,
      values
    )
  ), [siteLanguage]);
  const renderLanguageControl = (className = "") => (
    <div className={`languageControl ${className}`} role="group" aria-label={tx("language")}>
      <span>{tx("language")}</span>
      <div className="languageSegmented">
        <button
          type="button"
          className={siteLanguage === "en" ? "active" : ""}
          aria-pressed={siteLanguage === "en"}
          onClick={() => setSiteLanguage("en")}
        >
          {tx("languageShortEn")}
        </button>
        <button
          type="button"
          className={siteLanguage === "fa" ? "active" : ""}
          aria-pressed={siteLanguage === "fa"}
          onClick={() => setSiteLanguage("fa")}
        >
          {tx("languageShortFa")}
        </button>
      </div>
    </div>
  );
  const displayChatTitle = useCallback((title: string) => (
    title.trim().toLowerCase() === "saved messages" ? tx("savedMessages") : title
  ), [tx]);
  const displayChatPreview = useCallback((preview: string) => (
    preview.trim().toLowerCase() === "no messages yet" ? tx("noMessagesYet") : preview
  ), [tx]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SITE_LANGUAGE_STORAGE_KEY);
      if (saved === "fa" || saved === "en") setSiteLanguage(saved);
    } catch {
      // Keep default language if localStorage is unavailable.
    }
    setLanguageReady(true);
  }, []);

  useEffect(() => {
    try {
      if (languageReady) window.localStorage.setItem(SITE_LANGUAGE_STORAGE_KEY, siteLanguage);
    } catch {
      // Ignore storage errors.
    }
    document.documentElement.lang = siteLanguage === "fa" ? "fa" : "en";
    document.documentElement.dir = "ltr";
    document.documentElement.dataset.language = siteLanguage;
  }, [siteLanguage, languageReady]);

  const isCurrentPeerBlocked = Boolean(
    chat?.kind === "direct" && (
      chat.blockedByMe ||
      (chatPeerUsername ? blockedSet.has(chatPeerUsername.toLowerCase()) : false)
    )
  );
  const isCurrentPeerBlockedByPeer = Boolean(chat?.kind === "direct" && chat.blockedMe);
  const directChatBlockMode = chat?.kind === "direct" && !isSavedMessagesChat
    ? isCurrentPeerBlocked
      ? "blockedByMe"
      : isCurrentPeerBlockedByPeer
        ? "blockedMe"
        : null
    : null;
  const directChatBlockTitle = directChatBlockMode === "blockedByMe"
    ? (siteLanguage === "fa" ? "این کاربر رو مسدود کردی." : "You blocked this user.")
    : directChatBlockMode === "blockedMe"
      ? (siteLanguage === "fa" ? "این کاربر مسدودت کرده." : "You have been blocked.")
      : "";
  const directChatBlockBody = directChatBlockMode === "blockedByMe"
    ? (siteLanguage === "fa" ? "تا وقتی رفع مسدودی نکنی، نمی‌تونه بهت پیام بده یا باهات تماس بگیره." : "They cannot message or call you until you unblock them.")
    : directChatBlockMode === "blockedMe"
      ? (siteLanguage === "fa" ? "ارسال پیام و تماس در این گفت‌وگو در دسترس نیست." : "Messaging and calls are unavailable in this conversation.")
      : "";
  const channelComposerLocked = Boolean(chat?.kind === "channel" && !chat.canPostToChannel);
  const canReactInCurrentChat = chat?.kind !== "channel" || chat.canReactToChannel !== false;
  const chatInteractionLocked = accountDeletionPending || Boolean(directChatBlockMode);
  const composerInteractionLocked = nativeOffline || chatInteractionLocked || channelComposerLocked;
  const callActionsAvailable = CALL_FEATURE_ENABLED && me?.premium && (chat?.kind==='group'?chat.groupCallEnabled===true:chat?.peerPremium) && !isSavedMessagesChat && !directChatBlockMode && !accountDeletionPending;
  const channelVisibleTabs = useMemo<ChannelInfoTab[]>(() => {
    if (!channelInfo) return ["overview"];
    const tabs: ChannelInfoTab[] = ["overview"];
    if (channelInfo.canManage) tabs.push("permissions");
    if (channelInfo.canManage || (channelInfo.showAdminNames && (channelInfo.admins?.length ?? 0) > 0)) {
      tabs.push("admins");
    }
    if (channelInfo.canManage || channelInfo.canInvite || channelInfo.canKick || channelInfo.canBan) {
      tabs.push("members");
    }
    return tabs;
  }, [channelInfo]);
  const channelAdminIds = useMemo(
    () => new Set((channelInfo?.admins ?? []).map((admin) => admin.id)),
    [channelInfo?.admins]
  );
  const channelInviteTargetOptions = useMemo(() => {
    if (!channelInfo) return [];
    const memberIds = new Set((channelInfo.members ?? []).map((member) => member.id));
    const bannedIds = new Set((channelInfo.bannedUsers ?? []).map((member) => member.id));
    return chats.filter((item) => {
      if (item.kind !== "direct" || !item.peerUserId || item.memberCount <= 1) return false;
      if (item.blockedByMe || item.blockedMe) return false;
      if (memberIds.has(item.peerUserId) || bannedIds.has(item.peerUserId)) return false;
      return true;
    });
  }, [chats, channelInfo]);
  const isCurrentPeerFriend = chatPeerUsername ? friendSet.has(chatPeerUsername.toLowerCase()) : false;
  const avatarSrc = me?.avatarUrl ?? "";
  const profileShareLink = useMemo(() => {
    if (!me?.profileLink) return "";
    if (typeof window === "undefined") return me.profileLink;
    return `${publicOrigin()}${me.profileLink}`;
  }, [me]);
  const isGroupOwner = Boolean(groupInfo && me && (groupInfo.ownerId === me.id || me.chatModeration));
  const shownChats = useMemo(() => {
    const s = q.trim().toLowerCase();
    const activity = new Map<string, string>();
    for (const pending of Object.values(pendingInlineUploads)) {
      if (pending.status !== "uploading") continue;
      if (!activity.has(pending.chatId) || pending.createdAt > activity.get(pending.chatId)!) activity.set(pending.chatId, pending.createdAt);
    }
    const recentChats = chats.filter(chat=>!chat.supportCustomerId&&(!chat.isAdminSupport||!me?.chatModeration)).filter(chat=>(canBrowseArchive||!chat.archived)&&Boolean(chat.archived)===archiveOpen).map(chat => activity.has(chat.id) && activity.get(chat.id)! > chat.lastMessageAt ? { ...chat, lastMessageAt:activity.get(chat.id)! } : chat);
    const base = (!s || isUserDiscoveryQuery(s))
      ? recentChats
      : recentChats.filter((c) => c.title.toLowerCase().includes(s) || c.lastMessagePreview.toLowerCase().includes(s));
    return workspacePage === "channels" ? orderChats(base,pinnedChatIds,"channels") : [...orderChats(base,pinnedChatIds,"chats"),...orderChats(base,pinnedChatIds,"channels")];
  }, [q, chats, pinnedChatIds, workspacePage, pendingInlineUploads,archiveOpen,canBrowseArchive,me?.chatModeration]);
  const chatFilterActive = Boolean(q.trim() && !isUserDiscoveryQuery(q.trim().toLowerCase()));
  const pinnedShownCount = useMemo(
    () => shownChats.filter((c) => c.kind!=="channel"&&pinnedChatIds.includes(c.id)).length,
    [shownChats, pinnedChatIds]
  );
  const pendingUploadsForCurrentChat = useMemo(
    () => Object.values(pendingInlineUploads).filter((upload) => upload.chatId === cid),
    [cid, pendingInlineUploads]
  );
  const unconfirmedUploads = useMemo(() => {
    const confirmedIds = new Set(msgs.map(message => message.id));
    return pendingUploadsForCurrentChat.filter(upload => !confirmedIds.has(upload.id));
  }, [msgs, pendingUploadsForCurrentChat]);
  const pendingById = useMemo(() => new Map(unconfirmedUploads.map(upload => [upload.id, upload])), [unconfirmedUploads]);
  const list = useMemo(() => {
    const sender = me ?? { id: "me", displayName: "You", username: "" };
    const texts = unconfirmedUploads.filter(upload => upload.previewKind === "text" || upload.albumId).map(upload => ({...pendingTextMessage(upload, sender), ...(upload.albumId ? {albumId:upload.albumId,albumIndex:upload.albumIndex,kind:upload.previewKind as "image"|"video",fileUrl:upload.previewUrl,previewUrl:upload.previewKind === "image" ? upload.previewUrl : undefined,fileName:upload.fileName} : {})}));
    const history:MessageView[]=(callHistory.chatId===cid?callHistory.items:[]).map(item=>({id:'call:'+item.id,chatId:cid,senderId:item.initiatorId,senderDisplayName:'',senderUsername:'',kind:'text',isMine:item.initiatorId===me?.id,seenByCount:0,isSeenByOther:false,reactions:[],createdAt:item.createdAt,callSummary:item}));
    return buildMessageTimeline([...(callHistoryByChatRef.current[cid]?msgs.filter(message => message.chatId === cid):[]), ...texts, ...history], unconfirmedUploads.filter(upload => upload.previewKind !== "text" && !upload.albumId),iso=>messageDayLabel(iso,siteLanguage==='fa',new Date(clockNow)));
  }, [cid, msgs, unconfirmedUploads, me,siteLanguage,clockNow,callHistory]);
  useConversationActivity(me?.id,cid,workspacePage==='chats'&&(!isMobileViewport||!mobileSide));
  const chatScroll=useChatScroll(me?.id||"",cid,mref,shouldStickToBottomRef,list,workspacePage==='chats');
  const albums = useMemo(() => groupMediaAlbums(list.flatMap(row => row.type === "message" ? [row.m] : [])), [list]);
  const avatarEnds=useMemo(()=>messageAvatarEnds(list,albums.hidden),[list,albums]);
  const selectedMessages = useMemo(() => {
    if (selectedMessageIds.length === 0) return [];
    const selectedSet = new Set(expandSelectedAlbums(msgs,selectedMessageIds));
    return msgs.filter((m) => selectedSet.has(m.id));
  }, [msgs, selectedMessageIds]);
  const hasMessageSelection = selectedMessageIds.length > 0;
  const hasSelectedCalls=selectedMessageIds.some(id=>id.startsWith('call:'));
  const isFriendUsername = useCallback((username?: string) => {
    if (!username) return false;
    return friendSet.has(username.toLowerCase());
  }, [friendSet]);
  const getFriendActionState = useCallback((username?: string | null): FriendActionState | null => {
    if (!username || !me) return null;
    const normalized = username.startsWith("@") ? username.toLowerCase() : `@${username.toLowerCase()}`;
    if (normalized === me.username.toLowerCase()) return null;
    if (friendSet.has(normalized)) {
      return { kind: "remove", label: uiLabel("Remove Friend",siteLanguage==="fa"), disabled: false };
    }
    const incoming = incomingFriendRequestByUsername.get(normalized);
    if (incoming) {
      return {
        kind: "accept",
        label: uiLabel("Accept Friend Request",siteLanguage==="fa"),
        disabled: friendRequestBusyId === incoming.id,
        requestId: incoming.id
      };
    }
    const sent = sentFriendRequestByUsername.get(normalized);
    if (sent) {
      return {
        kind: "pending",
        label: uiLabel("Friend Request Sent",siteLanguage==="fa"),
        disabled: true,
        expiresAt: sent.expiresAt,
        status: sent.status
      };
    }
    return { kind: "send", label: uiLabel("Friend Request",siteLanguage==="fa"), disabled: false };
  }, [friendRequestBusyId, friendSet, incomingFriendRequestByUsername, me, sentFriendRequestByUsername, siteLanguage]);
  const peerProfileFriendUsername = peerProfile?.username ?? (chat?.kind === "direct" ? chat.peerUsername ?? null : null);
  const peerProfileFriendAction = useMemo(
    () => getFriendActionState(peerProfileFriendUsername),
    [getFriendActionState, peerProfileFriendUsername]
  );
  const canInviteCandidateToGroup = useCallback((user: PublicUser) => {
    if (user.id === me?.id) return false;
    if (user.canBeInvitedToGroup === false) return false;
    if (user.canBeInvitedToGroup === true) return true;
    const mode = user.privacySettings?.groupInvites ?? DEFAULT_PRIVACY_SETTINGS.groupInvites;
    if (mode === "nobody") return false;
    if (mode === "friends") return friendSet.has(user.username.toLowerCase());
    return false;
  }, [friendSet, me?.id]);
  const forwardTargetOptions = useMemo<ForwardTargetOption[]>(
    () => chats
      .filter(item=>!item.supportCustomerId&&(!item.isAdminSupport||!me?.chatModeration))
      .filter((item) => item.kind !== "group" || item.isAdminSupport || me?.chatModeration)
      .sort((a,b)=>Number(Boolean(a.isAdminSupport))-Number(Boolean(b.isAdminSupport)))
      .map((item) => ({
        chatId: item.id,
        title: item.isAdminSupport?"Admin":item.title,
        subtitle: item.isAdminSupport?"Admin support": item.kind === "channel"
          ? "Channel"
          : item.kind === "group" ? "Group" : item.kind === "direct" && !item.peerUserId
            ? "Saved messages"
            : "Direct chat",
        avatarUrl: item.avatarUrl
      })),
    [chats,me?.chatModeration]
  );
  const knownUsersById = useMemo(() => {
    const map = new Map<string, PublicUser>();
    if (me) map.set(me.id, me);
    for (const user of friends) map.set(user.id, user);
    for (const user of users) {
      if (!map.has(user.id)) map.set(user.id, user);
    }
    for (const user of Object.values(trustedUsersById)) {
      if (!map.has(user.id)) map.set(user.id, user);
    }
    return map;
  }, [friends, me, trustedUsersById, users]);
  const selectedGroupMemberNames = useMemo(
    () => new Set(groupSelectedMembers.map((u) => u.username.toLowerCase())),
    [groupSelectedMembers]
  );

  useEffect(()=>{if(!me){setColorTheme('amethyst');setAppearanceReady(false);}},[me?.id]);

  useEffect(() => {
    if (!me?.initialTheme) return;
    let theme=normalizeColorTheme(me.initialTheme);
    try {
      prepareThemeSession(localStorage,me.id,me.themeSession);
      const owner=localStorage.getItem(THEME_OWNER_KEY);
      const saved=localStorage.getItem(accountThemeKey(me.id)) || ((!owner || owner===me.id) ? localStorage.getItem(COLOR_THEME_STORAGE_KEY) : null);
      theme=normalizeColorTheme(saved || me.initialTheme);
      localStorage.setItem(accountThemeKey(me.id),theme);
      localStorage.setItem(COLOR_THEME_STORAGE_KEY,theme);
      localStorage.setItem(THEME_OWNER_KEY,me.id);
    } catch {}
    skipInitialThemePersist.current=true;
    setColorTheme(theme);setAppearanceReady(true);
  }, [me?.id, me?.initialTheme,me?.themeSession?.id]);

  useEffect(() => {
    if (!appearanceReady || !me?.id) return;
    if(skipInitialThemePersist.current){skipInitialThemePersist.current=false;return;}
    try {
      localStorage.setItem(accountThemeKey(me.id),savedColorTheme);
      localStorage.setItem(COLOR_THEME_STORAGE_KEY,savedColorTheme);
      localStorage.setItem(THEME_OWNER_KEY,me.id);
    } catch {}
  }, [appearanceReady, savedColorTheme, me?.id]);



  useEffect(() => {
    chatsRef.current = chats;
  }, [chats]);

  useEffect(() => {
    transientChatsRef.current = transientChats;
  }, [transientChats]);

  useEffect(() => {
    phoneChatListInitializedRef.current = false;
    setTrustedUsersById({});
  }, [me?.id]);

  useEffect(() => {
    if (!me || !isMobileViewport) return;
    if (phoneChatListInitializedRef.current) return;
    phoneChatListInitializedRef.current = true;
    setMobileSide(true);
    
  }, [isMobileViewport, me]);

  useEffect(() => {
    for (const value of Object.values(inlineMediaDownloadsRef.current)) {
      if (value.objectUrl) {
        URL.revokeObjectURL(value.objectUrl);
      }
    }
    if (pendingUploadPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingUploadPreviewUrlRef.current);
      pendingUploadPreviewUrlRef.current = null;
    }
    if (dragUploadWarningTimerRef.current) {
      clearTimeout(dragUploadWarningTimerRef.current);
      dragUploadWarningTimerRef.current = null;
    }
    chatsEtagRef.current = "";
    messagesEtagByQueryRef.current = {};
    messagePageInfoByChatRef.current = {};
    messagesCacheByChatRef.current = {};
    callHistoryByChatRef.current={};
    cacheHydratedForUserRef.current = "";
    inlineMediaDownloadsRef.current = {};
    loadingOlderMessagesRef.current = false;
    dragUploadDepthRef.current = 0;
    clearPendingInlineUploads(true);
    setInlineMediaDownloads({});
    setLoadingOlderMessages(false);
    setDragUploadOverlayOpen(false);
    setDragUploadWarning("");
    setDragUploadWarningPulse(false);
    setPendingUploadCompose(null);
  }, [me?.id]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const updateViewportMode = () => {
      const width = window.innerWidth;
      setIsMobileViewport(width <= 920);
      setIsPhoneViewport(width <= 640);
    };
    updateViewportMode();
    window.addEventListener("resize", updateViewportMode);
    return () => window.removeEventListener("resize", updateViewportMode);
  }, []);

  useEffect(() => {
    msgsRef.current = msgs;
    if (cid && msgs.length > 0 && msgs.every(message => message.chatId === cid)) {
      messagesCacheByChatRef.current[cid] = msgs;
    }
    const liveIds = new Set([...msgs.map((m) => m.id),...(callHistory.chatId===cid?callHistory.items.map(c=>'call:'+c.id):[])]);
    for (const key of Object.keys(messageNodeRefs.current)) {
      if (!liveIds.has(key)) {
        delete messageNodeRefs.current[key];
      }
    }
    setSelectedMessageIds((prev) => {const next=prev.filter((id) => liveIds.has(id));return next.length===prev.length?prev:next;});
  }, [cid, msgs,callHistory]);

  useEffect(() => {
    inlineMediaDownloadsRef.current = inlineMediaDownloads;
  }, [inlineMediaDownloads]);

  useEffect(() => {
    loadingOlderMessagesRef.current = loadingOlderMessages;
  }, [loadingOlderMessages]);

  useEffect(() => {
    pendingUploadPreviewUrlRef.current = pendingUploadCompose?.previewUrl ?? null;
  }, [pendingUploadCompose?.previewUrl]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const resetDragOverlay = () => {
      dragUploadDepthRef.current = 0;
      if (dragUploadWarningTimerRef.current) return;
      setDragUploadOverlayOpen(false);
      setDragUploadWarning("");
      setDragUploadWarningPulse(false);
    };
    const enter = (ev: globalThis.DragEvent) => fileDragHandlersRef.current?.enter(ev);
    const over = (ev: globalThis.DragEvent) => fileDragHandlersRef.current?.over(ev);
    const leave = (ev: globalThis.DragEvent) => fileDragHandlersRef.current?.leave(ev);
    const drop = (ev: globalThis.DragEvent) => fileDragHandlersRef.current?.drop(ev);
    // Capture on the viewport, including overlays and space outside the chat pane.
    window.addEventListener("dragenter", enter, true);
    window.addEventListener("dragover", over, true);
    window.addEventListener("dragleave", leave, true);
    window.addEventListener("drop", drop, true);
    window.addEventListener("dragend", resetDragOverlay);
    window.addEventListener("blur", resetDragOverlay);
    return () => {
      window.removeEventListener("dragenter", enter, true);
      window.removeEventListener("dragover", over, true);
      window.removeEventListener("dragleave", leave, true);
      window.removeEventListener("drop", drop, true);
      window.removeEventListener("dragend", resetDragOverlay);
      window.removeEventListener("blur", resetDragOverlay);
    };
  }, []);

  useEffect(() => {
    if (!dragUploadOverlayOpen) return;
    const node = dragUploadCardRef.current;
    if (!node) return;
    const updateBorderSize = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.max(24, Math.round(rect.width - 16));
      const height = Math.max(24, Math.round(rect.height - 16));
      setDragUploadBorderSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };
    updateBorderSize();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => updateBorderSize());
    ro.observe(node);
    return () => {
      ro.disconnect();
    };
  }, [dragUploadOverlayOpen, dragUploadWarning]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(INLINE_MEDIA_READY_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return;
      const readyIds = parsed.filter((id): id is string => typeof id === "string");
      if (readyIds.length === 0) return;
      setInlineMediaDownloads((prev) => {
        const next = { ...prev };
        for (const id of readyIds) {
          const current = next[id];
          if (!current || current.status !== "ready") {
            next[id] = { status: "ready", progress: 100 };
          }
        }
        return next;
      });
    } catch {
      // ignore invalid session storage
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const readyIds = Object.entries(inlineMediaDownloads)
        .filter(([, state]) => state.status === "ready")
        .map(([id]) => id);
      window.sessionStorage.setItem(INLINE_MEDIA_READY_STORAGE_KEY, JSON.stringify(readyIds));
    } catch {
      // ignore storage write issues
    }
  }, [inlineMediaDownloads]);

  useEffect(() => {
    if (!me?.id || typeof window === "undefined") return;
    if (cacheHydratedForUserRef.current === me.id) return;
    cacheHydratedForUserRef.current = me.id;

    const now = Date.now();
    const chatsSnapshot = readSessionJson<CachedChatsSnapshot>(CHATS_CACHE_STORAGE_KEY);
    if (
      chatsSnapshot &&
      chatsSnapshot.version === CACHE_SCHEMA_VERSION &&
      chatsSnapshot.userId === me.id &&
      now - chatsSnapshot.savedAt <= CACHE_MAX_AGE_MS &&
      Array.isArray(chatsSnapshot.chats)
    ) {
      if (chatsSnapshot.etag) {
        chatsEtagRef.current = chatsSnapshot.etag;
      }
      if (chatsRef.current.length === 0 && chatsSnapshot.chats.length > 0) {
        setChats(chatsSnapshot.chats);
      }
      const fromHash = hashChatId();
      if (fromHash && chatsSnapshot.chats.some((chatItem) => chatItem.id === fromHash)) {
        setCid((prev) => (prev === fromHash ? prev : fromHash));
      } else if (!cid && chatsSnapshot.activeChatId && chatsSnapshot.chats.some((chatItem) => chatItem.id === chatsSnapshot.activeChatId)) {
        setCid(chatsSnapshot.activeChatId);
      }
    }

    // A fresh page always starts with the server's newest window. Persisted
    // message windows/cursors can be days behind and must not anchor hydration.
  }, [cid, me?.id]);

  useEffect(() => {
    if (!cid) {
      if (msgsRef.current.length > 0) {
        setMsgs([]);
      }
      return;
    }
    const cached = messagesCacheByChatRef.current[cid];
    if (cached) {
      if (!sameMessages(msgsRef.current, cached)) {
        setMsgs(cached);
      }
      return;
    }
    if (msgsRef.current.length > 0) {
      setMsgs([]);
    }
  }, [cid]);

  useEffect(() => {
    selectedMessageIdsRef.current = selectedMessageIds;
  }, [selectedMessageIds]);

  useLayoutEffect(() => {
    const restore = selectionScrollRestoreRef.current;
    if (!restore) return;
    const node = mref.current;
    if (node) {
      node.scrollTop = restore.top;
      node.scrollLeft = restore.left;
    }
    selectionScrollRestoreRef.current = null;
  }, [selectedMessageIds]);

  useLayoutEffect(() => {
    chatViewEpochRef.current += 1;
    activeChatIdRef.current = cid;
  }, [cid]);

  useEffect(() => {
    if (selectedMessageIds.length <= 1) return;
    setMessageMenu(null);
  }, [selectedMessageIds.length]);

  useEffect(() => {
    setSelectedMessageIds([]);
    setBulkDeleteModal(null);
    loadingOlderMessagesRef.current = false;
    setLoadingOlderMessages(false);
    setImageViewer(null);
    setImageViewerZoom(0);
    setImageViewerPan({ x: 0, y: 0 });
    imageViewerZoomRef.current = 0;
    imageViewerPanRef.current = { x: 0, y: 0 };
    imageViewerLastPointerClientRef.current = null;
    setImageViewerDragging(false);
    imageViewerDragRef.current = null;
    imageViewerTouchPanRef.current = null;
    imageViewerPinchRef.current = null;
    clearReplySwipeGesture();
  }, [cid]);

  useEffect(() => {
    imageViewerZoomRef.current = imageViewerZoom;
  }, [imageViewerZoom]);

  useEffect(() => {
    imageViewerPanRef.current = imageViewerPan;
  }, [imageViewerPan]);

  useEffect(() => {
    const onGlobalMouseUp = () => {
      stopMessageSelectionDrag();
      clearReplySwipeGesture();
    };
    window.addEventListener("mouseup", onGlobalMouseUp);
    return () => window.removeEventListener("mouseup", onGlobalMouseUp);
  }, []);



  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);

  useEffect(() => {
    blockedUsersRef.current = blockedUsers;
  }, [blockedUsers]);

  useEffect(() => {
    friendRequestsRef.current = friendRequests;
  }, [friendRequests]);

  useEffect(() => {
    sentFriendRequestsRef.current = sentFriendRequests;
  }, [sentFriendRequests]);

  useEffect(() => {
    onlineUserIdsRef.current = onlineUserIds;
    lastSeenByUserIdRef.current = lastSeenByUserId;
    manualOfflineAtByUserIdRef.current = manualOfflineAtByUserId;
    userActivitiesRef.current = userActivities;
  }, [onlineUserIds, lastSeenByUserId, manualOfflineAtByUserId, userActivities]);
  useEffect(() => {
    presenceModesRef.current = presenceModes;
  }, [presenceModes]);

  useEffect(() => {
    if (!cerr) return;
    const id = window.setTimeout(() => setCerr(""), 3000);
    return () => window.clearTimeout(id);
  }, [cerr]);

  useEffect(() => {
    if (!blockingOverlayOpen || typeof window === "undefined" || typeof document === "undefined") return;
    const body = document.body;
    const prevOverflow = body.style.overflow;
    const prevPaddingRight = body.style.paddingRight;
    const scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    body.style.overflow = "hidden";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    return () => {
      body.style.overflow = prevOverflow;
      body.style.paddingRight = prevPaddingRight;
    };
  }, [blockingOverlayOpen]);

  useEffect(() => {
    if (!channelVisibleTabs.includes(channelInfoTab)) {
      setChannelInfoTab("overview");
    }
  }, [channelInfoTab, channelVisibleTabs]);

  useEffect(() => {
    if (!loginChallenge) return;
    setLoginChallengeNow(Date.now());
    const id = window.setInterval(() => setLoginChallengeNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [loginChallenge]);

  useEffect(() => {
    if (!privacyOpen) return;
    if (privacySection === "sessions") {
      loadSecuritySessions().catch(() => undefined);
      return;
    }
    if (privacySection === "alerts") {
      loadLoginAlerts().catch(() => undefined);
    }
  }, [privacyOpen, privacySection]);

  useEffect(() => () => {
    for (const value of Object.values(inlineMediaDownloadsRef.current)) {
      if (value.objectUrl) {
        URL.revokeObjectURL(value.objectUrl);
      }
    }
    inlineMediaDownloadsRef.current = {};
    if (hoverReactionTimerRef.current) {
      clearTimeout(hoverReactionTimerRef.current);
      hoverReactionTimerRef.current = null;
    }
    if (hoverReactionHideTimerRef.current) {
      clearTimeout(hoverReactionHideTimerRef.current);
      hoverReactionHideTimerRef.current = null;
    }
    if (reactionPulseTimerRef.current) {
      clearTimeout(reactionPulseTimerRef.current);
      reactionPulseTimerRef.current = null;
    }
    if (messageSelectHoldTimerRef.current) {
      clearTimeout(messageSelectHoldTimerRef.current);
      messageSelectHoldTimerRef.current = null;
    }
    if (messageTouchHoldTimerRef.current) {
      clearTimeout(messageTouchHoldTimerRef.current);
      messageTouchHoldTimerRef.current = null;
    }
    messageTouchHoldStartRef.current = null;
    if (selectionActionPulseTimerRef.current) {
      clearTimeout(selectionActionPulseTimerRef.current);
      selectionActionPulseTimerRef.current = null;
    }
    if (contactFlashTimerRef.current) {
      clearTimeout(contactFlashTimerRef.current);
      contactFlashTimerRef.current = null;
    }
    if (quickMenuCloseTimerRef.current) {
      clearTimeout(quickMenuCloseTimerRef.current);
      quickMenuCloseTimerRef.current = null;
    }
    if (copiedCodeTimerRef.current) {
      clearTimeout(copiedCodeTimerRef.current);
      copiedCodeTimerRef.current = null;
    }
    if (replyJumpTimerRef.current) {
      clearTimeout(replyJumpTimerRef.current);
      replyJumpTimerRef.current = null;
    }
    if (suppressMediaOpenTimerRef.current) {
      clearTimeout(suppressMediaOpenTimerRef.current);
      suppressMediaOpenTimerRef.current = null;
    }
    if (peerProfileCloseTimerRef.current) {
      clearTimeout(peerProfileCloseTimerRef.current);
      peerProfileCloseTimerRef.current = null;
    }
    if (waveformFrameRef.current !== null && typeof window !== "undefined") {
      window.cancelAnimationFrame(waveformFrameRef.current);
      waveformFrameRef.current = null;
    }
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    analyserRef.current = null;
    analyserDataRef.current = null;
  }, []);

  function resetVoiceBars() {
    voiceMeterRef.current?.reset();
  }

  function prepareVoiceWaveform() {
    const Ctx=window.AudioContext || (window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
    if(!Ctx)return;
    if(!audioCtxRef.current||audioCtxRef.current.state==='closed')audioCtxRef.current=new Ctx();
    void audioCtxRef.current.resume().catch(()=>undefined);
  }

  async function startVoiceWaveform(inputStream: MediaStream) {
    if (typeof window === "undefined") return;
    if (!("AudioContext" in window || "webkitAudioContext" in window)) return;
    const Ctx = (window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
    if (!Ctx) return;
    if (waveformFrameRef.current !== null) {
      window.cancelAnimationFrame(waveformFrameRef.current);
      waveformFrameRef.current = null;
    }
    const ctx = audioCtxRef.current?.state!=='closed'&&audioCtxRef.current ? audioCtxRef.current : new Ctx();
    void ctx.resume().catch(() => undefined);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0;
    const source = ctx.createMediaStreamSource(inputStream);
    source.connect(analyser);
    const silentSink=ctx.createGain();silentSink.gain.value=0;analyser.connect(silentSink);silentSink.connect(ctx.destination);
    audioCtxRef.current = ctx;
    analyserRef.current = analyser;
    analyserDataRef.current = new Float32Array(new ArrayBuffer(analyser.fftSize * 4));
    recordingEnvelopeRef.current = new RecordingEnvelope();
    let lastSample = -Infinity;

    const tick = (now: number) => {
      const node = analyserRef.current;
      const buf = analyserDataRef.current;
      if (!node || !buf) return;
      if (now - lastSample >= 50) {
        lastSample = now;
        node.getFloatTimeDomainData(buf);
        const level = pcmVolume(buf);
        recordingEnvelopeRef.current.add(level);
        voiceMeterRef.current?.sample(level,now);
      }
      waveformFrameRef.current = window.requestAnimationFrame(tick);
    };

    resetVoiceBars();
    waveformFrameRef.current = window.requestAnimationFrame(tick);
  }

  function stopVoiceWaveform() {
    if (typeof window !== "undefined" && waveformFrameRef.current !== null) {
      window.cancelAnimationFrame(waveformFrameRef.current);
      waveformFrameRef.current = null;
    }
    audioCtxRef.current?.close().catch(() => undefined);
    audioCtxRef.current = null;
    analyserRef.current = null;
    analyserDataRef.current = null;
    resetVoiceBars();
    recordingEnvelopeRef.current = new RecordingEnvelope();
  }

  const voiceRecording = useVoiceRecording({
    scope: `${me?.id ?? ""}:${cid}`,
    enabled: Boolean(me && cid && !composerInteractionLocked),
    onPrepare: prepareVoiceWaveform,
    onStream: startVoiceWaveform,
    onStarted: () => { setCerr(""); setAttachOpen(false); setEmojiOpen(false); pushActivity("recording", cid); },
    onFinished: () => {
      stopVoiceWaveform();
      if (activityIdleTimerRef.current) {
        clearTimeout(activityIdleTimerRef.current);
        activityIdleTimerRef.current = null;
      }
      pushActivity("idle", cid);
    },
    onSend: (file, seconds) => sendFile(file, true, seconds, recordingEnvelopeRef.current.waveform()),
    onError: message => setCerr(siteLanguage === "fa" ? ({
      "Voice recording is unsupported in this browser.": "این مرورگر از ضبط ویس پشتیبانی نمی‌کنه.",
      "Voice recording failed. Please try again.": "ضبط ویس متوقف شد. دوباره امتحان کن.",
      "Microphone permission was denied. Allow microphone access to record a voice message.": "برای ضبط ویس، دسترسی میکروفون رو از تنظیمات مرورگر روشن کن.",
      "Cannot access microphone.": "دسترسی به میکروفون ممکن نشد. اتصال و مجوزش رو بررسی کن."
    }[message] ?? message) : message)
  });
  const rec = voiceRecording.recording;
  const voiceActive = rec || voiceRecording.starting;
  const recordingTime = `${Math.floor(voiceRecording.seconds / 60)}:${String(voiceRecording.seconds % 60).padStart(2, "0")}`;

  useEffect(() => {
    if (quickOpen) {
      if (quickMenuCloseTimerRef.current) {
        clearTimeout(quickMenuCloseTimerRef.current);
        quickMenuCloseTimerRef.current = null;
      }
      setQuickMenuVisible(true);
      setQuickMenuClosing(false);
      return;
    }
    if (!quickMenuVisible) return;
    setQuickMenuClosing(true);
    quickMenuCloseTimerRef.current = setTimeout(() => {
      setQuickMenuVisible(false);
      setQuickMenuClosing(false);
      quickMenuCloseTimerRef.current = null;
    }, 170);
  }, [quickOpen, quickMenuVisible]);

  const isDisposableEmptyDirectChat = useCallback((chatId: string) => {
    if(draftsRef.current[chatId])return false;
    if (!chatId) return false;
    const target = chatsRef.current.find((item) => item.id === chatId) ?? transientChatsRef.current[chatId];
    if (!target || target.isAdminSupport || target.isSavedMessages || target.kind !== "direct" || target.memberCount <= 1) return false;
    const cached = messagesCacheByChatRef.current[chatId];
    const knownMessages = activeChatIdRef.current === chatId ? msgsRef.current : cached;
    if (knownMessages && knownMessages.length > 0) return false;
    return target.hasMessages === false || target.lastMessagePreview === "No messages yet";
  }, []);

  const discardEmptyDirectChat = useCallback((chatId: string, options?: { clearActive?: boolean; keepalive?: boolean }) => {
    if (!isDisposableEmptyDirectChat(chatId)) return false;
    discardedEmptyChatIdsRef.current.add(chatId);
    delete messagesCacheByChatRef.current[chatId];
    delete messagePageInfoByChatRef.current[chatId];
    for (const key of Object.keys(messagesEtagByQueryRef.current)) {
      if (key.startsWith(`${chatId}|`)) delete messagesEtagByQueryRef.current[key];
    }
    setChats((prev) => prev.filter((item) => item.id !== chatId));
    setTransientChats((prev) => {
      if (!prev[chatId]) return prev;
      const next = { ...prev };
      delete next[chatId];
      return next;
    });
    const shouldClearActive = Boolean(options?.clearActive && activeChatIdRef.current === chatId);
    if (shouldClearActive) {
      setCid("");
      setMsgs([]);
      if (typeof window !== "undefined" && hashChatId() === chatId) {
        window.history.replaceState(null, "", "/");
      }
    }
    fetch(`/api/chats/${encodeURIComponent(chatId)}`, {
      method: "DELETE",
      credentials: "include",
      keepalive: Boolean(options?.keepalive)
    }).catch(() => undefined);
    return true;
  }, [isDisposableEmptyDirectChat]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handlePageHide = () => {
      const activeId = activeChatIdRef.current;
      if (activeId) {
        discardEmptyDirectChat(activeId, { keepalive: true });
      }
    };
    window.addEventListener("pagehide", handlePageHide);
    return () => window.removeEventListener("pagehide", handlePageHide);
  }, [discardEmptyDirectChat]);

  const openMobileChatList = useCallback(() => {
    const activeId = activeChatIdRef.current;
    if (activeId) {
      discardEmptyDirectChat(activeId, { clearActive: true });
    }
    setMobileSide(true);
  }, [discardEmptyDirectChat]);

  const switchChatWithAnim = useCallback((nextChatId: string) => {
    setWorkspacePage("chats");
    setMobileSide(false);
    if (!nextChatId || nextChatId === cid) return;
    const previousChatId = activeChatIdRef.current || cid;
    if(notificationTargetRef.current?.chatId !== nextChatId) notificationTargetRef.current=null;
    activeChatIdRef.current = nextChatId;
    chatViewEpochRef.current += 1;
    if (previousChatId && previousChatId !== nextChatId) {
      discardEmptyDirectChat(previousChatId);
    }
    if(callHistoryByChatRef.current[nextChatId])setCallHistory({chatId:nextChatId,items:callHistoryByChatRef.current[nextChatId]});
    const cached = messagesCacheByChatRef.current[nextChatId];
    if (cached) {
      setMsgs((prev) => (sameMessages(prev, cached) ? prev : cached));
    } else if (msgsRef.current.length > 0) {
      setMsgs([]);
    }
    setCid(nextChatId);
    setMobileSide(false);
    
    setWorkspacePage("chats");
  }, [cid, discardEmptyDirectChat]);

  const nextPrivacySettings = useMemo<PrivacySettings>(() => ({
    groupInvites: me?.privacySettings?.groupInvites ?? DEFAULT_PRIVACY_SETTINGS.groupInvites,
    messageForwarding: me?.privacySettings?.messageForwarding ?? DEFAULT_PRIVACY_SETTINGS.messageForwarding,
    onlineStatusVisibility: me?.privacySettings?.onlineStatusVisibility ?? DEFAULT_PRIVACY_SETTINGS.onlineStatusVisibility,
    profileVisibility: me?.privacySettings?.profileVisibility ?? DEFAULT_PRIVACY_SETTINGS.profileVisibility,
    onlineStatusSelectedUserIds: me?.privacySettings?.onlineStatusSelectedUserIds ?? [],
    profileVisibilitySelectedUserIds: me?.privacySettings?.profileVisibilitySelectedUserIds ?? [],
    newLoginVerificationMode: me?.privacySettings?.newLoginVerificationMode ?? DEFAULT_PRIVACY_SETTINGS.newLoginVerificationMode,
    screenProtectionEnabled: me?.privacySettings?.screenProtectionEnabled ?? DEFAULT_PRIVACY_SETTINGS.screenProtectionEnabled
  }), [me]);

  const persistedSettingsSignature=JSON.stringify([me?.id,me?.displayName,me?.username,me?.bio,me?.discoverableByLinkOnly,nextPrivacySettings]);
  useEffect(() => {
    setProfileDisplayName(me?.displayName ?? "");
    setProfileUsername((me?.username ?? "").replace(/^@/, ""));
    setProfileBio(me?.bio ?? "");
    setProfileLinkOnly(Boolean(me?.discoverableByLinkOnly));
    setMyAccountDisplayName(me?.displayName ?? "");
    setMyAccountUsername((me?.username ?? "").replace(/^@/, ""));
    setMyAccountBio(me?.bio ?? "");
    setPrivacyDraft(nextPrivacySettings);
    setPrivacySavedSnapshot(nextPrivacySettings);
    setTrustedUsersInput("");
    setTrustedUsersError("");
  }, [persistedSettingsSignature]);

  const closeFloating = useCallback(() => {
    setEmojiOpen(false);
    setAttachOpen(false);
    
    setQuickOpen(false);
    
    setHoverReactionMessageId(null);
  }, []);

  const closePendingUploadCompose = useCallback(() => {
    setPendingUploadCompose((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return null;
    });
  }, []);

  const getSavedMessagesChatId = useCallback(() => {
    const found = chatsRef.current.find((item) => item.isSavedMessages === true);
    return found?.id ?? "";
  }, []);

  const resolveUploadTargetChatId = useCallback(() => {
    if (cid) return cid;
    const savedMessagesId = getSavedMessagesChatId();
    if (savedMessagesId) {
      setCid(savedMessagesId);
      return savedMessagesId;
    }
    const fallback = chatsRef.current[0]?.id ?? "";
    if (fallback) {
      setCid(fallback);
      return fallback;
    }
    return "";
  }, [cid, getSavedMessagesChatId]);

  const showDragUploadWarning = useCallback((message: string) => {
    setDragUploadWarning(message);
    setDragUploadWarningPulse(true);
    setDragUploadOverlayOpen(true);
    if (dragUploadWarningTimerRef.current) {
      clearTimeout(dragUploadWarningTimerRef.current);
    }
    dragUploadWarningTimerRef.current = setTimeout(() => {
      resetDragUploadOverlay();
      dragUploadWarningTimerRef.current = null;
    }, 1400);
  }, []);

  const resetDragUploadOverlay = useCallback(() => {
    if (dragUploadWarningTimerRef.current) {
      clearTimeout(dragUploadWarningTimerRef.current);
      dragUploadWarningTimerRef.current = null;
    }
    dragUploadDepthRef.current = 0;
    setDragUploadOverlayOpen(false);
    setDragUploadWarning("");
    setDragUploadWarningPulse(false);
  }, []);

  const validateUploadFiles = useCallback((files: File[]) => {
    const limit=uploadLimitBytes(me);
    for(const file of files){const error=uploadSizeError(file.size,limit);if(error)return error;}
    return uploadSizeError(files.reduce((sum,file)=>sum+file.size,0),limit,true);
  }, [me?.premium,me?.chatModeration]);

  const openUploadComposeForFile = useCallback((file: File, forcedChatId?: string, files: File[] = [file], asDocument = false) => {
    if (accountDeletionPending) {
      setCerr("Your account is scheduled for deletion. Cancel deletion before uploading files.");
      return;
    }
    const targetChatId = forcedChatId || resolveUploadTargetChatId();
    const replyId=replyTo?.chatId===targetChatId?replyTo.id:undefined;
    if (!targetChatId) {
      setCerr("No chat is available for upload.");
      return;
    }
    if (cid !== targetChatId) {
      setCid(targetChatId);
    }
    setAttachOpen(false);
    setEmojiOpen(false);
    resetDragUploadOverlay();
    const previewUrl = URL.createObjectURL(file);
    setPendingUploadCompose((prev) => {
      if (prev?.previewUrl) {
        URL.revokeObjectURL(prev.previewUrl);
      }
      return {
        file,
        files,
        asDocument,
        previewUrl,
        previewKind: detectUploadPreviewKind(file),
        targetChatId,
        description: ""
      };
    });
  }, [accountDeletionPending, cid, resetDragUploadOverlay, resolveUploadTargetChatId]);

  useEffect(()=>{
    const paste=(event:ClipboardEvent)=>{
      if(event.defaultPrevented||workspacePage!=='chats'||!cid||composerInteractionLocked||accountDeletionPending||pendingUploadCompose||isMobileViewport&&mobileSide)return;
      if(event.target instanceof Element&&event.target.closest('input,textarea,[contenteditable]'))return;
      const images=Array.from(event.clipboardData?.files||[]).filter(file=>file.type.startsWith('image/'));if(!images.length)return;
      event.preventDefault();const error=validateUploadFiles(images);if(error){setCerr(error);return;}openUploadComposeForFile(images[0],cid,images,false);
    };
    document.addEventListener('paste',paste);return()=>document.removeEventListener('paste',paste);
  },[workspacePage,cid,composerInteractionLocked,accountDeletionPending,pendingUploadCompose,isMobileViewport,mobileSide,validateUploadFiles,openUploadComposeForFile]);

  const uploadFilesBatch = useCallback(async (files: File[], forcedChatId?: string, options: UploadOptions = {forceFile:false,originalQuality:false,caption:""}) => {
    if (!files.length) return;
    const validationError = validateUploadFiles(files);
    if (validationError) {
      setCerr(validationError);
      return;
    }
    if (accountDeletionPending) {
      setCerr("Your account is scheduled for deletion. Cancel deletion before uploading files.");
      return;
    }
    const targetChatId = forcedChatId || resolveUploadTargetChatId();
    const replyId=replyTo?.chatId===targetChatId?replyTo.id:undefined;
    if (!targetChatId) {
      setCerr("No chat is available for upload.");
      return;
    }
    if (cid !== targetChatId) {
      setCid(targetChatId);
    }
    setAttachOpen(false);
    setEmojiOpen(false);
    resetDragUploadOverlay();
    const media = options.forceFile ? [] : files.filter(file => ["image", "video"].includes(detectUploadPreviewKind(file)));
    const albumIds = Array.from({length:Math.ceil(media.length/10)}, () => makePendingUploadId());
    let nextMediaIndex = 0;
    const batch = files.map((file,index): PendingInlineUpload => {
      const previewKind = options.forceFile ? "file" : detectUploadPreviewKind(file);
      const isMedia = previewKind === "image" || previewKind === "video";
      const mediaIndex = isMedia ? nextMediaIndex++ : 0;
      return {
        id:makePendingUploadId(),chatId:targetChatId,replyToMessageId:replyId,fileName:file.name||"file",
        fileSize:file.size,previewKind,previewUrl:isMedia?URL.createObjectURL(file):"",
        caption:index===0?options.caption:"",forceFile:options.forceFile,originalQuality:options.originalQuality,
        progress:0,status:"uploading",file,albumId:isMedia&&media.length>1?albumIds[Math.floor(mediaIndex/10)]:undefined,
        albumIndex:mediaIndex%10,createdAt:new Date().toISOString(),
      };
    });
    batch.forEach(addPendingInlineUpload);
    if(replyId)setReplyTo(null);
    await Promise.all(batch.map(retryPendingInlineUpload));
  }, [accountDeletionPending, cid, resetDragUploadOverlay, resolveUploadTargetChatId, replyTo, validateUploadFiles]);

  const beginReactionHover = useCallback((messageId: string) => {
    if(selectedMessageIdsRef.current.length)return;
    if (hoverReactionHideTimerRef.current) {
      clearTimeout(hoverReactionHideTimerRef.current);
      hoverReactionHideTimerRef.current = null;
    }
    if (hoverReactionTimerRef.current) {
      clearTimeout(hoverReactionTimerRef.current);
      hoverReactionTimerRef.current = null;
    }
    hoverReactionTimerRef.current = setTimeout(() => {
      if(!selectedMessageIdsRef.current.length)setHoverReactionMessageId(messageId);
    }, 1000);
  }, []);

  const cancelReactionHover = useCallback((messageId?: string) => {
    if (hoverReactionTimerRef.current) {
      clearTimeout(hoverReactionTimerRef.current);
      hoverReactionTimerRef.current = null;
    }
    if (hoverReactionHideTimerRef.current) {
      clearTimeout(hoverReactionHideTimerRef.current);
      hoverReactionHideTimerRef.current = null;
    }
    if (messageId && messageMenu?.messageId === messageId) {
      return;
    }
    hoverReactionHideTimerRef.current = setTimeout(() => {
      if (messageId && messageMenu?.messageId === messageId) return;
      if (!messageId || hoverReactionMessageId === messageId) {
        setHoverReactionMessageId(null);
      }
    }, 450);
  }, [hoverReactionMessageId, messageMenu]);

  const reactToMessage = useCallback(async (messageId: string, emoji: string) => {
    if (!cid) return;
    if (!canReactInCurrentChat) {
      setCerr("Reactions are disabled in this channel.");
      setHoverReactionMessageId(null);
      setMessageMenu(null);
      return;
    }
    const meActor = {
      userId: me?.id ?? "__me__",
      displayName: me?.displayName ?? "You",
      avatarUrl: me?.avatarUrl ?? ""
    };
    const prevMsgs = msgs;
    setMsgs((prev) => prev.map((m) => {
      if (m.id !== messageId) return m;
      const current = m.reactions ?? [];
      const mineReaction = current.find((r) => r.reactedByMe) ?? null;
      const sameEmoji = mineReaction?.emoji === emoji;
      const next = current
        .map((r) => {
          const currentReactors = r.reactors ?? [];
          if (mineReaction && r.emoji === mineReaction.emoji) {
            const nextReactors = currentReactors.filter((actor) => actor.userId !== meActor.userId);
            return { ...r, count: nextReactors.length, reactedByMe: false, reactors: nextReactors };
          }
          if (!sameEmoji && r.emoji === emoji) {
            const others = currentReactors.filter((actor) => actor.userId !== meActor.userId);
            const nextReactors = [...others, meActor];
            return { ...r, count: nextReactors.length, reactedByMe: true, reactors: nextReactors };
          }
          return r;
        })
        .filter((r) => r.count > 0);
      if (!sameEmoji && !next.some((r) => r.emoji === emoji)) {
        next.push({ emoji, count: 1, reactedByMe: true, reactors: [meActor] });
      }
      return { ...m, reactions: next };
    }));
    const pulseKey = `${messageId}:${emoji}`;
    setReactionPulseKey(pulseKey);
    if (reactionPulseTimerRef.current) {
      clearTimeout(reactionPulseTimerRef.current);
      reactionPulseTimerRef.current = null;
    }
    reactionPulseTimerRef.current = setTimeout(() => {
      setReactionPulseKey((prev) => (prev === pulseKey ? null : prev));
    }, 260);
    try {
      const res = await fetch(`/api/chats/${cid}/messages/${messageId}/reaction`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emoji })
      });
      const data = await parseJson<{ message: MessageView }>(res);
      setMsgs((prev) => prev.map((m) => (m.id === messageId ? data.message : m)));
    } catch (err) {
      setMsgs(prevMsgs);
      setCerr(err instanceof Error ? err.message : "Unable to react.");
    } finally {
      setHoverReactionMessageId(null);
    }
  }, [canReactInCurrentChat, cid, me?.avatarUrl, me?.displayName, me?.id, msgs]);

  const openReactionMenuNow = useCallback((messageId: string) => {
    if (hoverReactionTimerRef.current) {
      clearTimeout(hoverReactionTimerRef.current);
      hoverReactionTimerRef.current = null;
    }
    if (hoverReactionHideTimerRef.current) {
      clearTimeout(hoverReactionHideTimerRef.current);
      hoverReactionHideTimerRef.current = null;
    }
    setHoverReactionMessageId(messageId);
  }, []);

  const openMessageMenuAt = useCallback((messageId: string, x: number, y: number, single=false) => {
    setChatCtxMenu(null);
    setMessageMenu({ x, y, messageId, single });
    openReactionMenuNow(messageId);
  }, [openReactionMenuNow]);

  const triggerContactClickFx = useCallback((chatId: string) => {
    setContactFlashChatId(chatId);
    if (contactFlashTimerRef.current) {
      clearTimeout(contactFlashTimerRef.current);
      contactFlashTimerRef.current = null;
    }
    contactFlashTimerRef.current = setTimeout(() => {
      setContactFlashChatId((prev) => (prev === chatId ? null : prev));
    }, 320);
  }, []);

  const keepReactionOpen = useCallback((messageId: string) => {
    if (hoverReactionHideTimerRef.current) {
      clearTimeout(hoverReactionHideTimerRef.current);
      hoverReactionHideTimerRef.current = null;
    }
    if (hoverReactionTimerRef.current) {
      clearTimeout(hoverReactionTimerRef.current);
      hoverReactionTimerRef.current = null;
    }
    setHoverReactionMessageId(messageId);
  }, []);

  const handleMessageMouseLeave = useCallback((ev: React.MouseEvent<HTMLElement>, messageId: string) => {
    if (messageMenu?.messageId === messageId) return;
    const next = ev.relatedTarget;
    if (next instanceof Element) {
      const inPicker = next.closest(`[data-reaction-for="${messageId}"]`);
      if (inPicker) return;
      const inCtxMenu = next.closest(".ctxMenu");
      if (inCtxMenu) return;
    }
    cancelReactionHover(messageId);
  }, [cancelReactionHover, messageMenu]);

  const markMediaMissing = useCallback((url?: string) => {
    if (!url) return;
    missingMediaUrlRef.current.set(url,Date.now());
  }, []);

  const ensureMediaAvailable = useCallback(async (url?: string) => {
    if (!url) return false;
    if (Date.now()-(missingMediaUrlRef.current.get(url)??0)<3000) return false;
    missingMediaUrlRef.current.delete(url);
    try {
      const res = await fetch(url, {
        method: "GET",
        credentials: "include",
        headers: { Range: "bytes=0-0" }
      });
      if (!res.ok) {
        if (res.status === 404) markMediaMissing(url);
        return false;
      }
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (isMissingMediaText(message)) {
        markMediaMissing(url);
      }
      return false;
    }
  }, [markMediaMissing]);

  const avatarCropBaseSize = useMemo(() => {
    const frameSize = avatarCropFrameSize > 0 ? avatarCropFrameSize : 320;
    if (!avatarCropImageMeta || avatarCropImageMeta.width <= 0 || avatarCropImageMeta.height <= 0) {
      return { width: frameSize, height: frameSize };
    }
    const coverScale = Math.max(frameSize / avatarCropImageMeta.width, frameSize / avatarCropImageMeta.height);
    return {
      width: avatarCropImageMeta.width * coverScale,
      height: avatarCropImageMeta.height * coverScale
    };
  }, [avatarCropFrameSize, avatarCropImageMeta]);

  const measureAvatarCropFrame = useCallback(() => {
    const frame = avatarCropFrameRef.current;
    if (!frame) return;
    setAvatarCropFrameSize((prev) => {
      const next = Math.round(frame.clientWidth);
      return next > 0 && next !== prev ? next : prev;
    });
  }, []);

  const clampAvatarCropZoom = useCallback((value: number) =>
    Math.max(AVATAR_CROP_ZOOM_MIN, Math.min(AVATAR_CROP_ZOOM_MAX, value))
  , []);

  const clampAvatarCropPan = useCallback((pan: Point2D, zoom: number): Point2D => {
    const frame = avatarCropFrameRef.current;
    const frameSize = frame?.clientWidth || avatarCropFrameSize;
    const baseW = avatarCropBaseSize.width;
    const baseH = avatarCropBaseSize.height;
    if (frameSize <= 0 || baseW <= 0 || baseH <= 0) return pan;
    const scaledW = baseW * zoom;
    const scaledH = baseH * zoom;
    const maxX = Math.max(0, (scaledW - frameSize) / 2);
    const maxY = Math.max(0, (scaledH - frameSize) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, pan.x)),
      y: Math.max(-maxY, Math.min(maxY, pan.y))
    };
  }, [avatarCropBaseSize.height, avatarCropBaseSize.width, avatarCropFrameSize]);

  const resetAvatarCropTransform = useCallback(() => {
    const pan = { x: 0, y: 0 };
    setAvatarCropPan(pan);
    setAvatarCropZoom(AVATAR_CROP_ZOOM_MIN);
    avatarCropPanRef.current = pan;
    avatarCropZoomRef.current = AVATAR_CROP_ZOOM_MIN;
    avatarCropDragRef.current = null;
    avatarCropTouchPanRef.current = null;
    avatarCropPinchRef.current = null;
    setAvatarCropDragging(false);
  }, []);

  const closeAvatarCrop = useCallback(() => {
    setAvatarCropState(null);
    setAvatarCropSaving(false);
    setAvatarCropImageMeta(null);
    setAvatarCropFrameSize(0);
    resetAvatarCropTransform();
    const activeUrl = avatarCropObjectUrlRef.current;
    if (activeUrl) {
      URL.revokeObjectURL(activeUrl);
      avatarCropObjectUrlRef.current = null;
    }
  }, [resetAvatarCropTransform]);

  const openAvatarCropForFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      setCerr("Please choose an image file.");
      return;
    }
    const prevUrl = avatarCropObjectUrlRef.current;
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const objectUrl = URL.createObjectURL(file);
    avatarCropObjectUrlRef.current = objectUrl;
    setAvatarCropState({
      src: objectUrl,
      fileName: file.name || "avatar.jpg",
      mimeType: file.type || "image/jpeg"
    });
    setAvatarCropSaving(false);
    setAvatarCropImageMeta(null);
    setAvatarCropFrameSize(0);
    setCerr("");
    resetAvatarCropTransform();
  }, [resetAvatarCropTransform]);

  const applyAvatarCropZoom = useCallback((targetZoom: number, anchorClient?: Point2D | null) => {
    const nextZoom = clampAvatarCropZoom(targetZoom);
    const prevZoom = avatarCropZoomRef.current;
    const prevPan = avatarCropPanRef.current;
    const frame = avatarCropFrameRef.current;
    if (!frame) {
      setAvatarCropZoom(nextZoom);
      avatarCropZoomRef.current = nextZoom;
      return;
    }
    const frameRect = frame.getBoundingClientRect();
    const centerX = frameRect.left + (frameRect.width / 2);
    const centerY = frameRect.top + (frameRect.height / 2);
    const anchorX = (anchorClient?.x ?? centerX) - centerX;
    const anchorY = (anchorClient?.y ?? centerY) - centerY;
    const localX = (anchorX - prevPan.x) / prevZoom;
    const localY = (anchorY - prevPan.y) / prevZoom;
    const nextPan = {
      x: anchorX - (localX * nextZoom),
      y: anchorY - (localY * nextZoom)
    };
    const clampedPan = clampAvatarCropPan(nextPan, nextZoom);
    setAvatarCropZoom(nextZoom);
    setAvatarCropPan(clampedPan);
    avatarCropZoomRef.current = nextZoom;
    avatarCropPanRef.current = clampedPan;
  }, [clampAvatarCropPan, clampAvatarCropZoom]);

  const handleAvatarCropWheel = useCallback((ev: WheelEvent<HTMLDivElement>) => {
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? AVATAR_CROP_ZOOM_STEP : -AVATAR_CROP_ZOOM_STEP;
    applyAvatarCropZoom(avatarCropZoomRef.current + delta, { x: ev.clientX, y: ev.clientY });
  }, [applyAvatarCropZoom]);

  const handleAvatarCropMouseDown = useCallback((ev: MouseEvent<HTMLDivElement>) => {
    if (ev.button !== 0) return;
    ev.preventDefault();
    const pan = avatarCropPanRef.current;
    avatarCropDragRef.current = {
      startClientX: ev.clientX,
      startClientY: ev.clientY,
      startPanX: pan.x,
      startPanY: pan.y
    };
    setAvatarCropDragging(true);
  }, []);

  const handleAvatarCropTouchStart = useCallback((ev: TouchEvent<HTMLDivElement>) => {
    if (ev.touches.length >= 2) {
      const first = ev.touches[0];
      const second = ev.touches[1];
      if (!first || !second) return;
      const center = {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2
      };
      const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
      avatarCropPinchRef.current = {
        startDistance: distance,
        startZoom: avatarCropZoomRef.current,
        startPan: avatarCropPanRef.current,
        startCenter: center
      };
      avatarCropTouchPanRef.current = null;
      setAvatarCropDragging(true);
      return;
    }

    if (ev.touches.length !== 1) return;
    const touch = ev.touches[0];
    if (!touch) return;
    const pan = avatarCropPanRef.current;
    avatarCropPinchRef.current = null;
    avatarCropTouchPanRef.current = {
      startClientX: touch.clientX,
      startClientY: touch.clientY,
      startPanX: pan.x,
      startPanY: pan.y
    };
    setAvatarCropDragging(true);
  }, []);

  const handleAvatarCropTouchMove = useCallback((ev: TouchEvent<HTMLDivElement>) => {
    if (ev.touches.length >= 2) {
      const pinch = avatarCropPinchRef.current;
      const frame = avatarCropFrameRef.current;
      const first = ev.touches[0];
      const second = ev.touches[1];
      if (!pinch || !frame || !first || !second) return;
      ev.preventDefault();
      const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
      const center = {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2
      };
      const frameRect = frame.getBoundingClientRect();
      const frameCenterX = frameRect.left + (frameRect.width / 2);
      const frameCenterY = frameRect.top + (frameRect.height / 2);
      const nextZoom = clampAvatarCropZoom(pinch.startZoom * (distance / pinch.startDistance));
      const startAnchorX = pinch.startCenter.x - frameCenterX;
      const startAnchorY = pinch.startCenter.y - frameCenterY;
      const currentAnchorX = center.x - frameCenterX;
      const currentAnchorY = center.y - frameCenterY;
      const localX = (startAnchorX - pinch.startPan.x) / pinch.startZoom;
      const localY = (startAnchorY - pinch.startPan.y) / pinch.startZoom;
      const nextPan = {
        x: currentAnchorX - (localX * nextZoom),
        y: currentAnchorY - (localY * nextZoom)
      };
      const clampedPan = clampAvatarCropPan(nextPan, nextZoom);
      setAvatarCropZoom(nextZoom);
      setAvatarCropPan(clampedPan);
      avatarCropZoomRef.current = nextZoom;
      avatarCropPanRef.current = clampedPan;
      return;
    }

    if (ev.touches.length !== 1) return;
    const touchPan = avatarCropTouchPanRef.current;
    const touch = ev.touches[0];
    if (!touch || !touchPan) return;
    ev.preventDefault();
    const nextPan = {
      x: touchPan.startPanX + (touch.clientX - touchPan.startClientX),
      y: touchPan.startPanY + (touch.clientY - touchPan.startClientY)
    };
    const clampedPan = clampAvatarCropPan(nextPan, avatarCropZoomRef.current);
    setAvatarCropPan((prev) => {
      if (
        Math.abs(prev.x - clampedPan.x) <= AVATAR_CROP_PAN_EPSILON &&
        Math.abs(prev.y - clampedPan.y) <= AVATAR_CROP_PAN_EPSILON
      ) {
        avatarCropPanRef.current = prev;
        return prev;
      }
      avatarCropPanRef.current = clampedPan;
      return clampedPan;
    });
  }, [clampAvatarCropPan, clampAvatarCropZoom]);

  const handleAvatarCropTouchEnd = useCallback((ev: TouchEvent<HTMLDivElement>) => {
    if (ev.touches.length === 0) {
      avatarCropPinchRef.current = null;
      avatarCropTouchPanRef.current = null;
      setAvatarCropDragging(false);
      return;
    }
    if (ev.touches.length === 1) {
      const touch = ev.touches[0];
      if (!touch) return;
      const pan = avatarCropPanRef.current;
      avatarCropPinchRef.current = null;
      avatarCropTouchPanRef.current = {
        startClientX: touch.clientX,
        startClientY: touch.clientY,
        startPanX: pan.x,
        startPanY: pan.y
      };
      setAvatarCropDragging(true);
      return;
    }
    const first = ev.touches[0];
    const second = ev.touches[1];
    if (!first || !second) return;
    const center = {
      x: (first.clientX + second.clientX) / 2,
      y: (first.clientY + second.clientY) / 2
    };
    const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
    avatarCropPinchRef.current = {
      startDistance: distance,
      startZoom: avatarCropZoomRef.current,
      startPan: avatarCropPanRef.current,
      startCenter: center
    };
    avatarCropTouchPanRef.current = null;
    setAvatarCropDragging(true);
  }, []);

  const handleAvatarCropTouchCancel = useCallback(() => {
    avatarCropPinchRef.current = null;
    avatarCropTouchPanRef.current = null;
    setAvatarCropDragging(false);
  }, []);

  const clampImageViewerZoom = useCallback((value: number) =>
    Math.max(IMAGE_VIEWER_ZOOM_MIN, Math.min(IMAGE_VIEWER_ZOOM_MAX, Math.round(value)))
  , []);

  const getImageViewerScale = useCallback((zoomPct: number) => 1 + (zoomPct / 100), []);

  const clampImageViewerPan = useCallback((pan: Point2D, zoomPct: number): Point2D => {
    const frame = imageViewerFrameRef.current;
    const image = imageViewerImageRef.current;
    if (!frame || !image) return pan;
    const frameW = frame.clientWidth;
    const frameH = frame.clientHeight;
    const baseW = image.clientWidth;
    const baseH = image.clientHeight;
    if (frameW <= 0 || frameH <= 0 || baseW <= 0 || baseH <= 0) return pan;
    const scale = getImageViewerScale(zoomPct);
    const scaledW = baseW * scale;
    const scaledH = baseH * scale;
    const maxX = Math.max(0, (scaledW - frameW) / 2);
    const maxY = Math.max(0, (scaledH - frameH) / 2);
    const clampedX = Math.max(-maxX, Math.min(maxX, pan.x));
    const clampedY = Math.max(-maxY, Math.min(maxY, pan.y));
    return { x: clampedX, y: clampedY };
  }, [getImageViewerScale]);

  const stopImageViewerDrag = useCallback(() => {
    imageViewerDragRef.current = null;
    imageViewerTouchPanRef.current = null;
    imageViewerPinchRef.current = null;
    setImageViewerDragging(false);
  }, []);

  const applyImageViewerZoom = useCallback((targetZoom: number, anchorClient?: Point2D | null) => {
    const nextZoom = clampImageViewerZoom(targetZoom);
    const prevZoom = imageViewerZoomRef.current;
    const prevPan = imageViewerPanRef.current;
    const frame = imageViewerFrameRef.current;
    if (!frame) {
      setImageViewerZoom(nextZoom);
      setImageViewerPan({ x: 0, y: 0 });
      imageViewerZoomRef.current = nextZoom;
      imageViewerPanRef.current = { x: 0, y: 0 };
      return;
    }
    const frameRect = frame.getBoundingClientRect();
    const centerX = frameRect.left + (frameRect.width / 2);
    const centerY = frameRect.top + (frameRect.height / 2);
    const anchorX = (anchorClient?.x ?? centerX) - centerX;
    const anchorY = (anchorClient?.y ?? centerY) - centerY;
    const prevScale = getImageViewerScale(prevZoom);
    const nextScale = getImageViewerScale(nextZoom);
    const localX = (anchorX - prevPan.x) / prevScale;
    const localY = (anchorY - prevPan.y) / prevScale;
    const nextPan = {
      x: anchorX - (localX * nextScale),
      y: anchorY - (localY * nextScale)
    };
    const clampedPan = clampImageViewerPan(nextPan, nextZoom);
    setImageViewerZoom(nextZoom);
    setImageViewerPan(clampedPan);
    imageViewerZoomRef.current = nextZoom;
    imageViewerPanRef.current = clampedPan;
  }, [clampImageViewerPan, clampImageViewerZoom, getImageViewerScale]);

  const closeImageViewer = useCallback(() => {
    imageViewerRequestRef.current++;
    if(imageViewerBlobRef.current){URL.revokeObjectURL(imageViewerBlobRef.current);imageViewerBlobRef.current=null;}
    setImageViewer(null);
    setImageViewerZoom(0);
    setImageViewerPan({ x: 0, y: 0 });
    
    imageViewerZoomRef.current = 0;
    imageViewerPanRef.current = { x: 0, y: 0 };
    imageViewerLastPointerClientRef.current = null;
    stopImageViewerDrag();
  }, [stopImageViewerDrag]);

  const openImageViewer = useCallback(async (message: MessageView) => {
    const request=++imageViewerRequestRef.current;
    const originalUrl = message.fileUrl;
    if(!originalUrl)return;
    let photo=me?.id?(message.kind==="image"?await readPhotoCache(me.id,originalUrl):message.kind==="video"?await readVideoCache(me.id,originalUrl):null):null;
    if(!photo&&message.kind==="video"){const downloaded=inlineMediaDownloadsRef.current[message.id]?.objectUrl;if(downloaded)photo=await(await fetch(downloaded)).blob();}
    if(!photo&&message.kind==="image"&&me?.id){const response=await fetch(originalUrl,{credentials:"include"});if(!response.ok)return;photo=await response.blob();void storePhotoCache(me.id,originalUrl,photo);}
    if(request!==imageViewerRequestRef.current)return;
    if(imageViewerBlobRef.current)URL.revokeObjectURL(imageViewerBlobRef.current);
    imageViewerBlobRef.current=photo?URL.createObjectURL(photo):null;
    const url=imageViewerBlobRef.current||originalUrl;
    if (!url) return;
    const ok = photo || message.kind === "video" ? true : await ensureMediaAvailable(url);
    if (!ok) return;
    const senderName = message.isMine
      ? (me?.displayName || "You")
      : (message.senderDisplayName || message.senderUsername || "User");
    const senderAvatarUrl = message.isMine
      ? me?.avatarUrl
      : (message.senderAvatarUrl || chat?.avatarUrl || undefined);
    setImageViewer({
      messageId: message.id,
      url,
      originalUrl,
      alt: message.fileName ?? "image",
      senderName,
      senderAvatarUrl,
      kind: message.kind === "video" ? "video" : "image",
      createdAt: message.createdAt,
      chatTitle: chat?.title ?? "",
      group: chat?.kind === "group" || chat?.kind === "channel",
      mediaIndex: mediaGroupFor(msgs,message).findIndex(item=>item.id===message.id)+1,
      mediaCount: mediaGroupFor(msgs,message).length,
    });
    setImageViewerZoom(0);
    setImageViewerPan({ x: 0, y: 0 });
    
    imageViewerZoomRef.current = 0;
    imageViewerPanRef.current = { x: 0, y: 0 };
    imageViewerLastPointerClientRef.current = null;
    stopImageViewerDrag();
    setMessageMenu(null);
  }, [chat?.avatarUrl, chat?.title, chat?.kind, msgs, ensureMediaAvailable, me?.id, me?.avatarUrl, me?.displayName, stopImageViewerDrag]);

  const adjustImageViewerZoom = useCallback((delta: number, anchorClient?: Point2D | null) => {
    applyImageViewerZoom(imageViewerZoomRef.current + delta, anchorClient);
  }, [applyImageViewerZoom]);

  const handleImageViewerWheel = useCallback((ev: WheelEvent<HTMLElement>) => {
    ev.preventDefault();
    const delta = ev.deltaY < 0 ? IMAGE_VIEWER_ZOOM_STEP : -IMAGE_VIEWER_ZOOM_STEP;
    adjustImageViewerZoom(delta, { x: ev.clientX, y: ev.clientY });
  }, [adjustImageViewerZoom]);

  const handleImageViewerFrameMouseMove = useCallback((ev: MouseEvent<HTMLDivElement>) => {
    imageViewerLastPointerClientRef.current = { x: ev.clientX, y: ev.clientY };
  }, []);

  const handleImageViewerFrameMouseDown = useCallback((ev: MouseEvent<HTMLDivElement>) => {
    if (ev.button !== 0) return;
    if (imageViewerZoomRef.current <= 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    const pan = imageViewerPanRef.current;
    imageViewerDragRef.current = {
      startClientX: ev.clientX,
      startClientY: ev.clientY,
      startPanX: pan.x,
      startPanY: pan.y
    };
    setImageViewerDragging(true);
  }, []);

  const handleImageViewerFrameMouseLeave = useCallback(() => {
    if (imageViewerDragRef.current) return;
    imageViewerLastPointerClientRef.current = null;
  }, []);

  const handleImageViewerFrameTouchStart = useCallback((ev: TouchEvent<HTMLDivElement>) => {
    if (ev.touches.length >= 2) {
      const first = ev.touches[0];
      const second = ev.touches[1];
      if (!first || !second) return;
      const center = {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2
      };
      const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
      imageViewerPinchRef.current = {
        startDistance: distance,
        startZoom: imageViewerZoomRef.current,
        startPan: imageViewerPanRef.current,
        startCenter: center
      };
      imageViewerTouchPanRef.current = null;
      imageViewerLastPointerClientRef.current = center;
      setImageViewerDragging(true);
      return;
    }

    if (ev.touches.length !== 1) return;
    const touch = ev.touches[0];
    if (!touch) return;
    imageViewerPinchRef.current = null;
    imageViewerLastPointerClientRef.current = { x: touch.clientX, y: touch.clientY };
    if (imageViewerZoomRef.current <= 0) {
      imageViewerTouchPanRef.current = null;
      setImageViewerDragging(false);
      return;
    }
    const pan = imageViewerPanRef.current;
    imageViewerTouchPanRef.current = {
      startClientX: touch.clientX,
      startClientY: touch.clientY,
      startPanX: pan.x,
      startPanY: pan.y
    };
    setImageViewerDragging(true);
  }, []);

  const handleImageViewerFrameTouchMove = useCallback((ev: TouchEvent<HTMLDivElement>) => {
    if (ev.touches.length >= 2) {
      const pinch = imageViewerPinchRef.current;
      if (!pinch) return;
      const frame = imageViewerFrameRef.current;
      const first = ev.touches[0];
      const second = ev.touches[1];
      if (!frame || !first || !second) return;
      ev.preventDefault();
      ev.stopPropagation();

      const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
      const center = {
        x: (first.clientX + second.clientX) / 2,
        y: (first.clientY + second.clientY) / 2
      };
      const frameRect = frame.getBoundingClientRect();
      const frameCenterX = frameRect.left + (frameRect.width / 2);
      const frameCenterY = frameRect.top + (frameRect.height / 2);
      const startScale = getImageViewerScale(pinch.startZoom);
      const nextScaleRaw = startScale * (distance / pinch.startDistance);
      const nextZoom = clampImageViewerZoom((nextScaleRaw - 1) * 100);
      const nextScale = getImageViewerScale(nextZoom);
      const startAnchorX = pinch.startCenter.x - frameCenterX;
      const startAnchorY = pinch.startCenter.y - frameCenterY;
      const currentAnchorX = center.x - frameCenterX;
      const currentAnchorY = center.y - frameCenterY;
      const localX = (startAnchorX - pinch.startPan.x) / startScale;
      const localY = (startAnchorY - pinch.startPan.y) / startScale;
      const nextPan = {
        x: currentAnchorX - (localX * nextScale),
        y: currentAnchorY - (localY * nextScale)
      };
      const clampedPan = clampImageViewerPan(nextPan, nextZoom);
      setImageViewerZoom(nextZoom);
      setImageViewerPan(clampedPan);
      imageViewerZoomRef.current = nextZoom;
      imageViewerPanRef.current = clampedPan;
      imageViewerLastPointerClientRef.current = center;
      return;
    }

    if (ev.touches.length !== 1) return;
    const touchPan = imageViewerTouchPanRef.current;
    const touch = ev.touches[0];
    if (!touch || !touchPan || imageViewerZoomRef.current <= 0) return;
    ev.preventDefault();
    ev.stopPropagation();
    imageViewerLastPointerClientRef.current = { x: touch.clientX, y: touch.clientY };
    const nextPan = {
      x: touchPan.startPanX + (touch.clientX - touchPan.startClientX),
      y: touchPan.startPanY + (touch.clientY - touchPan.startClientY)
    };
    const clampedPan = clampImageViewerPan(nextPan, imageViewerZoomRef.current);
    setImageViewerPan((prev) => {
      if (
        Math.abs(prev.x - clampedPan.x) <= IMAGE_VIEWER_PAN_EPSILON &&
        Math.abs(prev.y - clampedPan.y) <= IMAGE_VIEWER_PAN_EPSILON
      ) {
        imageViewerPanRef.current = prev;
        return prev;
      }
      imageViewerPanRef.current = clampedPan;
      return clampedPan;
    });
  }, [clampImageViewerPan, clampImageViewerZoom, getImageViewerScale]);

  const handleImageViewerFrameTouchEnd = useCallback((ev: TouchEvent<HTMLDivElement>) => {
    if (ev.touches.length === 0) {
      imageViewerPinchRef.current = null;
      imageViewerTouchPanRef.current = null;
      imageViewerLastPointerClientRef.current = null;
      setImageViewerDragging(false);
      return;
    }

    if (ev.touches.length === 1) {
      const touch = ev.touches[0];
      if (!touch) return;
      imageViewerPinchRef.current = null;
      imageViewerLastPointerClientRef.current = { x: touch.clientX, y: touch.clientY };
      if (imageViewerZoomRef.current <= 0) {
        imageViewerTouchPanRef.current = null;
        setImageViewerDragging(false);
        return;
      }
      const pan = imageViewerPanRef.current;
      imageViewerTouchPanRef.current = {
        startClientX: touch.clientX,
        startClientY: touch.clientY,
        startPanX: pan.x,
        startPanY: pan.y
      };
      setImageViewerDragging(true);
      return;
    }

    const first = ev.touches[0];
    const second = ev.touches[1];
    if (!first || !second) return;
    const center = {
      x: (first.clientX + second.clientX) / 2,
      y: (first.clientY + second.clientY) / 2
    };
    const distance = Math.max(1, Math.hypot(second.clientX - first.clientX, second.clientY - first.clientY));
    imageViewerPinchRef.current = {
      startDistance: distance,
      startZoom: imageViewerZoomRef.current,
      startPan: imageViewerPanRef.current,
      startCenter: center
    };
    imageViewerTouchPanRef.current = null;
    imageViewerLastPointerClientRef.current = center;
    setImageViewerDragging(true);
  }, []);

  const handleImageViewerFrameTouchCancel = useCallback(() => {
    imageViewerPinchRef.current = null;
    imageViewerTouchPanRef.current = null;
    imageViewerLastPointerClientRef.current = null;
    setImageViewerDragging(false);
  }, []);

  const navigateViewerAlbum = useCallback((direction:number)=>{
    if(!imageViewer)return;
    const current=msgs.find(message=>message.id===imageViewer.messageId);if(!current)return;
    const group=mediaGroupFor(msgs,current),index=group.findIndex(item=>item.id===current.id),next=group[index+direction];
    if(next)void openImageViewer(next);
  },[imageViewer,msgs,openImageViewer]);
  const zoomImageViewerFromDock = useCallback((delta: number) => {
    adjustImageViewerZoom(delta, imageViewerLastPointerClientRef.current);
  }, [adjustImageViewerZoom]);

  const clampCurrentImageViewerPan = useCallback(() => {
    const clampedPan = clampImageViewerPan(imageViewerPanRef.current, imageViewerZoomRef.current);
    setImageViewerPan((prev) => {
      if (
        Math.abs(prev.x - clampedPan.x) <= IMAGE_VIEWER_PAN_EPSILON &&
        Math.abs(prev.y - clampedPan.y) <= IMAGE_VIEWER_PAN_EPSILON
      ) {
        imageViewerPanRef.current = prev;
        return prev;
      }
      imageViewerPanRef.current = clampedPan;
      return clampedPan;
    });
  }, [clampImageViewerPan]);

  const handleImageViewerImageLoad = useCallback(() => {
    clampCurrentImageViewerPan();
  }, [clampCurrentImageViewerPan]);

  const openMediaSafely = useCallback(async (url?: string,name?:string) => {
    if(nativeConfig()&&url){try{const blob=await fetchFileBlobWithProgress({url,userId:me?.id});await saveBlobToDisk(blob,name||fileNameFromUrl(url));}catch{setCerr(siteLanguage==='fa'?'فایل ذخیره نشد؛ اتصال و پوشهٔ دانلود رو بررسی کن.':'Could not save the file. Check the connection and download folder.');}return;}
    const ok = await ensureMediaAvailable(url);
    if (!ok || !url || typeof window === "undefined") return;
    window.open(url, "_blank", "noopener,noreferrer");
  }, [ensureMediaAvailable,me?.id,siteLanguage]);

  const cancelInlineDownload = useCallback((id:string)=>{
    const controller=inlineDownloadControllers.current.get(id);
    if(!controller)return;
    controller.abort();
    setInlineMediaDownloads(prev=>({...prev,[id]:{status:'cancelled',progress:0}}));
  },[]);

  const downloadInlineMedia = useCallback(async (message: MessageView) => {
    if (!message.fileUrl || !['image','video','file'].includes(message.kind) || message.isMine) return;
    if(inlineDownloadControllers.current.has(message.id)||inlineMediaDownloadsRef.current[message.id]?.status==='ready')return;
    const controller=new AbortController();inlineDownloadControllers.current.set(message.id,controller);
    setInlineMediaDownloads(prev=>({...prev,[message.id]:{status:'downloading',progress:0}}));
    try {
      const cachedPhoto=message.kind==='image'&&me?.id?await readPhotoCache(me.id,message.fileUrl):null;
      const onProgress=(progress:number)=>{if(!controller.signal.aborted)setInlineMediaDownloads(prev=>prev[message.id]?.status==='downloading'?{...prev,[message.id]:{...prev[message.id],progress}}:prev);};
      const blob=cachedPhoto??(me?.id?await downloadVideo(me.id,message.fileUrl,onProgress,controller.signal):await fetchFileBlobWithProgress({url:message.fileUrl,onProgress,onAbortReady:abort=>{if(controller.signal.aborted)abort();else controller.signal.addEventListener('abort',abort,{once:true});}}));
      if(controller.signal.aborted||inlineDownloadControllers.current.get(message.id)!==controller)return;
      if(message.kind==='image'&&me?.id)void storePhotoCache(me.id,message.fileUrl,blob);
      if(message.kind==='file'){await saveBlobToDisk(blob,message.fileName||fileNameFromUrl(message.fileUrl));setInlineMediaDownloads(prev=>({...prev,[message.id]:{status:'ready',progress:100}}));return;}
      const objectUrl=URL.createObjectURL(blob);
      setInlineMediaDownloads(prev=>{if(prev[message.id]?.objectUrl)URL.revokeObjectURL(prev[message.id].objectUrl!);return {...prev,[message.id]:{status:'ready',progress:100,objectUrl,fresh:true}};});
    } catch(error) {
      if(inlineDownloadControllers.current.get(message.id)!==controller)return;
      if(controller.signal.aborted){setInlineMediaDownloads(prev=>({...prev,[message.id]:{status:'cancelled',progress:0}}));return;}
      setInlineMediaDownloads(prev=>({...prev,[message.id]:{status:'error',progress:0}}));
      setCerr(error instanceof Error?error.message:'Cannot download media');
    } finally {if(inlineDownloadControllers.current.get(message.id)===controller)inlineDownloadControllers.current.delete(message.id);}
  },[me?.id]);

  useEffect(() => {
    if (!imageViewer || typeof window === "undefined" || typeof document === "undefined") return;
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") closeImageViewer();
      if(ev.key==="ArrowLeft"){ev.preventDefault();navigateViewerAlbum(-1);}
      if(ev.key==="ArrowRight"){ev.preventDefault();navigateViewerAlbum(1);}
    };
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("keydown", onEsc);
    };
  }, [closeImageViewer, imageViewer, navigateViewerAlbum]);

  useEffect(() => {
    if (!imageViewer || typeof window === "undefined") return;
    const onMouseMove = (ev: globalThis.MouseEvent) => {
      const drag = imageViewerDragRef.current;
      if (!drag) return;
      const nextPan = {
        x: drag.startPanX + (ev.clientX - drag.startClientX),
        y: drag.startPanY + (ev.clientY - drag.startClientY)
      };
      const clampedPan = clampImageViewerPan(nextPan, imageViewerZoomRef.current);
      setImageViewerPan((prev) => {
        if (
          Math.abs(prev.x - clampedPan.x) <= IMAGE_VIEWER_PAN_EPSILON &&
          Math.abs(prev.y - clampedPan.y) <= IMAGE_VIEWER_PAN_EPSILON
        ) {
          imageViewerPanRef.current = prev;
          return prev;
        }
        imageViewerPanRef.current = clampedPan;
        return clampedPan;
      });
    };
    const onMouseUp = () => stopImageViewerDrag();
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [clampImageViewerPan, imageViewer, stopImageViewerDrag]);

  useEffect(() => {
    if (!imageViewer || typeof window === "undefined") return;
    clampCurrentImageViewerPan();
    window.addEventListener("resize", clampCurrentImageViewerPan);
    return () => window.removeEventListener("resize", clampCurrentImageViewerPan);
  }, [clampCurrentImageViewerPan, imageViewer]);

  useEffect(() => {
    if (!imageViewer) return;
    clampCurrentImageViewerPan();
  }, [clampCurrentImageViewerPan, imageViewer, imageViewerZoom]);

  useEffect(() => {
    if (!avatarCropState || typeof window === "undefined" || typeof document === "undefined") return;
    measureAvatarCropFrame();
    const onResize = () => measureAvatarCropFrame();
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") closeAvatarCrop();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onEsc);
    };
  }, [avatarCropState, closeAvatarCrop, measureAvatarCropFrame]);

  useEffect(() => {
    if (!avatarCropState || typeof window === "undefined") return;
    const onMouseMove = (ev: globalThis.MouseEvent) => {
      const drag = avatarCropDragRef.current;
      if (!drag) return;
      const nextPan = {
        x: drag.startPanX + (ev.clientX - drag.startClientX),
        y: drag.startPanY + (ev.clientY - drag.startClientY)
      };
      const clampedPan = clampAvatarCropPan(nextPan, avatarCropZoomRef.current);
      setAvatarCropPan((prev) => {
        if (
          Math.abs(prev.x - clampedPan.x) <= AVATAR_CROP_PAN_EPSILON &&
          Math.abs(prev.y - clampedPan.y) <= AVATAR_CROP_PAN_EPSILON
        ) {
          avatarCropPanRef.current = prev;
          return prev;
        }
        avatarCropPanRef.current = clampedPan;
        return clampedPan;
      });
    };
    const onMouseUp = () => {
      avatarCropDragRef.current = null;
      setAvatarCropDragging(false);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [avatarCropState, clampAvatarCropPan]);

  useEffect(() => {
    if (!avatarCropState) return;
    const clamped = clampAvatarCropPan(avatarCropPanRef.current, avatarCropZoomRef.current);
    setAvatarCropPan((prev) => {
      if (
        Math.abs(prev.x - clamped.x) <= AVATAR_CROP_PAN_EPSILON &&
        Math.abs(prev.y - clamped.y) <= AVATAR_CROP_PAN_EPSILON
      ) {
        avatarCropPanRef.current = prev;
        return prev;
      }
      avatarCropPanRef.current = clamped;
      return clamped;
    });
  }, [avatarCropBaseSize.height, avatarCropBaseSize.width, avatarCropFrameSize, avatarCropState, avatarCropZoom, clampAvatarCropPan]);

  useEffect(() => () => {
    const activeUrl = avatarCropObjectUrlRef.current;
    if (activeUrl) {
      URL.revokeObjectURL(activeUrl);
      avatarCropObjectUrlRef.current = null;
    }
  }, []);

  const syncPreview = useCallback((track: MediaStreamTrack | null) => {
    if (!localVideoRef.current) return;
    if (!track) {
      localVideoRef.current.pause();localVideoRef.current.srcObject = null;localVideoRef.current.load();previewStreamRef.current=null;
      return;
    }
    const ms = new MediaStream([track]);
    previewStreamRef.current = ms;
    localVideoRef.current.srcObject = ms;
    localVideoRef.current.play().catch(() => undefined);
  }, []);

  const refreshRemoteVideoElements = useCallback(() => {
    const stream = remoteVideoStreamRef.current;
    const liveVideo = remoteVideoIntentRef.current && (stream?.getVideoTracks().some((track) => track.readyState === "live" && !track.muted && track.enabled) ?? false);
    if (!stream || !liveVideo) {
      for(const video of [remoteVideoRef.current,remoteVideoBackdropRef.current]){if(video){video.pause();video.srcObject=null;video.load();}}
      setRemoteVideoOn(false);
      return;
    }
    if (remoteVideoRef.current) {
      if (remoteVideoRef.current.srcObject !== stream) remoteVideoRef.current.srcObject = stream;
      remoteVideoRef.current.play().catch(() => undefined);
    }
    if (remoteVideoBackdropRef.current) {
      if (remoteVideoBackdropRef.current.srcObject !== stream) remoteVideoBackdropRef.current.srcObject = stream;
      remoteVideoBackdropRef.current.play().catch(() => undefined);
    }
    setRemoteVideoOn(true);
  }, []);

  const stopCameraTrack = useCallback(() => {
    cameraTrackRef.current?.stop();
    cameraTrackRef.current = null;
  }, []);

  const stopScreenShare = useCallback(() => {
    const mixed=shareAudioRef.current;shareAudioRef.current=null;
    if(mixed){const sender=pcRef.current?.getSenders().find(s=>s.track===mixed.track),mic=callStreamRef.current?.getAudioTracks()[0]??null;void (sender?sender.replaceTrack(mic):Promise.resolve()).catch(()=>{}).finally(()=>void mixed.close().catch(()=>{}));}

    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    setCallSharing(false);
  }, []);

  const ensureParkedVideoTrack = useCallback((): MediaStreamTrack | null => {
    const active = parkedVideoTrackRef.current;
    if (active && active.readyState === "live") return active;
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d");
    if (!ctx || typeof canvas.captureStream !== "function") return null;
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const stream = canvas.captureStream(5);
    const track = stream.getVideoTracks()[0] ?? null;
    if (!track) return null;
    parkedVideoStreamRef.current = stream;
    parkedVideoTrackRef.current = track;
    return track;
  }, []);

  const cleanupCall = useCallback(() => {
    localVideoIntentRef.current=false;remoteVideoIntentRef.current=false;
    signalSyncRef.current=Promise.resolve();handlingRemoteOfferRef.current=false;
    callEpochRef.current++;muteChannelRef.current?.close();muteChannelRef.current=null;setRemoteCallMuted(false);
    if(pcRef.current)pcRef.current.ondatachannel=null;
    if(pcRef.current){pcRef.current.onconnectionstatechange=null;pcRef.current.onicecandidate=null;pcRef.current.ontrack=null;pcRef.current.onsignalingstatechange=null;}
    candidateOutboxRef.current?.stop();candidateOutboxRef.current=null;
    peerObserverRef.current?.();peerObserverRef.current=null;
    setCallTransport('new');setCallSignaling('stable');
    callRecoveryRef.current?.stop();
    callRecoveryRef.current = null;
    pendingIceRestartRef.current = false;
    pcRef.current?.close();
    pcRef.current = null;
    iceServersRef.current=null;
    for (const pc of groupPcRef.current.values()) {
      pc.close();
    }
    groupPcRef.current.clear();
    callStreamRef.current?.getTracks().forEach((t) => t.stop());
    callStreamRef.current = null;
    stopCameraTrack();
    stopScreenShare();
    videoSenderRef.current = null;
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    if (remoteVideoBackdropRef.current) {
      remoteVideoBackdropRef.current.srcObject = null;
    }
    remoteAudioStreamRef.current = null;
    remoteVideoStreamRef.current = null;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    localDescTypeRef.current = null;
    seenRemoteCandidates.current.clear();
    setCallMuted(false);
    setCallCamOff(true);
    setCallSharing(false);
    setCallConnecting(false);
    setAnsweringCall(false);
    setRemoteVideoOn(false);
    setRemotePeers([]);
    processedGroupSignalIdsRef.current.clear();
    processedDirectSignalIdsRef.current.clear();
    pendingDirectRenegotiationRef.current = null;
    directRenegotiatingRef.current = false;
    parkedVideoTrackRef.current?.stop();
    parkedVideoStreamRef.current?.getTracks().forEach((t) => t.stop());
    parkedVideoTrackRef.current = null;
    parkedVideoStreamRef.current = null;
  }, [stopCameraTrack, stopScreenShare]);

  const sendCallAction = useCallback(async (payload: {
    action: "offer" | "answer" | "candidate" | "end";
    callId?: string;
    sdp?: string;
    offerSignalId?: string;
    candidate?: string;
    mediaIntent?: "audio" | "video";
  }) => {
    if (!cid) return null;
    const epoch=callEpochRef.current;
    const res = await fetch(`/api/chats/${cid}/call`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000)
    });
    callLog('signaling-http',{action:payload.action,status:res.status});
    const data = await parseJson<{ call: CallSessionView }>(res);
    callLog('signaling-response',{action:payload.action,status:res.status,callStatus:data.call?.status});
    if(epoch!==callEpochRef.current)return null;
    if(payload.action!=='candidate'){
      callRef.current=data.call;
      setCall(data.call);
      if(payload.action==='offer'||payload.action==='answer')candidateOutboxRef.current?.activate(data.call.id);
    }
    return data.call;
  }, [cid]);

  const renegotiateDirectCall = useCallback(async (mediaIntent: "audio" | "video", iceRestart = false) => {
    const currentCall = callRef.current;
    const pc = pcRef.current;
    if (!currentCall?.id || !pc) return;
    // Render quality aside, direct-call renegotiation is high-risk state:
    // queue the latest desired media mode and flush it only when signaling is stable.
    pendingDirectRenegotiationRef.current = mediaIntent;
    pendingIceRestartRef.current ||= iceRestart;
    if (directRenegotiatingRef.current || pc.signalingState !== "stable") return;
    directRenegotiatingRef.current = true;
    try {
      const nextIntent = pendingDirectRenegotiationRef.current ?? mediaIntent;
      pendingDirectRenegotiationRef.current = null;
      localDescTypeRef.current = "offer";
      const restarting = pendingIceRestartRef.current;
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true, iceRestart: restarting });
      if (pcRef.current !== pc || callRef.current?.id !== currentCall.id || callRef.current.status === 'ended') return;
      await pc.setLocalDescription(offer);
      const updated = await sendCallAction({
        action: "offer",
        callId: currentCall.id,
        sdp: sanitizeSdp(offer.sdp ?? ""),
        mediaIntent: nextIntent
      });
      if (updated) { pendingIceRestartRef.current = false; setCall(updated); }
    } finally {
      directRenegotiatingRef.current = false;
      const pendingIntent = pendingDirectRenegotiationRef.current;
      if (pendingIntent && pcRef.current?.signalingState === "stable") {
        queueMicrotask(() => {
          renegotiateDirectCall(pendingIntent).catch(() => undefined);
        });
      }
    }
  }, [sendCallAction]);

  const sendGroupSignal = useCallback(async (payload: {
    callId: string;
    toUserId: string;
    signalType: "offer" | "answer" | "candidate" | "leave";
    payload: string;
  }) => {
    if (!cid) return null;
    const res = await fetch(`/api/chats/${cid}/call`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "group-signal",
        ...payload
      })
    });
    const data = await parseJson<{ call: CallSessionView }>(res);
    setCall(data.call);
    return data.call;
  }, [cid]);

  const loadIceServers = useCallback(async (refresh = false) => {
    if (!refresh && iceServersRef.current) return iceServersRef.current;
    const res = await fetch("/api/rtc/config", { credentials: "include", cache: "no-store",signal:AbortSignal.timeout(8000) });
    const data = (await res.json().catch(() => ({}))) as {
      iceServers?: RTCIceServer[];
      iceTransportPolicy?: "all" | "relay";
      error?: string;
    };
    if (!res.ok || !Array.isArray(data.iceServers) || data.iceServers.length === 0) {
      callLog('ice-config',{status:res.status,relayConfigured:false});
      // Keep DM calls usable even when TURN/Coturn is temporarily unavailable.
      iceServersRef.current = [];
      icePolicyRef.current = "all";
      return iceServersRef.current;
    }
    iceServersRef.current = data.iceServers;
    callLog('ice-config',{status:res.status,relayConfigured:true,servers:data.iceServers.length});
    icePolicyRef.current = data.iceTransportPolicy === "all" ? "all" : "relay";
    return iceServersRef.current;
  }, []);

  const ensureGroupLocalMedia = useCallback(async () => {
    if (callStreamRef.current) return callStreamRef.current;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone access is unavailable in this browser.");
    }
    const local = await navigator.mediaDevices.getUserMedia({ audio: callMicrophoneConstraints });
    callStreamRef.current = local;
    return local;
  }, []);

  const upsertRemotePeerStream = useCallback((peerId: string, stream: MediaStream, hasVideo: boolean) => {
    setRemotePeers((prev) => {
      const idx = prev.findIndex((x) => x.peerId === peerId);
      if (idx === -1) return [...prev, { peerId, stream, hasVideo }];
      const next = [...prev];
      next[idx] = { peerId, stream, hasVideo };
      return next;
    });
  }, []);

  const removeRemotePeerStream = useCallback((peerId: string) => {
    setRemotePeers((prev) => prev.filter((x) => x.peerId !== peerId));
  }, []);

  const ensureGroupPc = useCallback(async (peerId: string) => {
    const existing = groupPcRef.current.get(peerId);
    if (existing) return existing;
    const local = await ensureGroupLocalMedia();
    const iceServers = await loadIceServers();
    const pc = new RTCPeerConnection({ iceServers, iceTransportPolicy: icePolicyRef.current });
    local.getTracks().forEach((track) => pc.addTrack(track, local));
    pc.addTransceiver("video", { direction: "sendrecv" });
    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0] ?? new MediaStream([ev.track]);
      const hasVideo = remoteStream.getVideoTracks().some((t) => t.readyState === "live");
      upsertRemotePeerStream(peerId, remoteStream, hasVideo);
      ev.track.onended = () => {
        const stillHasVideo = remoteStream.getVideoTracks().some((t) => t.readyState === "live");
        if (!stillHasVideo && ev.track.kind === "video") {
          upsertRemotePeerStream(peerId, remoteStream, false);
        }
      };
    };
    pc.onicecandidate = (ev) => {
      const currentCall = callRef.current;
      const candidate = ev.candidate?.toJSON();
      if (!currentCall?.id || !candidate) return;
      sendGroupSignal({
        callId: currentCall.id,
        toUserId: peerId,
        signalType: "candidate",
        payload: JSON.stringify(candidate)
      }).catch(() => undefined);
    };
    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      setCallTransport([...groupPcRef.current.values()].some(peer=>peer.connectionState==='connected')?'connected':st);
      if(st==='connected'&&!connectedAt.current)connectedAt.current=Date.now();
      if (st === "failed" || st === "disconnected" || st === "closed") {
        removeRemotePeerStream(peerId);
        groupPcRef.current.delete(peerId);
      }
    };
    groupPcRef.current.set(peerId, pc);
    return pc;
  }, [ensureGroupLocalMedia, loadIceServers, removeRemotePeerStream, sendGroupSignal, upsertRemotePeerStream]);

  const ensureCallPeer = useCallback(async (answering = false) => {
    if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost") {
      throw new Error("Voice call needs HTTPS on public domains. Enable SSL first.");
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error("Microphone access is unavailable in this browser.");
    }
    if (pcRef.current) return pcRef.current;
    const local = await navigator.mediaDevices.getUserMedia({ audio: callMicrophoneConstraints });
    callStreamRef.current = local;
    const iceServers = await loadIceServers();
    // For 1:1 calls, prefer availability over strict relay-only policy.
    const pc = new RTCPeerConnection({ iceServers, iceTransportPolicy: "all" });
    peerObserverRef.current=observeCallPeer(pc,state=>{setCallTransport(state);if(state==='connected'&&!connectedAt.current)connectedAt.current=Date.now();});
    const outbox=new CallCandidateOutbox((callId,candidate)=>sendCallAction({action:'candidate',callId,candidate:JSON.stringify(candidate)}));
    candidateOutboxRef.current=outbox;
    local.getTracks().forEach((track) => pc.addTrack(track, local));
    const wireMute=(channel:RTCDataChannel)=>{if(channel.label!=='chatbox-call-state'){channel.close();return;}muteChannelRef.current=channel;
      channel.onopen=()=>{if(channel.readyState==='open'){channel.send(callStreamRef.current?.getAudioTracks().every(t=>!t.enabled)?'muted':'unmuted');channel.send(localVideoIntentRef.current?'video-on':'video-off');}};
      channel.onmessage=event=>{if(pcRef.current!==pc)return;if(event.data==='muted')setRemoteCallMuted(true);else if(event.data==='unmuted')setRemoteCallMuted(false);else if(event.data==='video-on'||event.data==='video-off'){remoteVideoIntentRef.current=event.data==='video-on';refreshRemoteVideoElements();}};
    };
    pc.ondatachannel=event=>wireMute(event.channel);
    if(!answering)wireMute(pc.createDataChannel('chatbox-call-state'));

    // The answerer must use the video transceiver created by the remote offer.
    // Pre-creating one here gives it a different MID and leaves the offered
    // receiver muted while screen/video flows on a second, unbound track.
    if(!answering){
      const videoTransceiver = pc.addTransceiver("video", { direction: "sendrecv" });
      videoSenderRef.current = videoTransceiver.sender;
      const parked = ensureParkedVideoTrack();
      if (parked) await videoTransceiver.sender.replaceTrack(parked);
    }
    pc.ontrack = (ev) => {
      if (ev.track.kind === "audio") {
        const audioStream = ev.streams[0] ?? remoteAudioStreamRef.current ?? new MediaStream();
        if (!audioStream.getTracks().some((t) => t.id === ev.track.id)) {
          audioStream.addTrack(ev.track);
        }
        remoteAudioStreamRef.current = audioStream;
        const tryPlay = (attempt = 0) => {
          const el = remoteAudioRef.current;
          if (!el) return;
          if (el.srcObject !== audioStream) {
            el.srcObject = audioStream;
          }
          el.play().catch((error) => {
            callError('audio-play-blocked',error);
            if (attempt < 3) {
              setTimeout(() => tryPlay(attempt + 1), 220);
            }
          });
        };
        tryPlay();
        ev.track.onunmute = () => {
          tryPlay();
        };
      }
      if (ev.track.kind === "video") {
        const videoStream = ev.streams[0] ?? remoteVideoStreamRef.current ?? new MediaStream();
        if (!videoStream.getTracks().some((t) => t.id === ev.track.id)) {
          videoStream.addTrack(ev.track);
        }
        remoteVideoStreamRef.current = videoStream;
        refreshRemoteVideoElements();
        ev.track.onmute = () => {
          refreshRemoteVideoElements();
        };
        ev.track.onunmute = () => {
          refreshRemoteVideoElements();
        };
        ev.track.onended = () => {
          remoteVideoStreamRef.current?.removeTrack(ev.track);
          refreshRemoteVideoElements();
        };
      }
    };
    pc.onicecandidate = (ev) => {
      const candidate = ev.candidate?.toJSON();
      if(candidate)outbox.add(candidate);
    };
    const recovery = new CallRecovery(() => callRef.current?.status==='active'?pc.connectionState:'new', async () => {
      if (pcRef.current !== pc || !callRef.current || callRef.current.status === 'ended') return;
      setCallConnecting(true);
      // Fetch fresh self-hosted TURN credentials for long calls too.
      const epoch = callEpochRef.current;
      const servers = await loadIceServers(true);
      if (pcRef.current !== pc || callEpochRef.current !== epoch || pc.connectionState === 'connected') return;
      pc.setConfiguration({ ...pc.getConfiguration(), iceServers: servers });
      await renegotiateDirectCall(localVideoIntentRef.current ? 'video' : 'audio', true);
    }, () => {
      if (pcRef.current === pc) setCallErr('Unable to restore the connection. Check your internet connection.');
    });
    callRecoveryRef.current = recovery;
    pc.onconnectionstatechange = () => {
      if (pcRef.current !== pc) return;
      const st = pc.connectionState;
      setCallConnecting(st === 'new' || st === 'connecting' || st === 'disconnected' || st === 'failed');
      if (st === 'connected') setCallErr('');
      recovery.update();
    };
    pc.onsignalingstatechange = () => {
      if(pcRef.current!==pc)return;setCallSignaling(pc.signalingState);
      // Direct-call media changes intentionally wait for stable before re-offering.
      if (
        pc.signalingState === "stable" &&
        pendingDirectRenegotiationRef.current &&
        !directRenegotiatingRef.current && !handlingRemoteOfferRef.current
      ) {
        renegotiateDirectCall(pendingDirectRenegotiationRef.current).catch(() => undefined);
      }
    };
    pcRef.current = pc;
    return pc;
  }, [cleanupCall, ensureParkedVideoTrack, loadIceServers, refreshRemoteVideoElements, renegotiateDirectCall, sendCallAction]);

  useEffect(() => {
    const online = () => callRecoveryRef.current?.online();
    window.addEventListener('online', online);
    return () => window.removeEventListener('online', online);
  }, []);

  const ensureGroupOutboundOffers = useCallback(async (activeCall?: CallSessionView | null) => {
    const current = activeCall ?? call;
    if (!current || !me || !chat || chat.kind !== "group") return;
    const callId = current.id;
    const peers = (current.participants ?? []).filter((id) => id !== me.id);
    for (const peerId of peers) {
      if (me.id.localeCompare(peerId) >= 0) continue;
      if (groupPcRef.current.has(peerId)) continue;
      const pc = await ensureGroupPc(peerId);
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      await sendGroupSignal({
        callId,
        toUserId: peerId,
        signalType: "offer",
        payload: sanitizeSdp(offer.sdp ?? "")
      });
    }
  }, [call, chat, ensureGroupPc, me, sendGroupSignal]);

  const syncGenerationRef=useRef({friends:0,requests:0,alerts:0});
  const signedInUserRef=useRef(me?.id);signedInUserRef.current=me?.id;
  const loadMe = useCallback(async (signal?: AbortSignal) => {
    const res = await fetch("/api/me", { credentials: "include", cache: "no-store", signal });
    if (res.status===401) {setMe(prev=>prev===null?prev:null);return null;}
    if (!res.ok) throw new Error("Unable to load your account.");
    const data = await parseJson<{ user: SelfUser }>(res);
    try {
      const progress=JSON.parse(localStorage.getItem(onboardingProgressKey(data.user.id))||"null");
      if(progress&&!progress.paused&&!localStorage.getItem("chatbox:onboarding:done:"+data.user.id))document.documentElement.dataset.chatboxWelcomePending=data.user.id;
      else if(document.documentElement.dataset.chatboxWelcomePending===data.user.id)delete document.documentElement.dataset.chatboxWelcomePending;
    } catch {}
    setMe((prev) => (samePublicUser(prev, data.user) ? prev : data.user));
    return data.user;
  }, []);

  const loadBlockedUsers = useCallback(async () => {
    if (!me) {
      if (blockedUsersRef.current.length) setBlockedUsers([]);
      return;
    }
    const res = await fetch("/api/users/block", { credentials: "include", cache: "no-store" });
    if (!res.ok) return;
    const data = await parseJson<{ users: PublicUser[] }>(res);
    if (!sameUsers(blockedUsersRef.current, data.users)) {
      setBlockedUsers(data.users);
    }
  }, [me]);

  const loadFriendRequests = useCallback(async () => {
    const generation=++syncGenerationRef.current.requests;
    if (!me) {
      if (friendRequestsRef.current.length) setFriendRequests([]);
      if (sentFriendRequestsRef.current.length) setSentFriendRequests([]);
      return;
    }
    const res = await fetch("/api/friends/requests", { credentials: "include", cache: "no-store" });
    if (!res.ok) return;
    const data = await parseJson<{ requests: FriendRequestView[]; sentRequests?: SentFriendRequestView[] }>(res);
    if(generation!==syncGenerationRef.current.requests||signedInUserRef.current!==me.id)return;
    if (!sameFriendRequests(friendRequestsRef.current, data.requests)) {
      setFriendRequests(data.requests);
    }
    const nextSentRequests = data.sentRequests ?? [];
    if (!sameSentFriendRequests(sentFriendRequestsRef.current, nextSentRequests)) {
      setSentFriendRequests(nextSentRequests);
    }
  }, [me]);

  const loadFriends = useCallback(async () => {
    const generation=++syncGenerationRef.current.friends;
    if (!me) {
      if (friendsRef.current.length) setFriends([]);
      return;
    }
    const res = await fetch("/api/friends", { credentials: "include", cache: "no-store" });
    if (!res.ok) return;
    const data = await parseJson<{ users: PublicUser[] }>(res);
    if(generation!==syncGenerationRef.current.friends||signedInUserRef.current!==me.id)return;
    if (!sameUsers(friendsRef.current, data.users)) {
      setFriends(data.users);
    }
  }, [me]);

  const loadPresence = useCallback(async () => {
    if (!me) {
      if (onlineUserIdsRef.current.length) setOnlineUserIds([]);
      if (Object.keys(lastSeenByUserIdRef.current).length) setLastSeenByUserId({});
      if (Object.keys(manualOfflineAtByUserIdRef.current).length) setManualOfflineAtByUserId({});
      if (Object.keys(userActivitiesRef.current).length) setUserActivities({});
      if (Object.keys(presenceModesRef.current).length) setPresenceModes({});
      return;
    }
    const res = await fetch("/api/users/presence", { credentials: "include", cache: "no-store" });
    if (!res.ok) return;
    const data = await parseJson<{ onlineUserIds: string[]; lastSeen: Record<string, string>; activities?: Record<string, UserActivityState>; presenceModes?: Record<string, PresenceMode>; manualOfflineAt?: Record<string, string> }>(res);
    const nextOnline = data.onlineUserIds ?? [];
    const nextLastSeen = data.lastSeen ?? {};
    const nextManualOfflineAt = data.manualOfflineAt ?? {};
    const nextActivities = data.activities ?? {};
    const nextPresenceModes = data.presenceModes ?? {};
    if (
      nextOnline.length !== onlineUserIdsRef.current.length ||
      nextOnline.some((id, idx) => id !== onlineUserIdsRef.current[idx])
    ) {
      setOnlineUserIds(nextOnline);
    }
    const prevLastSeen = lastSeenByUserIdRef.current;
    const nextLastSeenKeys = Object.keys(nextLastSeen);
    const prevLastSeenKeys = Object.keys(prevLastSeen);
    const sameLastSeen =
      nextLastSeenKeys.length === prevLastSeenKeys.length &&
      nextLastSeenKeys.every((key) => prevLastSeen[key] === nextLastSeen[key]);
    if (!sameLastSeen) {
      setLastSeenByUserId(nextLastSeen);
    }
    const prevManualOfflineAt = manualOfflineAtByUserIdRef.current;
    const nextManualKeys = Object.keys(nextManualOfflineAt);
    const prevManualKeys = Object.keys(prevManualOfflineAt);
    const sameManualOfflineAt =
      nextManualKeys.length === prevManualKeys.length &&
      nextManualKeys.every((key) => prevManualOfflineAt[key] === nextManualOfflineAt[key]);
    if (!sameManualOfflineAt) {
      setManualOfflineAtByUserId(nextManualOfflineAt);
    }
    const prevActivities = userActivitiesRef.current;
    const nextActivityKeys = Object.keys(nextActivities);
    const prevActivityKeys = Object.keys(prevActivities);
    const sameActivities =
      nextActivityKeys.length === prevActivityKeys.length &&
      nextActivityKeys.every((key) => {
        const prev = prevActivities[key];
        const next = nextActivities[key];
        return prev?.chatId === next?.chatId && prev?.kind === next?.kind && prev?.updatedAt === next?.updatedAt;
      });
    if (!sameActivities) {
      setUserActivities(nextActivities);
    }
    const prevPresenceModes = presenceModesRef.current;
    const nextPresenceKeys = Object.keys(nextPresenceModes);
    const prevPresenceKeys = Object.keys(prevPresenceModes);
    const samePresenceModes =
      nextPresenceKeys.length === prevPresenceKeys.length &&
      nextPresenceKeys.every((key) => prevPresenceModes[key] === nextPresenceModes[key]);
    if (!samePresenceModes) {
      setPresenceModes(nextPresenceModes);
    }
  }, [me]);
  const hasProfileChanges = useMemo(() => {
    const currentDisplayName = me?.displayName ?? "";
    const currentUsername = (me?.username ?? "").replace(/^@/, "");
    const currentBio = me?.bio ?? "";
    const currentLinkOnly = Boolean(me?.discoverableByLinkOnly);
    if (profileDisplayName !== currentDisplayName) return true;
    if (profileUsername !== currentUsername) return true;
    if (profileBio !== currentBio) return true;
    if (profileLinkOnly !== currentLinkOnly) return true;
    return false;
  }, [me, profileDisplayName, profileUsername, profileBio, profileLinkOnly]);
  const hasMyAccountChanges = useMemo(() => {
    const currentDisplayName = me?.displayName ?? "";
    const currentUsername = (me?.username ?? "").replace(/^@/, "");
    const currentBio = me?.bio ?? "";
    if (myAccountDisplayName !== currentDisplayName) return true;
    if (myAccountUsername !== currentUsername) return true;
    if (myAccountBio !== currentBio) return true;
    return false;
  }, [me, myAccountDisplayName, myAccountUsername, myAccountBio]);

  const loadChats = useCallback(async () => {
    if (!me) return;
    const headers: HeadersInit = {};
    if (chatsRef.current.length && chatsEtagRef.current) {
      headers["If-None-Match"] = chatsEtagRef.current;
    }
    const res = await fetch("/api/chats", { credentials: "include", cache: "no-cache", headers });
    if (res.status === 304) return;
    const nextEtag = res.headers.get("etag");
    if (nextEtag) {
      chatsEtagRef.current = nextEtag;
    }
    const data = await parseJson<{ chats: ChatListItem[] }>(res);
    for (const item of data.chats) {
      if (item.hasMessages || item.isAdminSupport) discardedEmptyChatIdsRef.current.delete(item.id);
    }
    const nextChats = data.chats.filter((item) => item.isAdminSupport || !discardedEmptyChatIdsRef.current.has(item.id));
    const listedIds = new Set(nextChats.map((item) => item.id));
    const missingIds = chatsRef.current.filter(item => !listedIds.has(item.id)).map(item => item.id);
    if (missingIds.length) {
      const cached = readSessionJson<CachedMessagesSnapshot>(MESSAGES_CACHE_STORAGE_KEY);
      for (const id of missingIds) {
        delete messagesCacheByChatRef.current[id];
        delete messagePageInfoByChatRef.current[id];
        for (const key of Object.keys(messagesEtagByQueryRef.current)) if (key.startsWith(id + "|")) delete messagesEtagByQueryRef.current[key];
        if (cached?.userId === me.id) delete cached.chats[id];
        if (activeChatIdRef.current === id) { chatViewEpochRef.current += 1; setMsgs([]); }
      }
      if (cached?.userId === me.id) writeSessionJson(MESSAGES_CACHE_STORAGE_KEY, cached);
    }
    setTransientChats((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of Object.keys(next)) {
        if (listedIds.has(id) || discardedEmptyChatIdsRef.current.has(id)) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
    if (!sameChats(chatsRef.current, nextChats)) {
      setChats(nextChats);
    }
    const fromHash = hashChatId();
    let resolvedChatId = cid;
    if (fromHash && nextChats.some((x) => x.id === fromHash)) {
      if (cid !== fromHash) setCid(fromHash);
      resolvedChatId = fromHash;
      writeSessionJson(CHATS_CACHE_STORAGE_KEY, {
        version: CACHE_SCHEMA_VERSION,
        userId: me.id,
        savedAt: Date.now(),
        activeChatId: resolvedChatId,
        etag: chatsEtagRef.current || undefined,
        chats: nextChats
      } satisfies CachedChatsSnapshot);
      return;
    }
    if (!cid && nextChats[0]) {
      resolvedChatId = nextChats[0].id;
      setCid(nextChats[0].id);
    }
    if (cid && !nextChats.some((x) => x.id === cid) && !transientChatsRef.current[cid]) {
      resolvedChatId = nextChats[0]?.id ?? "";
      setMsgs([]);
      setCid(resolvedChatId);
    }
    writeSessionJson(CHATS_CACHE_STORAGE_KEY, {
      version: CACHE_SCHEMA_VERSION,
      userId: me.id,
      savedAt: Date.now(),
      activeChatId: resolvedChatId,
      etag: chatsEtagRef.current || undefined,
      chats: nextChats
    } satisfies CachedChatsSnapshot);
  }, [me, cid]);

  const loadMsgs = useCallback(async (mode: MessageQueryMode = "latest") => {
    if (!me || !cid) {
      if (msgsRef.current.length) setMsgs([]);
      return;
    }

    const chatId = cid;
    if (activeChatIdRef.current !== chatId) return;
    const viewEpoch = chatViewEpochRef.current;
    const isCurrentView = () => activeChatIdRef.current === chatId && chatViewEpochRef.current === viewEpoch;
    const chatPage = messagePageInfoByChatRef.current[chatId];
    let queryMode: MessageQueryMode = mode;
    let cursor = queryMode === "after"
      ? (chatPage?.newestCursor ?? "")
      : queryMode === "before"
        ? (chatPage?.oldestCursor ?? "")
        : "";
    if (queryMode !== "latest" && queryMode !== "sync" && !cursor) {
      queryMode = "latest";
      cursor = "";
    }

    const qs = new URLSearchParams();
    qs.set("limit", String(MESSAGE_PAGE_LIMIT));
    qs.set("markSeen", "0");
    if (queryMode === "after") qs.set("after", cursor);
    if (queryMode === "before") qs.set("before", cursor);
    const notificationTarget=notificationTargetRef.current;
    if(notificationTarget?.chatId===chatId && (queryMode==='latest'||queryMode==='sync')) {chatScroll.pending.current=null;shouldStickToBottomRef.current=false;qs.set('around',notificationTarget.messageId);}
    const savedScroll=readChatScroll(me.id,chatId);
    if(queryMode==='latest'&&!qs.has('around')&&savedScroll&&!savedScroll.bottom&&savedScroll.around){
      qs.set('around',savedScroll.around);
    }
    const queryKey = messageEtagQueryKey(chatId, queryMode, cursor, MESSAGE_PAGE_LIMIT)+(qs.get('around')||'');

    const headers: HeadersInit = {};
    const knownEtag = messagesEtagByQueryRef.current[queryKey];
    if (knownEtag) {
      headers["If-None-Match"] = knownEtag;
    }

    const wrap = mref.current;
    const prevHeight = wrap?.scrollHeight ?? 0;
    const prevTop = wrap?.scrollTop ?? 0;
    if (queryMode !== "before" && wrap && !chatScroll.pending.current) {
      const gap = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight;
      shouldStickToBottomRef.current = gap < 12;
    }

    const res = await fetch(`/api/chats/${chatId}/messages?${qs.toString()}`, {
      credentials: "include",
      cache: "no-cache",
      headers
    });
    if (!isCurrentView()) return;
    if(res.status===400 && qs.has('around') && !notificationTarget){
      forgetChatScroll(me.id,chatId);
      chatScroll.pending.current=null;shouldStickToBottomRef.current=true;
      await loadMsgs('latest');return;
    }
    if (res.status === 304) {
      if (queryMode === "latest" || queryMode === "sync") {
        const cached = messagesCacheByChatRef.current[chatId];
        if (cached && !sameMessages(msgsRef.current, cached)) {
          setMsgs(cached);
        } else if (!cached && knownEtag) {
          delete messagesEtagByQueryRef.current[queryKey];
          await loadMsgs("latest");
        }
      }
      return;
    }
    if (!isCurrentView()) return;
    const nextEtag = res.headers.get("etag");
    if (nextEtag) {
      messagesEtagByQueryRef.current[queryKey] = nextEtag;
    }

    const data = await parseJson<{ messages: MessageView[]; pageInfo: MessagePageInfo;history?:CallHistoryItem[] }>(res);
    if (!isCurrentView()) return;
    let initialHistory=data.history;
    if(!initialHistory&&!callHistoryByChatRef.current[chatId]){
      const historyResponse=await fetch(`/api/chats/${chatId}/call`,{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(8000)});
      const snapshot=await parseJson<{history?:CallHistoryItem[]}>(historyResponse);initialHistory=snapshot.history||[];
    }
    if(!isCurrentView())return;
    if(initialHistory){const items=initialHistory.filter(item=>!hiddenCallIdsRef.current.has(me.id+':'+item.id));callHistoryByChatRef.current[chatId]=items;setCallHistory(previous=>previous.chatId===chatId&&JSON.stringify(previous.items)===JSON.stringify(items)?previous:{chatId,items});}
    let incomingMessages = Array.isArray(data.messages) ? data.messages : [];
    const loadedIds = new Set(incomingMessages.map(message => message.id));
    const unobservedSends = (confirmedSendsRef.current[chatId] ?? []).filter(message => !loadedIds.has(message.id));
    confirmedSendsRef.current[chatId] = unobservedSends;
    incomingMessages = mergeAndSortMessages(incomingMessages, unobservedSends);
    const incomingInfo = data.pageInfo ?? {
      oldestCursor: "",
      newestCursor: "",
      hasOlder: false,
      hasNewer: false
    };

    const previousInfo = messagePageInfoByChatRef.current[chatId];
    if (previousInfo && queryMode === "latest" && qs.has("around") && !notificationTarget) {
      const cached=messagesCacheByChatRef.current[chatId]||[];
      const first=mergeAndSortMessages(cached,incomingMessages)[0];
      const extendsHistory=first?.id===incomingMessages[0]?.id&&first?.id!==cached[0]?.id;
      messagePageInfoByChatRef.current[chatId]={...previousInfo,
        oldestCursor:extendsHistory?incomingInfo.oldestCursor:previousInfo.oldestCursor,
        hasOlder:extendsHistory?incomingInfo.hasOlder:previousInfo.hasOlder};
    } else if (!previousInfo || queryMode === "latest") {
      messagePageInfoByChatRef.current[chatId] = incomingInfo;
    } else if (queryMode === "after" || queryMode === "sync") {
      messagePageInfoByChatRef.current[chatId] = {
        oldestCursor: previousInfo.oldestCursor || incomingInfo.oldestCursor,
        newestCursor: incomingInfo.newestCursor || previousInfo.newestCursor,
        hasOlder: previousInfo.hasOlder || incomingInfo.hasOlder,
        hasNewer: incomingInfo.hasNewer
      };
    } else {
      messagePageInfoByChatRef.current[chatId] = {
        oldestCursor: incomingInfo.oldestCursor || previousInfo.oldestCursor,
        newestCursor: previousInfo.newestCursor || incomingInfo.newestCursor,
        hasOlder: incomingInfo.hasOlder,
        hasNewer: previousInfo.hasNewer || incomingInfo.hasNewer
      };
    }

    let nextMessages = msgsRef.current;
    if (queryMode === "latest") {
      nextMessages = qs.has("around") ? mergeAndSortMessages(messagesCacheByChatRef.current[chatId] || [], incomingMessages) : incomingMessages;
    } else if (queryMode === "sync") {
      nextMessages = mergeAndSortMessages(msgsRef.current, incomingMessages);
    } else {
      nextMessages = mergeAndSortMessages(msgsRef.current, incomingMessages);
    }
    if ((queryMode === "after" || queryMode === "sync") && !shouldStickToBottomRef.current) {
      const knownIds = new Set(msgsRef.current.map((msg) => msg.id));
      const unseenIncoming = nextMessages.filter((msg) => !knownIds.has(msg.id) && !msg.isMine && !msg.isReadByMe).length;
      if (unseenIncoming > 0) {
        newMessagesBelowCountRef.current += unseenIncoming;
        setNewMessagesBelowCount(newMessagesBelowCountRef.current);
        setShowScrollBottomButton(true);
      }
    }
    messagesCacheByChatRef.current[chatId] = nextMessages;

    if (!sameMessages(msgsRef.current, nextMessages)) {
      setMsgs(nextMessages);
      if (queryMode === "before" && wrap) {
        requestAnimationFrame(() => {
          const node = mref.current;
          if (!node || !isCurrentView()) return;
          const heightDiff = node.scrollHeight - prevHeight;
          node.scrollTop = Math.max(0, prevTop + heightDiff);
        });
      }
    }

    // The live-page cache above keeps already loaded newer messages while
    // prepending history. Do not persist stale message windows on every poll.
  }, [me, cid]);

  const markCurrentChatSeen = useCallback(async () => {
    if (!cid || document.querySelector(".brandIntro")) return;
    try {
      await fetch(`/api/chats/${cid}/seen`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageIds: msgsRef.current.map((msg) => msg.id) })
      });
      setChats((prev) => prev.map((item) => item.id === cid ? { ...item, unreadCount: 0 } : item));
    } catch {
      // Seen state will retry on the next bottom reach.
    }
  }, [cid]);

  const loadOlderMessages = useCallback(async () => {
    if (!me || !cid) return;
    if (loadingOlderMessagesRef.current) return;
    const pageInfo = messagePageInfoByChatRef.current[cid];
    if (!pageInfo?.hasOlder || !pageInfo.oldestCursor) return;
    loadingOlderMessagesRef.current = true;
    setLoadingOlderMessages(true);
    try {
      await loadMsgs("before");
    } finally {
      loadingOlderMessagesRef.current = false;
      setLoadingOlderMessages(false);
    }
  }, [me, cid, loadMsgs]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setAuthBootError(false);
    const timer = window.setTimeout(() => controller.abort(), 15000);
    void loadMe(controller.signal).then(() => { if(active)setAuthReady(true); })
      .catch(() => { if(active){if(nativeConfig()){setAuthReady(true);setAuthBootError(false);}else setAuthBootError(true);} })
      .finally(() => clearTimeout(timer));
    return () => { active=false;clearTimeout(timer);controller.abort(); };
  }, [loadMe,authBootAttempt]);

  useEffect(() => {
    if (!me?.accountDeletionDeletesAt) return;
    setDeleteAccountNow(Date.now());
    const timer = window.setInterval(() => {
      const now = Date.now();
      setDeleteAccountNow(now);
      if (new Date(me.accountDeletionDeletesAt ?? "").getTime() <= now) {
        loadMe().catch(() => undefined);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [loadMe, me?.accountDeletionDeletesAt]);

  useEffect(() => {
    setMode(authModeFromPath());
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem("chatbox.pinnedChats");
      if (!raw) return;
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        setPinnedChatIds(parsed.filter((x): x is string => typeof x === "string"));
      }
    } catch {
      // Ignore invalid local storage data.
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("chatbox.pinnedChats", JSON.stringify(pinnedChatIds));
  }, [pinnedChatIds]);

  useEffect(() => {
    const close = () => {
      setMessageMenu(null);
      setChatCtxMenu(null);
    };
    const onEsc = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") close();
    };
    window.addEventListener("click", close);
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", onEsc);
    };
  }, []);

  useEffect(() => {
    if (!chatInteractionLocked) return;
    setEmojiOpen(false);
    setAttachOpen(false);
    setReplyTo(null);
    setEditingMessageId(null);
    setMessageMenu(null);
  }, [chatInteractionLocked]);

  useEffect(() => {
    if (!me) return;
    loadChats().catch(() => undefined);
    loadBlockedUsers().catch(() => undefined);
    loadFriendRequests().catch(() => undefined);
    loadFriends().catch(() => undefined);
    loadLoginAlerts(true).catch(() => undefined);
    loadPresence().catch(() => undefined);
    const refresh=()=>{if(!document.hidden)void liveActionsRef.current.refresh();};
    const timer=setInterval(refresh,12000);
    return()=>clearInterval(timer);
  }, [me?.id]);

  useEffect(() => {
    const expiringRequests = [...friendRequests, ...sentFriendRequests];
    if (!expiringRequests.length || typeof window === "undefined") return;
    const nextExpiry = Math.min(
      ...expiringRequests
        .map((req) => new Date(req.expiresAt).getTime())
        .filter((time) => Number.isFinite(time))
    );
    if (!Number.isFinite(nextExpiry)) return;
    const timer = window.setTimeout(() => {
      loadFriendRequests().catch(() => undefined);
    }, Math.max(250, nextExpiry - Date.now() + 250));
    return () => window.clearTimeout(timer);
  }, [friendRequests, loadFriendRequests, sentFriendRequests]);

  useEffect(() => {
    if (!me || !cid) return;
    loadMsgs("latest").catch(() => undefined);
    const hidden = typeof document !== "undefined" && document.hidden;
    const appendIntervalMs = hidden ? 15000 : 5000;
    const syncIntervalMs = hidden ? 20000 : 3000;
    const appendPoll = setInterval(() => liveActionsRef.current.messages("after").catch(() => undefined), appendIntervalMs);
    const syncPoll = setInterval(() => liveActionsRef.current.messages("sync").catch(() => undefined), syncIntervalMs);
    return () => { clearInterval(appendPoll);clearInterval(syncPoll); };
  }, [me?.id,cid]);

  useEffect(() => {
    if (!me || typeof window === "undefined" || typeof document === "undefined") return;
    const refreshNow = () => {
      if (document.hidden) return;
      loadChats().catch(() => undefined);
      loadFriendRequests().catch(() => undefined);
      loadFriends().catch(() => undefined);
      loadLoginAlerts(true).catch(() => undefined);
      loadPresence().catch(() => undefined);
      if (cid) {
        loadMsgs("after").catch(() => undefined);
        loadMsgs("sync").catch(() => undefined);
      }
    };
    const onVisible = () => refreshNow();
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", onVisible);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [me, cid, loadChats, loadFriendRequests, loadFriends, loadMsgs, loadPresence]);

  useEffect(() => {
    if (!me) return;
    const syncFromHash = () => {
      const id = hashChatId();
      if (!id) return;
      if (!chats.some((c) => c.id === id)) return;
      setCid((prev) => (prev === id ? prev : id));
    };
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    return () => window.removeEventListener("hashchange", syncFromHash);
  }, [me, chats]);

  useEffect(() => {
    if (!cid || typeof window === "undefined") return;
    const hash = `#${encodeURIComponent(cid)}`;
    const path = me && (window.location.pathname === "/login" || window.location.pathname === "/register")
      ? "/"
      : window.location.pathname;
    const nextUrl = `${path}${hash}`;
    const curUrl = `${window.location.pathname}${window.location.hash}`;
    if (curUrl !== nextUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [cid, me]);

  useEffect(() => {
    callRef.current = call;
  }, [call]);

  useEffect(() => {
    if (!me || typeof window === "undefined") return;
    if (window.location.pathname === "/login" || window.location.pathname === "/register") {
      const hash = window.location.hash || "";
      window.history.replaceState(null, "", `/${hash}`);
    }
  }, [me]);

  useEffect(() => {
    if (!authReady || typeof window === "undefined") return;
    if (!me && window.location.pathname === "/") {
      const hash = window.location.hash || "";
      window.history.replaceState(null, "", `/login${hash}`);
    }
  }, [authReady, me]);

  useEffect(() => {
    if (!me || typeof window === "undefined") return;
    const incomingLink = readIncomingUserLink();
    if (!incomingLink || handledIncomingLinkRef.current === incomingLink) return;
    handledIncomingLinkRef.current = incomingLink;
    openUser(incomingLink)
      .then(() => {
        if (window.location.pathname.startsWith("/u/")) {
          window.history.replaceState(null, "", "/");
        }
      })
      .catch((error) => {
        handledIncomingLinkRef.current = "";
        setCerr(error instanceof Error ? error.message : "Cannot open shared user link");
      });
  }, [me]);

  useEffect(() => {
    if (!me || typeof window === "undefined") return;
    const token = readIncomingChannelToken();
    const marker = token ? `channel:${token}` : "";
    if (!token || handledIncomingLinkRef.current === marker) return;
    handledIncomingLinkRef.current = marker;
    fetch(`/api/channels/${encodeURIComponent(token)}`, { credentials: "include", cache: "no-store" })
      .then((res) => parseJson<{ channel: PublicChannel }>(res))
      .then((data) => {
        setChannelPreviewToken(token);
        setChannelPreview(data.channel);
        setChannelPreviewOpen(true);
      })
      .catch((error) => {
        handledIncomingLinkRef.current = "";
        setCerr(error instanceof Error ? error.message : "Cannot open channel link");
      });
  }, [me]);

  useEffect(() => {
    if (!CALL_FEATURE_ENABLED) {
      cleanupCall();
      setCall(null);
      setIncomingCall(false);
      setCallPanelOpen(false);
      return;
    }
    if (!me?.id || !cid) return;
    let alive = true;
    let busy = false;
    const controller = new AbortController();
    const tick = async () => {
      if(callSetupRef.current || busy)return;
      busy = true;
      try {
        const epoch=callEpochRef.current;
        const before=callRef.current;
        const res = await fetch(`/api/chats/${cid}/call`, { credentials: "include", cache: "no-store",signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]) });
        const data = await parseJson<{ call: CallSessionView | null; history?:CallHistoryItem[] }>(res);
        if (!alive) return;
        if(data.history){const items=data.history.filter(item=>!hiddenCallIdsRef.current.has(me!.id+':'+item.id));callHistoryByChatRef.current[cid]=items;setCallHistory(previous=>previous.chatId===cid&&JSON.stringify(previous.items)===JSON.stringify(items)?previous:{chatId:cid,items});}
        if(callSetupRef.current||epoch!==callEpochRef.current)return;
        if(before!==callRef.current){callLog('stale-poll-ignored');return;}
        callRef.current=data.call;
        setCall(data.call);
      } catch {
        if (!alive) return;
      }
      finally {busy = false;}
    };
    tick().catch(() => undefined);
    const wake=()=>{if(!document.hidden)void tick();};
    window.addEventListener('online',wake);document.addEventListener('visibilitychange',wake);
    const intervalMs = typeof document !== "undefined" && document.hidden ? 5000 : 2200;
    const i = setInterval(() => tick().catch(() => undefined), intervalMs);
    return () => {
      alive = false;controller.abort();
      window.removeEventListener('online',wake);document.removeEventListener('visibilitychange',wake);
      clearInterval(i);
    };
  }, [cleanupCall, me?.id, cid]);

  useEffect(()=>{
    if(!endedCall||endedCueRef.current===endedCall.id)return;
    endedCueRef.current=endedCall.id;playCallCue(endedCall.outcome==='busy'?'busy':'end');
  },[endedCall]);
  useEffect(()=>{
    if(!call||call.status==='ended')return;
    const release=()=>{if(!pcRef.current&&!groupPcRef.current.size)return;const body=JSON.stringify({action:'end',callId:call.id});navigator.sendBeacon(`/api/chats/${call.chatId}/call`,new Blob([body],{type:'application/json'}));};
    window.addEventListener('pagehide',release);return()=>window.removeEventListener('pagehide',release);
  },[call?.id,call?.status]);
  useEffect(()=>{
    if(!call||call.status!=='active')return;
    const heartbeat=()=>{if(!pcRef.current&&!groupPcRef.current.size)return;void fetch(`/api/chats/${call.chatId}/call`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'heartbeat',callId:call.id}),signal:AbortSignal.timeout(8000)}).catch(()=>{});};
    heartbeat();const timer=setInterval(heartbeat,15000);return()=>clearInterval(timer);
  },[call?.id,call?.status]);

  useEffect(()=>{
    if(!call||call.status!=='active')return;
    callRecoveryRef.current?.update();
    if(callTransport==='connected'&&connectedCueRef.current!==call.id){connectedCueRef.current=call.id;playCallCue('connect');}
    if(callTransport!=='connected'||reportedConnectedRef.current===call.id)return;
    const id=call.id;reportedConnectedRef.current=id;
    void fetch(`/api/chats/${call.chatId}/call`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'connected',callId:id}),signal:AbortSignal.timeout(8000)}).then(r=>{if(!r.ok)throw Error('Connection confirmation failed');}).catch(()=>{if(reportedConnectedRef.current===id)reportedConnectedRef.current='';});
  },[call,callTransport]);

  useEffect(() => {
    if (!call || !me || !chat) return;
    const epoch=callEpochRef.current;
    const run = async () => {
      try {
        if(epoch!==callEpochRef.current||callRef.current?.id!==call.id)return;
        if (call.status === "ended") {
          if(liveCallIdsRef.current.delete(call.id)&&endedCueRef.current!==call.id){endedCueRef.current=call.id;playCallCue('end');}
          if(endedShown.current!==call.id&&callPanelOpen){endedShown.current=call.id;setEndedCall({id:call.id,chatId:chat.id,outcome:!call.endedByUserId&&!call.answerSdp&&Date.now()-Date.parse(call.createdAt)>=45000?'no-answer':undefined,name:chat.title,avatar:chat.avatarUrl,seconds:connectedAt.current?Math.floor((Date.now()-connectedAt.current)/1000):0});}
          connectedAt.current=0;
          setIncomingCall(false);
          if(pcRef.current||callStreamRef.current)cleanupCall();
          setCall(null);
          setCallPanelOpen(false);
          return;
        }

        liveCallIdsRef.current.add(call.id);
        if (chat.kind === "group") {
          if (call.initiatorId !== me.id && !callStreamRef.current) {
            setIncomingCall(true);
            setCallPanelOpen(true);
            return;
          }

          const signals = (call.signals ?? []) as StoredCallSignal[];
          for (const signal of signals) {
            if (processedGroupSignalIdsRef.current.has(signal.id)) continue;
            processedGroupSignalIdsRef.current.add(signal.id);
            if (signal.toUserId !== me.id) continue;
            if (signal.fromUserId === me.id) continue;

            if (signal.type === "offer") {
              const pc = await ensureGroupPc(signal.fromUserId);
              if (pc.signalingState !== "stable") continue;
              await pc.setRemoteDescription({ type: "offer", sdp: sanitizeSdp(signal.payload) });
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              await sendGroupSignal({
                callId: call.id,
                toUserId: signal.fromUserId,
                signalType: "answer",
                payload: sanitizeSdp(answer.sdp ?? "")
              });
              continue;
            }

            if (signal.type === "answer") {
              const pc = groupPcRef.current.get(signal.fromUserId);
              if (!pc) continue;
              if (!pc.currentRemoteDescription) {
                await pc.setRemoteDescription({ type: "answer", sdp: sanitizeSdp(signal.payload) });
              }
              continue;
            }

            if (signal.type === "candidate") {
              const pc = groupPcRef.current.get(signal.fromUserId) ?? await ensureGroupPc(signal.fromUserId);
              await pc.addIceCandidate(JSON.parse(signal.payload) as RTCIceCandidateInit);
              continue;
            }

            if (signal.type === "leave") {
              const pc = groupPcRef.current.get(signal.fromUserId);
              pc?.close();
              groupPcRef.current.delete(signal.fromUserId);
              removeRemotePeerStream(signal.fromUserId);
            }
          }
          return;
        }

        if (call.initiatorId !== me.id && call.status === "ringing" && !pcRef.current) {
          if(answeringCallRef.current)return;
          setIncomingCall(true);
          setCallPanelOpen(true);
        }

        const pc = pcRef.current;
        if (!pc) return;
        if(answeringCallRef.current)return;

        const signals = (call.signals ?? []) as StoredCallSignal[];
        for (const signal of signals) {
          if (signal.toUserId !== me.id) continue;
          if (signal.fromUserId === me.id) continue;
          if (processedDirectSignalIdsRef.current.has(signal.id)) continue;

          if (signal.type === "offer") {
            const normalizedOffer = sanitizeSdp(signal.payload);
            if (
              pc.currentLocalDescription?.type === "answer" &&
              pc.currentRemoteDescription?.type === "offer" &&
              sanitizeSdp(pc.currentRemoteDescription.sdp ?? "") === normalizedOffer
            ) {
              processedDirectSignalIdsRef.current.add(signal.id);
              continue;
            }
            if(pc.signalingState!=='stable'){
              // Resolve simultaneous camera/share offers deterministically.
              // The original receiver yields; the caller keeps its offer.
              if(call.initiatorId===me.id){processedDirectSignalIdsRef.current.add(signal.id);continue;}
              if(pc.signalingState!=='have-local-offer')continue;
            }
            handlingRemoteOfferRef.current=true;
            try {
            if(pc.signalingState==='have-local-offer')await pc.setLocalDescription({type:'rollback'});
            await pc.setRemoteDescription({ type: "offer", sdp: normalizedOffer });
            if(epoch!==callEpochRef.current||pcRef.current!==pc)return;
            localDescTypeRef.current = "answer";
            const answerState = pc.signalingState as RTCSignalingState;
            if (answerState !== "have-remote-offer" && answerState !== "have-local-pranswer") {
              continue;
            }
            const answer = await pc.createAnswer();
            if(epoch!==callEpochRef.current||pcRef.current!==pc)return;
            const postCreateAnswerState = pc.signalingState as RTCSignalingState;
            if (postCreateAnswerState !== "have-remote-offer" && postCreateAnswerState !== "have-local-pranswer") {
              continue;
            }
            await pc.setLocalDescription(answer);
            if(epoch!==callEpochRef.current||pcRef.current!==pc)return;
            const updated = await sendCallAction({
              action: "answer",
              offerSignalId:signal.id,
              callId: call.id,
              sdp: sanitizeSdp(answer.sdp ?? "")
            });
            if (updated) setCall(updated);
            processedDirectSignalIdsRef.current.add(signal.id);
            } finally {if(epoch===callEpochRef.current)handlingRemoteOfferRef.current=false;}
            continue;
          }

          if (signal.type === "answer") {
            if (pc.signalingState !== "have-local-offer" && pc.signalingState !== "have-remote-pranswer") {
              processedDirectSignalIdsRef.current.add(signal.id);continue;
            }
            await pc.setRemoteDescription({ type: "answer", sdp: sanitizeSdp(signal.payload) });
            if(epoch!==callEpochRef.current||pcRef.current!==pc)return;
            processedDirectSignalIdsRef.current.add(signal.id);
            continue;
          }
        }

        // Ordered signals are the source of truth. Replaying offerSdp or
        // answerSdp from a stale polling snapshot can reopen an old negotiation.
        if (!pc.remoteDescription) return;
        for (const c of call.iceCandidates) {
          if(epoch!==callEpochRef.current||pcRef.current!==pc)return;
          if (c.userId === me.id) continue;
          const key = `${c.userId}:${c.candidate}`;
          if (seenRemoteCandidates.current.has(key)) continue;
          const parsed = JSON.parse(c.candidate) as RTCIceCandidateInit;
          // Polling can contain candidates for both sides of an ICE restart.
          // Leave future-generation candidates pending until their offer arrives.
          if (!candidateMatchesDescription(parsed, pc.remoteDescription.sdp)) continue;
          try { await pc.addIceCandidate(parsed); }
          catch { continue; }
          if(epoch!==callEpochRef.current||pcRef.current!==pc)return;
          callLog('remote-candidate-added',{type:parsed.candidate?.match(/ typ (\w+)/)?.[1]??'unknown'});
          seenRemoteCandidates.current.add(key);
        }
      } catch (error) {
        if(epoch!==callEpochRef.current)return;
        callError('signal-sync-error',error);
        const message = error instanceof Error ? error.message : "Unable to sync call.";
        if (message.includes("Failed to parse SessionDescription")) {
          cleanupCall();
          setCall(null);
          setIncomingCall(false);
          setCallPanelOpen(false);
          setCallErr("Call SDP was invalid and was reset. Please call again.");
          return;
        }
        setCallErr(message);
      }
    };
    if(call.status==='ended'){void run();return;}
    signalSyncRef.current=signalSyncRef.current.then(run,run);
  }, [call, chat, cleanupCall, ensureGroupPc, me, removeRemotePeerStream, sendCallAction, sendGroupSignal]);

  useEffect(() => {
    if (!call || !me || !chat) return;
    if (chat.kind !== "group") return;
    if (call.status === "ended") return;
    if (!callStreamRef.current) return;
    ensureGroupOutboundOffers().catch(() => undefined);
  }, [call, chat, ensureGroupOutboundOffers, me]);

  useEffect(()=>{
    const video=remoteVideoRef.current,frame=video?.parentElement,container=frame?.parentElement;
    if(!callPanelOpen||!remoteVideoOn||!video||!frame||!container)return;
    return fitCallVideo(video,frame,container);
  },[callPanelOpen,remoteVideoOn]);

  useEffect(()=>{if(!callPanelOpen)return;const track=screenStreamRef.current?.getVideoTracks()[0]??cameraTrackRef.current;syncPreview(track?.readyState==='live'?track:null);},[callPanelOpen,callCamOff,callSharing,syncPreview]);

  useEffect(() => {
    const videoStream = remoteVideoStreamRef.current;
    if (!videoStream || !remoteVideoIntentRef.current) return;
    if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== videoStream) {
      remoteVideoRef.current.srcObject = videoStream;
      remoteVideoRef.current.play().catch(() => undefined);
    }
    if (remoteVideoBackdropRef.current && remoteVideoBackdropRef.current.srcObject !== videoStream) {
      remoteVideoBackdropRef.current.srcObject = videoStream;
      remoteVideoBackdropRef.current.play().catch(() => undefined);
    }
  }, [call, callPanelOpen, incomingCall, remoteVideoOn]);

  useEffect(() => {
    if (!call || call.status === "ended") return;
    const streamRef = remoteVideoStreamRef.current;
    if (!streamRef || !remoteVideoIntentRef.current) return;
    let canceled = false;
    const keepPlaying = (attempt = 0) => {
      if (canceled) return;
      if (remoteVideoRef.current && remoteVideoRef.current.srcObject !== streamRef) {
        remoteVideoRef.current.srcObject = streamRef;
      }
      if (remoteVideoBackdropRef.current && remoteVideoBackdropRef.current.srcObject !== streamRef) {
        remoteVideoBackdropRef.current.srcObject = streamRef;
      }
      const p1 = remoteVideoRef.current?.play() ?? Promise.resolve();
      const p2 = remoteVideoBackdropRef.current?.play() ?? Promise.resolve();
      Promise.allSettled([p1, p2]).finally(() => {
        if (attempt < 8) {
          setTimeout(() => keepPlaying(attempt + 1), 220);
        }
      });
    };
    keepPlaying();
    return () => {
      canceled = true;
    };
  }, [call, remoteVideoOn, callPanelOpen, incomingCall]);

  useEffect(() => {
    if (!call || call.status === "ended") return;
    let misses = 0;
    const i = setInterval(() => {
      const streamRef = remoteVideoStreamRef.current;
      const tracks = streamRef?.getVideoTracks() ?? [];
      const hasLiveFrames = remoteVideoIntentRef.current && tracks.some((t) => t.readyState === "live" && !t.muted && t.enabled);
      if (hasLiveFrames) {
        misses = 0;
        if (remoteVideoRef.current && streamRef && remoteVideoRef.current.srcObject !== streamRef) {
          remoteVideoRef.current.srcObject = streamRef;
        }
        if (remoteVideoBackdropRef.current && streamRef && remoteVideoBackdropRef.current.srcObject !== streamRef) {
          remoteVideoBackdropRef.current.srcObject = streamRef;
        }
        setRemoteVideoOn(true);
        return;
      }
      misses += 1;
      if (misses >= 2) {
        if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
        if (remoteVideoBackdropRef.current) remoteVideoBackdropRef.current.srcObject = null;
        setRemoteVideoOn(false);
      }
    }, 500);
    return () => clearInterval(i);
  }, [call]);

  useEffect(() => {
    if (call || callSetupRef.current) return;
    if (!pcRef.current && !callStreamRef.current) return;
    cleanupCall();
    setIncomingCall(false);
    setCallPanelOpen(false);
  }, [call, cleanupCall]);

  useEffect(() => {
    const s = q.trim();
    if (!me || !isUserDiscoveryQuery(s) || s.length < 2) {
      setUsers([]);
      setChannelResults([]);
      return;
    }
    const tmr = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/users/search?q=${encodeURIComponent(s)}`, { credentials: "include", cache: "no-store" });
        const data = await parseJson<{ users: PublicUser[]; channels?: PublicChannel[] }>(res);
        setUsers(data.users);
        setChannelResults(data.channels ?? []);
      } catch {
        setUsers([]);
        setChannelResults([]);
      } finally {
        setSearching(false);
      }
    }, 220);
    return () => clearTimeout(tmr);
  }, [q, me]);

  useEffect(() => {
    const s = groupSearch.trim();
    if (!groupModalOpen || !me) {
      setGroupResults([]);
      setGroupSearching(false);
      return;
    }
    const tmr = setTimeout(async () => {
      setGroupSearching(true);
      try {
        const params = new URLSearchParams();
        params.set("q", s);
        params.set("groupInvite", "1");
        if (groupModalMode === "add" && groupTargetChatId) {
          params.set("chatId", groupTargetChatId);
        }
        const res = await fetch(`/api/users/search?${params.toString()}`, {
          credentials: "include",
          cache: "no-store"
        });
        const data = await parseJson<{ users: PublicUser[] }>(res);
        setGroupResults(data.users.filter(canInviteCandidateToGroup));
      } catch {
        setGroupResults([]);
      } finally {
        setGroupSearching(false);
      }
    }, 180);
    return () => clearTimeout(tmr);
  }, [groupSearch, groupModalOpen, groupModalMode, groupTargetChatId, me, canInviteCandidateToGroup]);

  useEffect(() => {
    const wrap = mref.current;
    if (!wrap) return;
    if (selectedMessageIdsRef.current.length||selectionMouseStartRef.current) return;
    if ((chatScroll.pending.current && !chatScroll.pending.current.bottom) || !shouldStickToBottomRef.current) return;
    wrap.scrollTo({ top: wrap.scrollHeight, behavior: "auto" });
    newMessagesBelowCountRef.current = 0;
    setNewMessagesBelowCount(0);
    setShowScrollBottomButton(false);
    markCurrentChatSeen().catch(() => undefined);
  }, [msgs, pendingUploadsForCurrentChat.length, markCurrentChatSeen,callHistory]);

  useEffect(() => {
    newMessagesBelowCountRef.current = 0;
    setNewMessagesBelowCount(0);
    setShowScrollBottomButton(false);
    shouldStickToBottomRef.current = !readChatScroll(me?.id||"",cid) || Boolean(readChatScroll(me?.id||"",cid)?.bottom);
  }, [cid]);

  useEffect(() => () => {
    if (pendingUploadPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingUploadPreviewUrlRef.current);
      pendingUploadPreviewUrlRef.current = null;
    }
    if (dragUploadWarningTimerRef.current) {
      clearTimeout(dragUploadWarningTimerRef.current);
      dragUploadWarningTimerRef.current = null;
    }
    clearPendingInlineUploads(true);
    cleanupCall();
  }, [cleanupCall]);

  useEffect(() => {
    const previous=callRef.current;
    if(previous&&previous.chatId!==cid&&previous.status!=='ended'&&(pcRef.current||groupPcRef.current.size))void fetch(`/api/chats/${previous.chatId}/call`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'end',callId:previous.id}),keepalive:true}).catch(()=>{});
    setIncomingCall(false);
    setCallPanelOpen(false);
    setCallErr("");
    cleanupCall();
  }, [cid, cleanupCall]);

  useEffect(() => {
    const prepare=(event:Event)=>{
      const request=(event as CustomEvent<AccountPreparation>).detail;
      if(!request)return;
      if(!request.userId && !me){request.resolve();return;}
      if(request.userId!==me?.id){request.reject(new Error("Account changed. Please sign in again."));return;}
      request.progress?.(.12);
      closeFloating();setWorkspacePage("chats");setMobileSide(window.innerWidth<=920);
      void (async()=>{
        try {
          const user=await loadMe();
          if(!user||user.id!==request.userId)throw new Error("Please sign in again.");
          request.progress?.(.42);
          await loadChats();
          request.progress?.(.74);
          if(cid)await loadMsgs("latest");
          request.progress?.(1);
          request.resolve();
        }catch(error){request.reject(error instanceof Error?error:new Error("Unable to prepare account."));}
      })();
    };
    const finishIntro=()=>{if(me){closeFloating();setWorkspacePage("chats");setMobileSide(window.innerWidth<=920);}};
    window.addEventListener("chatbox:account-prepare",prepare);
    window.addEventListener("chatbox:intro-finished",finishIntro);
    return()=>{window.removeEventListener("chatbox:account-prepare",prepare);window.removeEventListener("chatbox:intro-finished",finishIntro);};
  },[me,closeFloating,loadMe,loadChats,loadMsgs,cid]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("chatbox:account-ready", { detail: { userId: me?.id ?? null } }));
  }, [me?.id]);

  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(`chatbox:login-notices:${me?.id ?? ""}`) || "[]");
      setSeenInformationAlerts(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : []);
    } catch { setSeenInformationAlerts([]); }
  }, [me?.id]);

  useEffect(() => {
    if (!me || workspacePage !== "privacy" || privacySection !== "alerts") return;
    const fresh = loginAlerts.filter(alert => alert.informationOnly && !seenInformationAlerts.includes(alert.id)).map(alert => alert.id);
    if (!fresh.length) return;
    const next = [...seenInformationAlerts, ...fresh].slice(-30);
    setSeenInformationAlerts(next);
    try { sessionStorage.setItem(`chatbox:login-notices:${me.id}`, JSON.stringify(next)); } catch { /* Optional read marker. */ }
  }, [me?.id, workspacePage, privacySection, loginAlerts, seenInformationAlerts]);


  useEffect(() => {
    const language = (event: Event) => {
      const value = (event as CustomEvent).detail?.language;
      if (value === "fa" || value === "en") setSiteLanguage(value);
    };
    window.addEventListener("chatbox:onboarding-language", language);
    return () => window.removeEventListener("chatbox:onboarding-language", language);
  }, []);

  async function auth(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setAerr("");
    setSupportAvailable(false);
    setAuthNotice("");
    try {
      if(!await ensureTerms())return;
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      let previousInitialTheme="";
      try{previousInitialTheme=localStorage.getItem(LAST_SIGNUP_THEME_KEY)||"";}catch{}
      const deviceSignals=collectDeviceSignals();
      const body = mode === "login" ? { username: u, password: p,deviceSignals } : { username: u, email:registrationEmail,password: p, displayName: n, previousInitialTheme,deviceSignals };
      const res = await fetch(endpoint, { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if(res.status===403){const failure=await res.clone().json().catch(()=>({}));if(failure.supportAvailable){setSupportAvailable(true);throw Error(failure.error==='Your account is suspended. You can contact support to appeal.'&&siteLanguage==='fa'?'حساب شما مسدود شده است. برای درخواست بررسی می‌توانی با پشتیبانی گفت‌وگو کنی.':failure.error||'Account suspended.');}}
      const data = await parseJson<AuthResponse>(res);
      if('emailChallenge' in data){window.dispatchEvent(new CustomEvent('chatbox:email-challenge',{detail:data}));setP('');return;}
      if ("verificationRequired" in data) {
        setLoginChallenge({
          challengeToken: data.challengeToken,
          expiresAt: data.expiresAt,
          resendAvailableAt: data.resendAvailableAt,
          username: u
        });
        setLoginChallengeNow(Date.now());
        setLoginCode("");
        setP("");
        setAuthNotice("Approval code sent to your trusted CupTalk session.");
        return;
      }
      if (mode === "register" && "user" in data) {
        // Block the real workspace before any authenticated state or fetch can render it.
        document.documentElement.dataset.chatboxWelcomePending=data.user.id;
        try {
          localStorage.setItem(onboardingProgressKey(data.user.id),JSON.stringify({phase:"intro",step:0,fa:siteLanguage==="fa",practice:false}));
          if(data.user.initialTheme){
            localStorage.setItem(accountThemeKey(data.user.id),data.user.initialTheme);
            localStorage.setItem(COLOR_THEME_STORAGE_KEY,data.user.initialTheme);
            localStorage.setItem(THEME_OWNER_KEY,data.user.id);
            localStorage.setItem(LAST_SIGNUP_THEME_KEY,data.user.initialTheme);
          }
        }catch{}
        window.dispatchEvent(new CustomEvent("chatbox:registration-complete",{detail:{userId:data.user.id,quality:renderQuality}}));
      }
      if (typeof window !== "undefined" && (window.location.pathname === "/login" || window.location.pathname === "/register")) {
        window.history.replaceState(null, "", "/");
      }
      setLoginChallenge(null);
      setLoginCode("");
      setP("");
      setN("");
      setQ("");
      closeFloating();
      if('user' in data)setMe(data.user as SelfUser);
      setAerr('');
      void loadMe().catch(()=>setCerr(siteLanguage==='fa'?'اطلاعات حساب تازه نشد؛ دوباره تلاش کنید.':'Could not refresh account details. Please retry.'));
      void loadChats().catch(()=>setCerr(siteLanguage==='fa'?'گفت‌وگوها دریافت نشدند؛ دوباره تلاش کنید.':'Could not refresh chats. Please retry.'));

    } catch (err) {
      const message=err instanceof Error?err.message:"Authentication failed";
      setAerr(message==="Access from this device is blocked. Contact support."&&siteLanguage==="fa"?"دسترسی این دستگاه مسدود شده است. برای بررسی با پشتیبانی تماس بگیر.":message);
    } finally {
      setBusy(false);
    }
  }

  function switchAuthMode(next: AuthMode) {
    setMode(next);
    setLoginChallenge(null);
    setLoginCode("");
    setAerr("");
    setAuthNotice("");
    if (typeof window === "undefined") return;
    const path = next === "register" ? "/register" : "/login";
    window.history.replaceState(null, "", path);
  }

  async function verifyLoginCode(e: FormEvent) {
    e.preventDefault();
    if (!loginChallenge) return;
    setBusy(true);
    setAerr("");
    setAuthNotice("");
    try {
      const res = await fetch("/api/auth/verify-login-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken: loginChallenge.challengeToken, code: loginCode })
      });
      await parseJson<{ ok: true }>(res);
      if (typeof window !== "undefined" && (window.location.pathname === "/login" || window.location.pathname === "/register")) {
        window.history.replaceState(null, "", "/");
      }
      setLoginChallenge(null);
      setLoginCode("");
      setP("");
      setN("");
      setQ("");
      closeFloating();
      await loadMe();
      await loadChats();
    } catch (err) {
      setAerr(err instanceof Error ? err.message : "Unable to verify this login.");
    } finally {
      setBusy(false);
    }
  }

  async function resendLoginCode() {
    if (!loginChallenge) return;
    setBusy(true);
    setAerr("");
    setAuthNotice("");
    try {
      const res = await fetch("/api/auth/resend-login-code", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken: loginChallenge.challengeToken })
      });
      const data = await parseJson<{ expiresAt: string; resendAvailableAt: string }>(res);
      setLoginChallenge((prev) => prev ? {
        ...prev,
        expiresAt: data.expiresAt,
        resendAvailableAt: data.resendAvailableAt
      } : prev);
      setLoginChallengeNow(Date.now());
      setLoginCode("");
      setAuthNotice("A fresh approval code is now available on your trusted session.");
    } catch (err) {
      setAerr(err instanceof Error ? err.message : "Unable to resend the approval code.");
    } finally {
      setBusy(false);
    }
  }

  async function saveProfileSettings() {
    setSavingProfile(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: profileDisplayName,
          username: profileUsername,
          bio: profileBio,
          ...(canManageSecurity?{discoverableByLinkOnly:profileLinkOnly}:{})
        })
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setCerr("");
      return true;
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot update profile");
      return false;
    } finally {
      setSavingProfile(false);
    }
  }

  async function changeProfileLink() {
    setChangingProfileLink(true);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateProfileLink: true })
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setCerr("");
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot change profile link");
    } finally {
      setChangingProfileLink(false);
    }
  }

  async function saveMyAccountProfile() {
    if (!me || !hasMyAccountChanges) return;
    const optimisticUser: PublicUser = {
      ...me,
      displayName: myAccountDisplayName,
      username: `@${myAccountUsername.replace(/^@+/, "")}`,
      bio: myAccountBio
    };
    setSavingMyAccount(true);
    setMe(optimisticUser);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: myAccountDisplayName,
          username: myAccountUsername,
          bio: myAccountBio
        })
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setCerr("");
      return true;
    } catch (err) {
      setMe(me);
      setCerr(err instanceof Error ? err.message : "Cannot update profile");
      return false;
    } finally {
      setSavingMyAccount(false);
    }
  }

  const trustedSelectedUserIds = useMemo(
    () => Array.from(new Set([
      ...(privacyDraft.onlineStatusSelectedUserIds ?? []),
      ...(privacyDraft.profileVisibilitySelectedUserIds ?? [])
    ])),
    [privacyDraft.onlineStatusSelectedUserIds, privacyDraft.profileVisibilitySelectedUserIds]
  );

  const setTrustedSelectedUserIds = useCallback((nextIds: string[]) => {
    const uniqueIds = Array.from(new Set(nextIds.filter(Boolean)));
    setPrivacyDraft((prev) => ({
      ...prev,
      onlineStatusSelectedUserIds: uniqueIds,
      profileVisibilitySelectedUserIds: uniqueIds
    }));
  }, []);

  const resetPrivacyPromptState = useCallback((nextDraft?: PrivacySettings) => {
    setPrivacyDraft(nextDraft ?? privacySavedSnapshot);
    setPrivacySection("main");
    setPrivacyDropdownOpen(null);
    setTrustedUsersInput("");
    setTrustedUsersError("");
  }, [privacySavedSnapshot]);

  const closePrivacyPrompt = useCallback(() => {
    setPrivacyOpen(false);
  }, [setPrivacyOpen]);

  async function savePrivacySettings() {
    if (!me) return;
    setSavingPrivacy(true);
    try {
      const payload: PrivacySettings = {
        ...privacyDraft,
        onlineStatusSelectedUserIds: trustedSelectedUserIds,
        profileVisibilitySelectedUserIds: trustedSelectedUserIds
      };
      const res = await fetch("/api/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ privacySettings: payload, newLoginVerificationMode: payload.newLoginVerificationMode })
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      const nextSaved: PrivacySettings = {
        groupInvites: data.user.privacySettings?.groupInvites ?? DEFAULT_PRIVACY_SETTINGS.groupInvites,
        messageForwarding: data.user.privacySettings?.messageForwarding ?? DEFAULT_PRIVACY_SETTINGS.messageForwarding,
        onlineStatusVisibility: data.user.privacySettings?.onlineStatusVisibility ?? DEFAULT_PRIVACY_SETTINGS.onlineStatusVisibility,
        profileVisibility: data.user.privacySettings?.profileVisibility ?? DEFAULT_PRIVACY_SETTINGS.profileVisibility,
        onlineStatusSelectedUserIds: data.user.privacySettings?.onlineStatusSelectedUserIds ?? [],
        profileVisibilitySelectedUserIds: data.user.privacySettings?.profileVisibilitySelectedUserIds ?? [],
        newLoginVerificationMode: data.user.privacySettings?.newLoginVerificationMode ?? DEFAULT_PRIVACY_SETTINGS.newLoginVerificationMode,
        screenProtectionEnabled: data.user.privacySettings?.screenProtectionEnabled ?? DEFAULT_PRIVACY_SETTINGS.screenProtectionEnabled
      };
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setPrivacyDraft(nextSaved);
      setPrivacySavedSnapshot(nextSaved);
      setTrustedUsersError("");
      setCerr("");
      setPrivacySavedFlash(true);
      window.setTimeout(() => setPrivacySavedFlash(false), 900);
      return true;
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to update privacy settings.");
      return false;
    } finally {
      setSavingPrivacy(false);
    }
  }

  async function scheduleDeleteAccount() {
    if (!me || deleteAccountBusy) return;
    if (deleteAccountConfirm?.step === 1) {
      setDeleteAccountConfirm({ step: 2 });
      return;
    }
    setDeleteAccountBusy(true);
    try {
      const res = await fetch("/api/account/deletion", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "DELETE" })
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setDeleteAccountNow(Date.now());
      setDeleteAccountConfirm(null);
      setPrivacyOpen(false);
      setCerr("Account deletion scheduled. Chats are locked until you cancel it.");
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to schedule account deletion.");
    } finally {
      setDeleteAccountBusy(false);
    }
  }

  async function cancelDeleteAccount() {
    if (!me || deleteAccountBusy) return;
    setDeleteAccountBusy(true);
    try {
      const res = await fetch("/api/account/deletion", {
        method: "DELETE",
        credentials: "include",
        cache: "no-store"
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setDeleteAccountNow(Date.now());
      setCerr("Account deletion canceled. Chats are available again.");
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to cancel account deletion.");
    } finally {
      setDeleteAccountBusy(false);
    }
  }

  const loadSecuritySessions = useCallback(async () => {
    if (!me) return;
    setSecurityBusy(true);
    try {
      const res = await fetch("/api/security/sessions", { credentials: "include", cache: "no-store" });
      const data=await parseJson<{sessions:SecuritySessionRow[]}>(res);
      setSecuritySessions(data.sessions ?? []);
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to load active sessions.");
    } finally {
      setSecurityBusy(false);
    }
  }, [me]);

  useEffect(()=>{
    if(!privacyOpen||privacySection!=='sessions')return;
    const timer=setInterval(()=>{if(!document.hidden)void loadSecuritySessions();},15000);
    return()=>clearInterval(timer);
  },[privacyOpen,privacySection,loadSecuritySessions]);

  async function revokeSession(sessionId: string, reportDevice=false) {
    setCerr("");setSecurityBusy(true);
    try {
      const res = await fetch(`/api/security/sessions/${encodeURIComponent(sessionId)}/revoke`, {
        method: "POST",
        headers: reportDevice?{"Content-Type":"application/json"}:undefined,
        body: reportDevice?JSON.stringify({reportDevice:true}):undefined,
        credentials: "include"
      });
      const result=await parseJson<{ ok: true; reported?:boolean }>(res);
      if(reportDevice&&result.reported===false)setCerr(siteLanguage==='fa'?'نشست بسته شد، اما شناسهٔ دستگاه برای گزارش در دسترس نبود.':'The session was signed out, but its device could not be identified for a report.');
      if(rememberSessionReportChoice&&sessionReportPrompt){try{localStorage.setItem(`chatbox:session-report-choice:${me?.id}`,reportDevice?'report':'signout');}catch{}}
      closeSessionReportPrompt();
      await loadSecuritySessions();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to sign out this session.");
    } finally {
      setSecurityBusy(false);
    }
  }

  function reportLockReason(row:SecuritySessionRow|undefined){
    const reason=row?.reportBlockedReason;
    return reason==='same_device'?(siteLanguage==='fa'?'این دستگاه با دستگاه فعلی تو یکیه یا خیلی شبیهشه؛ برای جلوگیری از مسدود شدن خودت نمی‌تونی گزارشش کنی.':'This device matches your current device. You cannot report your own device.'):reason==='trusted'?(siteLanguage==='fa'?'نشست اصلی و نشست‌های مورداعتماد قابل گزارش نیستن.':'Primary and trusted sessions cannot be reported.'):reason==='unknown_device'?(siteLanguage==='fa'?'این دستگاه هنوز شناسایی نشده؛ فعلاً می‌تونی فقط نشست رو خارج کنی.':'The device has not been identified. You can still sign out the session.'):(siteLanguage==='fa'?'گزارش دستگاه فقط از نشست اصلی یا مورداعتماد ممکنه.':'Only a primary or trusted session can report another device.');
  }
  async function decideSession(row:SecuritySessionRow,action:'approve'|'deny'){setSecurityBusy(true);setCerr('');try{const res=await fetch(`/api/security/sessions/${encodeURIComponent(row.id)}/decision`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action})});const data=await parseJson<{error?:string}>(res);if(!res.ok)throw Error(data.error||'Unable to handle sign-in.');await Promise.all([loadSecuritySessions(),loadLoginAlerts()]);}catch(e){setCerr(e instanceof Error?e.message:'Unable to handle sign-in.');}finally{setSecurityBusy(false);}}
  async function changeSessionTrust(row:SecuritySessionRow){if(!row.canTrust){setCerr(siteLanguage==='fa'?'فقط نشست اصلی می‌تونه به نشست تأییدشده اعتماد بده یا اعتمادش رو برداره.':'Only the primary session can change trust for an approved session.');return;}setCerr('');setSecurityBusy(true);try{const r=await fetch(`/api/security/sessions/${encodeURIComponent(row.id)}/trust`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({trusted:!row.trusted})});await parseJson(r);await loadSecuritySessions();}catch(e){setCerr(e instanceof Error?e.message:'Unable to change trust.');}finally{setSecurityBusy(false);}}
  const closeSessionReportPrompt=useCallback(()=>setSessionReportPrompt(null),[]);

  function requestRevokeSession(sessionId: string, mode: "signout" | "report" = "signout") {
    const row=securitySessions.find(s=>s.id===sessionId);
    if(mode==='report'&&!row?.canReport){setCerr(reportLockReason(row));return;}
    if(mode==='signout'&&!row?.canSignOut){setCerr(row?.isPrimary?(siteLanguage==='fa'?'نشست اصلی فقط توسط ادمین خارج می‌شه.':'Only an administrator can revoke the primary session.'):sessionLockMessage);return;}
    if(mode==='signout'&&row?.reportBlockedReason==='same_device'){void revokeSession(sessionId);return;}
    const forcePrompt = mode === "report";
    if (forcePrompt) {
      setSessionReportError("");
      setRememberSessionReportChoice(false);
      setSessionReportMode("report");
      setSessionReportPrompt(sessionId);
      return;
    }
    let choice = "";
    try {
      choice = localStorage.getItem(`chatbox:session-report-choice:${me?.id}`) || "";
      if (!choice && localStorage.getItem(`chatbox:skip-session-report-prompt:${me?.id}`) === "1") choice = "signout";
    } catch { /* storage can be disabled */ }
    if (choice === "signout") { void revokeSession(sessionId); return; }
    const target = securitySessions.find(session => session.id === sessionId);
    if (choice === "report") {
      if (!target?.canReport) {
        setCerr(reportLockReason(target));
        setSessionReportMode("signout");
        setRememberSessionReportChoice(false);
        setSessionReportPrompt(sessionId);
        return;
      }
      void revokeSession(sessionId, true);
      return;
    }
    setSessionReportError("");
    setRememberSessionReportChoice(false);
    setSessionReportMode("signout");
    setSessionReportPrompt(sessionId);
  }

  function chooseSessionReportAction(choice: "signout" | "report") {
    const id = sessionReportPrompt;
    if (!id) return;
    const target = securitySessions.find(session => session.id === id);
    if (choice === "report" && !target?.canReport) {
      setCerr(reportLockReason(target));
      closeSessionReportPrompt();
      return;
    }
    void revokeSession(id, choice === "report");
  }

  async function revokeOtherSessions() {
    setSecurityBusy(true);
    try {
      const res = await fetch("/api/security/sessions/revoke-others", {
        method: "POST",
        credentials: "include"
      });
      await parseJson<{ ok: true }>(res);
      await loadSecuritySessions();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to sign out other sessions.");
    } finally {
      setSecurityBusy(false);
    }
  }

  async function submitChangePassword() {
    setPasswordBusy(true);
    try {
      const res = await fetch("/api/security/change-password", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(passwordForm)
      });
      const data = await parseJson<{ message?: string }>(res);
      setCerr(siteLanguage === "fa" ? "رمز عبورت عوض شد." : data.message ?? "Your password has been updated successfully.");
      setPasswordForm({ currentPassword: "", newPassword: "", confirmNewPassword: "" });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to change password.";
      setCerr(siteLanguage === "fa" ? ({
        "Current password is incorrect.": "رمز عبور فعلی درست نیست.",
        "New password and confirmation do not match.": "رمز جدید و تکرارش یکی نیستن.",
        "Password must be at least 6 characters.": "رمز جدید باید حداقل ۶ کاراکتر داشته باشه.",
        "Current session was not found.": "دوباره وارد حسابت شو و امتحان کن.",
        "Verify this session before changing your password.": "اول ورود این دستگاه رو تأیید کن، بعد رمزت رو عوض کن.",
        "Your password changed. Enter your current password and try again.": "رمزت تغییر کرده. رمز فعلی رو وارد کن و دوباره امتحان کن.",
        "Unable to change password.": "رمز عوض نشد. دوباره تلاش کن."
      }[message] ?? message) : message);
    } finally {
      setPasswordBusy(false);
    }
  }

  const loadLoginAlerts = useCallback(async (silent = false) => {
    const generation=++syncGenerationRef.current.alerts,userId=signedInUserRef.current;
    if (!silent) setLoginAlertBusy(true);
    try {
      const res = await fetch("/api/security/login-alerts", { credentials: "include", cache: "no-store" });
      const data = await parseJson<{ alerts: LoginAlertView[] }>(res);
      if(generation===syncGenerationRef.current.alerts&&userId===signedInUserRef.current)setLoginAlerts(data.alerts ?? []);
    } catch (err) {
      if (!silent) {
        setCerr(err instanceof Error ? err.message : "Unable to load security alerts.");
      }
    } finally {
      if (!silent) setLoginAlertBusy(false);
    }
  }, []);
  liveActionsRef.current={messages:loadMsgs,refresh:async()=>{
    if(liveRefreshBusyRef.current){liveRefreshPendingRef.current=true;return;}
    liveRefreshBusyRef.current=true;
    try{do{liveRefreshPendingRef.current=false;await Promise.allSettled([loadMe(),loadChats(),loadFriendRequests(),loadFriends(),loadBlockedUsers(),loadLoginAlerts(true),loadPresence(),loadMsgs("sync")]);}while(liveRefreshPendingRef.current);}finally{liveRefreshBusyRef.current=false;}
  }};
  useEffect(()=>{
    if(!me?.id||typeof EventSource==='undefined')return;
    let source: EventSource|null=null;
    let lastSignal=Date.now();
    const sync=()=>{void liveActionsRef.current.refresh();window.dispatchEvent(new Event('chatbox:notifications-refresh'));};
    const signal=()=>{lastSignal=Date.now();};
    function connect() {
      source?.close();
      source=new EventSource(`/api/sync${cid?`?chatId=${encodeURIComponent(cid)}`:''}`);
      signal();
      source.addEventListener('heartbeat',signal);
      source.addEventListener('open',()=>{signal();if(!document.hidden)sync();});
      source.addEventListener('sync',()=>{signal();sync();});
      source.addEventListener('expired',()=>{source?.close();sync();});
    }
    const wake=()=>{if(!document.hidden&&navigator.onLine){connect();sync();}};
    const offline=()=>{source?.close();setOnlineUserIds([]);};
    const watch=window.setInterval(()=>{
      if(!document.hidden&&navigator.onLine&&Date.now()-lastSignal>27000){
        setOnlineUserIds([]);
        wake();
      }
    },5000);
    connect();
    window.addEventListener('online',wake);
    window.addEventListener('offline',offline);
    window.addEventListener('pageshow',wake);
    document.addEventListener('visibilitychange',wake);
    return()=>{
      source?.close();clearInterval(watch);
      window.removeEventListener('online',wake);window.removeEventListener('offline',offline);
      window.removeEventListener('pageshow',wake);document.removeEventListener('visibilitychange',wake);
    };
  },[me?.id,cid]);
  useEffect(()=>{const refresh=()=>void loadLoginAlerts(true);window.addEventListener('chatbox:notifications-refresh',refresh);return()=>window.removeEventListener('chatbox:notifications-refresh',refresh);},[loadLoginAlerts]);

  async function respondLoginAlert(alertId: string, action: "approve" | "deny") {
    setLoginAlertBusy(true);
    try {
      const res = await fetch(`/api/security/login-alerts/${encodeURIComponent(alertId)}/respond`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action })
      });
      const data = await parseJson<{ message?: string }>(res);
      setCerr(data.message ?? "");
      await loadLoginAlerts();
      await loadSecuritySessions();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to process this security alert.");
    } finally {
      setLoginAlertBusy(false);
    }
  }

  const renderPrivacySelect = useCallback((
    key: string,
    label: string,
    value: string,
    options: Array<{ value: string; label: string }>,
    onChange: (next: string) => void
  ) => (
    <label data-privacy-field={key} className="settingsMeta settingsInput privacySelectField">
      <div><small><IconLabel icon="shield">{label}</IconLabel></small>
      <SiteSelect value={value} disabled={!canManageSecurity||key==='profileVisibility'&&me?.profileLocked||key==='newLoginVerificationMode'&&me?.identity?.nationalMode} onChange={event=>onChange(event.target.value)}>
        {options.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}
      </SiteSelect></div>
    </label>
  ), [canManageSecurity,me?.profileLocked,me?.identity?.nationalMode]);

  function selectedPrivacyUserLabel(userId: string) {
    const user = knownUsersById.get(userId);
    if (!user) {
      return {
        displayName: `@${userId.slice(0, 8)}`,
        username: "Unknown username"
      };
    }
    return {
      displayName: user.displayName || user.username || "Unknown user",
      username: user.username || `id:${user.id.slice(0, 8)}`
    };
  }

  async function resolveExactUserByUsername(inputValue: string): Promise<PublicUser> {
    const raw = inputValue.trim();
    const normalized = normalizeUsernameHandle(raw);
    const profileLinkMatch = raw.match(/(?:^|\/u\/|chatbox:\/\/user\/)(cbx_[a-z0-9]+)/i);
    const profileLinkToken = profileLinkMatch?.[1]?.toLowerCase() ?? "";
    const looksLikeUsername = raw.startsWith("@") || /^[a-zA-Z0-9_]{2,32}$/.test(raw.replace(/^@+/, ""));
    if (!profileLinkToken && !looksLikeUsername) {
      throw new Error("Enter an exact @username or a profile link.");
    }
    const query = profileLinkToken ? raw : `@${normalized}`;
    const res = await fetch(`/api/users/search?q=${encodeURIComponent(query)}`, {
      credentials: "include",
      cache: "no-store"
    });
    const data = await parseJson<{ users: PublicUser[] }>(res);
    const results = data.users ?? [];
    const exactUsernameMatch = results.find((user) => normalizeUsernameHandle(user.username) === normalized);
    const resolved = exactUsernameMatch ?? (results.length === 1 ? results[0] : null);
    if (!resolved) {
      throw new Error("User not found.");
    }
    if (resolved.id === me?.id) {
      throw new Error("You cannot add yourself.");
    }
    return resolved;
  }

  async function addTrustedUser() {
    try {
      const user = await resolveExactUserByUsername(trustedUsersInput);
      if (trustedSelectedUserIds.includes(user.id)) {
        throw new Error("This user is already in your trusted users list.");
      }
      setTrustedUsersById((prev) => ({ ...prev, [user.id]: user }));
      setTrustedSelectedUserIds([...trustedSelectedUserIds, user.id]);
      setTrustedUsersInput("");
      setTrustedUsersError("");
    } catch (err) {
      setTrustedUsersError(err instanceof Error ? err.message : "Unable to add this user.");
    }
  }

  function removeTrustedUser(userId: string) {
    setTrustedSelectedUserIds(trustedSelectedUserIds.filter((id) => id !== userId));
    setTrustedUsersError("");
  }

  async function savePresenceMode(nextMode: PresenceMode) {
    if (!me) return;
    const prevMode = normalizePresenceMode(me.presenceMode);
    const prevManualOfflineAt = manualOfflineAtByUserIdRef.current[me.id];
    const nowIso = new Date().toISOString();
    if (prevMode === nextMode) {
      setMyAccountStatusMenuOpen(false);
      return;
    }
    setPresenceModes((prev) => ({ ...prev, [me.id]: nextMode }));
    setManualOfflineAtByUserId((prev) => {
      if (nextMode === "offline") return { ...prev, [me.id]: nowIso };
      const copy = { ...prev };
      delete copy[me.id];
      return copy;
    });
    setMe((prev) => prev ? { ...prev, presenceMode: nextMode, manualOfflineAt: nextMode === "offline" ? nowIso : undefined } : prev);
    setMyAccountStatusMenuOpen(false);
    try {
      const res = await fetch("/api/me", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ presenceMode: nextMode })
      });
      const data = await parseJson<{ user: PublicUser }>(res);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setCerr("");
      setPresenceModes((prev) => ({ ...prev, [data.user.id]: normalizePresenceMode(data.user.presenceMode) }));
      setManualOfflineAtByUserId((prev) => {
        const copy = { ...prev };
        if (data.user.manualOfflineAt) copy[data.user.id] = data.user.manualOfflineAt;
        else delete copy[data.user.id];
        return copy;
      });
    } catch (err) {
      setMe((prev) => prev ? { ...prev, presenceMode: prevMode, manualOfflineAt: prevManualOfflineAt } : prev);
      setPresenceModes((prev) => ({ ...prev, [me.id]: prevMode }));
      setManualOfflineAtByUserId((prev) => {
        const copy = { ...prev };
        if (prevManualOfflineAt) copy[me.id] = prevManualOfflineAt;
        else delete copy[me.id];
        return copy;
      });
      setCerr(err instanceof Error ? err.message : "Cannot change presence mode");
      throw err;
    }
  }

  async function saveAvatarCropAndUpload() {
    if (!avatarCropState) return;
    const image = avatarCropImageRef.current;
    const frame = avatarCropFrameRef.current;
    if (!image || !frame || !avatarCropImageMeta) {
      setCerr("Cannot crop this image. Please try another one.");
      return;
    }
    const frameSize = frame.clientWidth;
    if (frameSize <= 0) {
      setCerr("Cannot crop this image. Please try again.");
      return;
    }

    setAvatarCropSaving(true);
    try {
      const zoom = avatarCropZoomRef.current;
      const pan = avatarCropPanRef.current;
      const baseW = avatarCropBaseSize.width;
      const baseH = avatarCropBaseSize.height;
      if (baseW <= 0 || baseH <= 0) {
        throw new Error("Invalid crop dimensions.");
      }

      const scaledW = baseW * zoom;
      const scaledH = baseH * zoom;
      const left = ((frameSize - scaledW) / 2) + pan.x;
      const top = ((frameSize - scaledH) / 2) + pan.y;
      const sourceScaleX = avatarCropImageMeta.width / scaledW;
      const sourceScaleY = avatarCropImageMeta.height / scaledH;
      const sourceSide = frameSize * sourceScaleX;
      const sourceX = -left * sourceScaleX;
      const sourceY = -top * sourceScaleY;
      const maxSourceX = Math.max(0, avatarCropImageMeta.width - sourceSide);
      const maxSourceY = Math.max(0, avatarCropImageMeta.height - sourceSide);
      const clampedSourceX = Math.max(0, Math.min(maxSourceX, sourceX));
      const clampedSourceY = Math.max(0, Math.min(maxSourceY, sourceY));

      const outputSize = 512;
      const canvas = document.createElement("canvas");
      canvas.width = outputSize;
      canvas.height = outputSize;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Cannot prepare cropped image.");
      }
      ctx.clearRect(0, 0, outputSize, outputSize);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(image, clampedSourceX, clampedSourceY, sourceSide, sourceSide, 0, 0, outputSize, outputSize);

      const requestedMime = avatarCropState.mimeType.toLowerCase();
      const mimeType = requestedMime === "image/png" || requestedMime === "image/webp"
        ? requestedMime
        : "image/jpeg";
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((next) => {
          if (!next) {
            reject(new Error("Cannot create cropped image."));
            return;
          }
          resolve(next);
        }, mimeType, 0.95);
      });
      const fallbackExt = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
      const baseName = avatarCropState.fileName.replace(/\.[^.]+$/, "") || "avatar";
      const croppedFile = new File([blob], `${baseName}-avatar.${fallbackExt}`, { type: mimeType });
      setAvatarDraft({ kind: "file", file: croppedFile });
      closeAvatarCrop();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot crop avatar");
    } finally {
      setAvatarCropSaving(false);
    }
  }

  function openAvatarEditor() {
    setAvatarDraft(null);
    setAvatarEditorError("");
    setMyAccountAvatarPromptOpen(true);
  }

  async function saveAvatarDraft() {
    if (!avatarDraft || avatarBusy) return;
    setAvatarBusy(true);
    setAvatarEditorError("");
    try {
      let response: Response;
      if (avatarDraft.kind === "file") {
        const form = new FormData(); form.set("avatar", avatarDraft.file);
        response = await fetch("/api/me", { method: "POST", credentials: "include", body: form });
      } else if (avatarDraft.kind === "remove") {
        response = await fetch("/api/me", { method: "DELETE", credentials: "include" });
      } else {
        response = await fetch("/api/me", { method: "PATCH", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ themeAvatar: avatarDraft.id }) });
      }
      const data = await parseJson<{ user: PublicUser }>(response);
      setMe(prev=>({...data.user,chatModeration:data.user.chatModeration??prev?.chatModeration,sessionCapabilities:data.user.sessionCapabilities??prev?.sessionCapabilities}));
      setAvatarDraft(null);
      setMyAccountAvatarPromptOpen(false);
      await Promise.allSettled([loadMe(), loadChats()]);
    } catch (error) {
      setAvatarEditorError(error instanceof Error ? error.message : "Cannot save avatar");
    } finally { setAvatarBusy(false); }
  }

  const [logoutConfirm,setLogoutConfirm]=useState(false);
  const nativeBackAt=useRef(0);
  useEffect(()=>window.chatboxNative?.onEvent(event=>{if(event.type!=='native-back')return;
    if(document.querySelector('.termsBackdrop,.identityBackdrop')){document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));return;}
    if(logoutConfirm){setLogoutConfirm(false);return;}if(imageViewer){setImageViewer(null);return;}if(peerProfileOpen){setPeerProfileOpen(false);return;}if(emojiOpen){setEmojiOpen(false);return;}if(selectedMessageIdsRef.current.length){cancelMessageSelection();return;}
    if(workspacePage==='privacy'&&privacySection!=='main'){setPrivacySection('main');return;}
    if(workspacePage!=='chats'){
      const target=['appearance','privacy','application','help','editProfile','profile'].includes(workspacePage)?'settings':'chats';
      setWorkspacePage(target);
      if(target==='chats'){setMobileSide(true);void loadChats().catch(()=>{});}
      return;
    }
    if(me&&cid&&!mobileSide&&innerWidth<=920){setMobileSide(true);return;}
    const now=Date.now();if(now-nativeBackAt.current<2000){nativeBackAt.current=0;void window.chatboxNative?.request('exitApp');}else{nativeBackAt.current=now;setCerr(siteLanguage==='fa'?'برای خروج دوباره دکمهٔ بازگشت را بزنید.':'Press Back again to exit.');}
  }),[me?.id,cid,mobileSide,workspacePage,privacySection,imageViewer,peerProfileOpen,emojiOpen,siteLanguage,logoutConfirm]);
  const requestLogout=()=>setLogoutConfirm(true);
  async function logout() {
    setLogoutConfirm(false);
    if(me?.id)void clearPhotoCache(me.id).catch(()=>{});
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    cleanupCall();
    setCall(null);
    setCallPanelOpen(false);
    setIncomingCall(false);
    try{localStorage.removeItem(COLOR_THEME_STORAGE_KEY);localStorage.removeItem(THEME_OWNER_KEY);}catch{}
    setAppearanceReady(false);
    delete document.documentElement.dataset.chatboxWelcomePending;
    setMe(null);
    setWorkspacePage("chats");
    setChats([]);
    setTransientChats({});
    setMsgs([]);
    setCid("");
    setQ("");
    setUsers([]);
    setFriendRequests([]);
    setSentFriendRequests([]);
    setFriends([]);
    setFriendsOpen(false);
    setFriendRequestsOpen(false);
    setFriendRequestBusyId("");
    setRemoveFriendModal(null);
    setRemoveFriendSending(false);
    setOnlineUserIds([]);
    setLastSeenByUserId({});
    for (const value of Object.values(inlineMediaDownloadsRef.current)) {
      if (value.objectUrl) {
        URL.revokeObjectURL(value.objectUrl);
      }
    }
    if (pendingUploadPreviewUrlRef.current) {
      URL.revokeObjectURL(pendingUploadPreviewUrlRef.current);
      pendingUploadPreviewUrlRef.current = null;
    }
    if (dragUploadWarningTimerRef.current) {
      clearTimeout(dragUploadWarningTimerRef.current);
      dragUploadWarningTimerRef.current = null;
    }
    chatsEtagRef.current = "";
    messagesEtagByQueryRef.current = {};
    messagePageInfoByChatRef.current = {};
    messagesCacheByChatRef.current = {};
    callHistoryByChatRef.current={};
    discardedEmptyChatIdsRef.current.clear();
    inlineMediaDownloadsRef.current = {};
    loadingOlderMessagesRef.current = false;
    dragUploadDepthRef.current = 0;
    clearPendingInlineUploads(true);
    setInlineMediaDownloads({});
    setLoadingOlderMessages(false);
    setDragUploadOverlayOpen(false);
    setDragUploadWarning("");
    setDragUploadWarningPulse(false);
    setPendingUploadCompose(null);
    closeFloating();
    setSettingsOpen(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(INLINE_MEDIA_READY_STORAGE_KEY);
      window.sessionStorage.removeItem(CHATS_CACHE_STORAGE_KEY);
      window.sessionStorage.removeItem(MESSAGES_CACHE_STORAGE_KEY);
      window.history.replaceState(null, "", "/login");
    }
  }

  async function openUser(username: string, userHint?: PublicUser) {
    if(me&&(userHint?.id===me.id||normalizeUsernameHandle(username)===normalizeUsernameHandle(me.username)||username===profileShareLink||username===me.profileLinkToken||username.endsWith('/u/'+me.profileLinkToken))){setQ('');setUsers([]);navigateWorkspace('editProfile');return;}
    try {
      const res = await fetch("/api/chats/direct", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username }) });
      const data = await parseJson<{ chatId: string; chat?: ChatListItem }>(res);
      const previousChatId = activeChatIdRef.current;
      if (previousChatId && previousChatId !== data.chatId) {
        discardEmptyDirectChat(previousChatId);
      }
      discardedEmptyChatIdsRef.current.delete(data.chatId);
      const normalizedUsername = normalizeUsernameHandle(username);
      const knownUser = userHint
        ?? users.find((user) => normalizeUsernameHandle(user.username) === normalizedUsername)
        ?? friendsRef.current.find((user) => normalizeUsernameHandle(user.username) === normalizedUsername)
        ?? null;
      const peerUsername = knownUser?.username || (/^https?:/i.test(username) ? "" : normalizedUsername ? `@${normalizedUsername}` : username);
      setTransientChats((prev) => ({
        ...prev,
        [data.chatId]: data.chat ?? {
          id: data.chatId,
          kind: "direct",
          title: knownUser?.displayName?.trim() || peerUsername || "Direct chat",
          avatarUrl: knownUser?.avatarUrl,
          memberCount: 2,
          unreadCount: 0,
          peerUsername,
          peerUserId: knownUser?.id,
          hasMessages: false,
          lastMessagePreview: "No messages yet",
          lastMessageAt: new Date().toISOString()
        }
      }));
      setWorkspacePage("chats");
      setMobileSide(false);
      setCid(data.chatId);
      setQ("");
      setUsers([]);
      setMobileSide(false);
      
      setQuickOpen(false);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot open chat");
    }
  }

  function openRemoveChatModal(chatId: string,action?:"leave"|"delete") {
    const target = chats.find((x) => x.id === chatId);
    if (!target) return;
    setRemoveChatModal({chatId,title:target.title,action,peerLabel:target.kind==="direct"&&target.memberCount===2?target.title:undefined});
    setChatCtxMenu(null);
    setRemoveForEveryone(false);
    setRemoveChatSending(false);
    setChatCtxMenu(null);
  }

  async function removeChat(chatId: string) {
    setRemoveChatSending(true);
    try {
      const res = await fetch(`/api/chats/${chatId}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteForEveryone: Boolean(removeChatModal?.action==="delete" || (removeChatModal?.peerLabel && removeForEveryone)) })
      });
      await parseJson<{ ok: true }>(res);
      if (cid === chatId) {
        const fallback = chats.find((x) => x.id !== chatId)?.id ?? "";
        setCid(fallback);
        setMsgs([]);
      }
      setRemoveChatModal(null);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot remove chat");
    } finally {
      setRemoveChatSending(false);
    }
  }

  function openForwardModal(messageId: string) {
    setForwardTargetMessageIds([messageId]);
    setForwardSelectedChatIds([]);
    setForwardModalOpen(true);
    setMessageMenu(null);
  }

  function toggleForwardChatId(chatId: string) {
    setForwardSelectedChatIds((prev) =>
      prev.includes(chatId) ? prev.filter((item) => item !== chatId) : [...prev, chatId]
    );
  }

  async function submitForwardModal(adminConfirmed=false) {
    if (!cid || forwardTargetMessageIds.length === 0) return;
    if (forwardSelectedChatIds.length === 0) {
      setCerr("Select at least one destination.");
      return;
    }
    if(!adminConfirmed&&forwardSelectedChatIds.some(id=>chats.find(c=>c.id===id)?.isAdminSupport)){setAdminForwardConfirm(true);return;}
    setAdminForwardConfirm(false);
    setForwardSending(true);
    try {
      for (const targetChatId of forwardSelectedChatIds) {
        const albumCopies=new Map<string,string>();
        for(const id of forwardTargetMessageIds){const m=msgs.find(m=>m.id===id);if(m?.albumId&&forwardTargetMessageIds.filter(id=>msgs.find(x=>x.id===id)?.albumId===m.albumId).length>1)albumCopies.set(m.albumId,albumCopies.get(m.albumId)||crypto.randomUUID());}
        for (const targetMessageId of forwardTargetMessageIds) {
          const fwRes = await fetch(`/api/chats/${cid}/messages/${targetMessageId}`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ targetChatId,adminSupportConfirmed:adminConfirmed,forwardAlbumId:albumCopies.get(msgs.find(m=>m.id===targetMessageId)?.albumId||'') })
          });
          await parseJson<{ message: MessageView }>(fwRes);
        }
      }
      setForwardModalOpen(false);
      setForwardTargetMessageIds([]);
      setForwardSelectedChatIds([]);
      setSelectedMessageIdsStable([]);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot forward message");
    } finally {
      setForwardSending(false);
    }
  }

  function canDeleteMessageForEveryone(msg: MessageView) {
 return !isSavedMessagesChat && Boolean(msg.isMine || me?.chatModeration ||
 (chat?.kind==='group' && groupInfo?.id===cid && groupInfo.ownerId===me?.id) || (chat?.kind==='channel' && chat.canDeleteChannelMessages));
 }

  function openDeleteModal(messageId: string) {
    const msg = msgs.find((m) => m.id === messageId);
    if (!msg) return;
    const canDeleteForEveryone = canDeleteMessageForEveryone(msg);
    const peerLabel = chat?.kind === "direct" ? (chat.title || "other user") : "everyone";
    setDeleteModal({ messageId, canDeleteForEveryone, peerLabel });
    setDeleteForEveryoneChecked(false);
    setDeleteSending(false);
    setMessageMenu(null);
  }

  async function submitDeleteModal() {
    if (!cid || !deleteModal) return;
    setDeleteSending(true);
    try {
      const res = await fetch(`/api/chats/${cid}/messages/${deleteModal.messageId}`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteForEveryone: deleteModal.canDeleteForEveryone && deleteForEveryoneChecked })
      });
      await parseJson<{ ok: true }>(res);
      if (editingMessageId === deleteModal.messageId) {
        setEditingMessageId(null);
        composerDraft.restore();
      }
      if (replyTo?.id === deleteModal.messageId) {
        setReplyTo(null);
      }
      setMsgs((prev) => prev.filter((m) => m.id !== deleteModal.messageId));
      setDeleteModal(null);
      await loadMsgs("after");
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot delete message");
    } finally {
      setDeleteSending(false);
    }
  }

  function findReplyTargetMessage(input: ReplyTarget) {
    if(input.messageId)return msgs.find(m=>m.id===input.messageId)??null;
    const preview = normalizeReplyComparable(input.preview.replace(/^Album: /,''));
    const author = normalizeReplyComparable(input.author);
    const sourceIndex = input.fromMessageId ? msgs.findIndex((m) => m.id === input.fromMessageId) : -1;
    const searchable = sourceIndex > 0 ? msgs.slice(0, sourceIndex) : msgs;
    const candidates = searchable.filter((m) => {
      const senderName = normalizeReplyComparable(m.senderDisplayName);
      const senderUser = normalizeReplyComparable(m.senderUsername.replace(/^@+/, ""));
      return senderName === author || senderUser === author;
    });
    const pool = candidates.length ? candidates : searchable;
    return [...pool].reverse().find((m) => {
      const source = normalizeReplyComparable(m.text ?? m.fileName ?? m.kind);
      return preview ? source.includes(preview) : false;
    }) ?? null;
  }

  function jumpToReplyTarget(input: ReplyTarget) {
    if(input.messageId&&!messageNodeRefs.current[input.messageId]){openNotificationMessage(cid,input.messageId);return;}
    const match = findReplyTargetMessage(input);
    if (!match) {
      setCerr("Replied message not found.");
      return;
    }
    const node = messageNodeRefs.current[match.id];
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "center" });
    setReplyJumpMessageId(match.id);
    if (replyJumpTimerRef.current) {
      clearTimeout(replyJumpTimerRef.current);
    }
    replyJumpTimerRef.current = setTimeout(() => {
      setReplyJumpMessageId((prev) => (prev === match.id ? null : prev));
      replyJumpTimerRef.current = null;
    }, 1800);
  }

  function openDiscoveredChannel(channel: PublicChannel) {
    if (channel.isMember) { switchChatWithAnim(channel.id); return; }
    setChannelPreview(channel); setChannelPreviewToken(""); setChannelPreviewOpen(true);
  }

  function openUserProfilePreview(user: PublicUser) {
    if(user.id===me?.id){setPeerProfileOpen(false);navigateWorkspace('editProfile');return;}
    if (peerProfileCloseTimerRef.current) {
      clearTimeout(peerProfileCloseTimerRef.current);
      peerProfileCloseTimerRef.current = null;
    }
    setPeerProfile(user);
    setPeerProfileClosing(false);
    setPeerProfileOpen(true);
  }

  async function openMessageReference(messageId:string, reference:import('@/lib/types').MessageReference) {
    try {
      const response=await fetch(`/api/contacts?userId=${encodeURIComponent(reference.userId)}&messageId=${encodeURIComponent(messageId)}`);
      const data=await response.json();if(!response.ok)throw new Error(data.error);
      if(reference.kind==='contact') {
        const added=await fetch('/api/contacts',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({userId:reference.userId})});
        const result=await added.json();if(!added.ok)throw new Error(result.error);
      }
      openUserProfilePreview(data.user);
    } catch(error) {setCerr(error instanceof Error?error.message:'Unable to open profile.');}
  }

  function openNotificationMessage(chatId:string,messageId:string) {
    if(!messageId){notificationTargetRef.current=null;setWorkspacePage('chats');switchChatWithAnim(chatId);void loadChats();return;}
    notificationTargetRef.current={chatId,messageId};
    switchChatWithAnim(chatId);
    if(chatId===cid)void loadMsgs('latest').catch(error=>setCerr(error instanceof Error?error.message:'Unable to open message.'));
    let attempts=0;
    const find=()=>{const node=messageNodeRefs.current[messageId];if(node){node.scrollIntoView({behavior:'smooth',block:'center'});setReplyJumpMessageId(messageId);window.setTimeout(()=>setReplyJumpMessageId(null),1800);}else if(++attempts<25)window.setTimeout(find,200);};
    window.setTimeout(find,200);
  }

  async function muteChat(minutes:number|null) {
    if(!chatCtxMenu)return;
    try{const response=await fetch(`/api/chats/${encodeURIComponent(chatCtxMenu.chatId)}/mute`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({minutes})});const data=await parseJson<{mutedUntil:string|null}>(response);setChats(old=>old.map(c=>c.id===chatCtxMenu.chatId?{...c,mutedUntil:data.mutedUntil}:c));setChatCtxMenu(null);window.dispatchEvent(new Event('chatbox:notifications-refresh'));}
    catch(e){setCerr(e instanceof Error?e.message:'Unable to mute chat.');}
  }

  async function sendFriendRequestToChatPeer(chatId: string) {
    const target = chats.find((x) => x.id === chatId);
    const username = target?.peerUsername;
    if (!username) {
      setCerr("Friend request is only available for direct chats.");
      return;
    }
    await sendFriendRequestByUsernameDirect(username);
  }

  async function sendFriendRequestByUsernameDirect(username: string) {
    const res = await fetch("/api/friends/requests", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username.replace(/^@+/, "") })
    });
    await parseJson<{ ok: true }>(res);
    setCerr("Friend request sent.");
    await loadFriendRequests();
  }

  async function respondFriendRequest(requestId: string, action: "accept" | "deny" | "ignore") {
    setFriendRequestBusyId(requestId);
    try {
      const res = await fetch("/api/friends/requests", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, action })
      });
      await parseJson<{ ok: true }>(res);
      await loadFriendRequests();
      if (action === "accept") {
        await loadFriends();
        await loadChats();
        await loadPresence();
      }
      setCerr(action === "accept" ? "Friend request accepted." : action === "ignore" ? "Friend request ignored." : "Friend request denied.");
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to respond friend request.");
      await loadFriendRequests();
    } finally {
      setFriendRequestBusyId("");
    }
  }

  async function removeFriendFromChatPeer(chatId: string) {
    const target = chats.find((x) => x.id === chatId);
    const username = target?.peerUsername;
    if (!username) {
      setCerr("Remove friend is only available for direct chats.");
      return;
    }
    await removeFriendByUsernameDirect(username, target?.title);
  }

  async function removeFriendByUsernameDirect(username: string, displayName?: string) {
    const res = await fetch("/api/friends", {
      method: "DELETE",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: username.replace(/^@+/, "") })
    });
    await parseJson<{ ok: true }>(res);
    await loadFriends();
    await loadFriendRequests();
    await loadChats();
    await loadPresence();
    setCerr(`${displayName ?? username} removed from friends.`);
  }

  function openRemoveFriendModal(friend: PublicUser) {
    setRemoveFriendModal({
      username: friend.username,
      displayName: friend.displayName,
      avatarUrl: friend.avatarUrl
    });
    setRemoveFriendSending(false);
  }

  async function confirmRemoveFriend() {
    if (!removeFriendModal) return;
    setRemoveFriendSending(true);
    try {
      await removeFriendByUsernameDirect(removeFriendModal.username, removeFriendModal.displayName);
      setRemoveFriendModal(null);
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to remove friend.");
    } finally {
      setRemoveFriendSending(false);
    }
  }

  async function runFriendAction(username: string, action: FriendActionState | null, chatId?: string) {
    if (!action || action.disabled) return;
    if (action.kind === "send") {
      await sendFriendRequestByUsernameDirect(username);
      return;
    }
    if (action.kind === "accept") {
      await respondFriendRequest(action.requestId, "accept");
      return;
    }
    if (action.kind === "remove") {
      if (chatId) {
        await removeFriendFromChatPeer(chatId);
      } else {
        await removeFriendByUsernameDirect(username);
      }
    }
  }

  function getDirectBlockModeForChat(chatId: string): "blockedByMe" | "blockedMe" | null {
    const target = chatsRef.current.find((item) => item.id === chatId);
    if (!target || target.kind !== "direct" || target.memberCount <= 1) return null;
    if (target.blockedByMe) return "blockedByMe";
    if (target.blockedMe) return "blockedMe";
    return null;
  }

  function blockedSendMessage(mode: "blockedByMe" | "blockedMe") {
    return mode === "blockedByMe"
      ? (siteLanguage === "fa" ? "این کاربر رو مسدود کردی؛ برای فرستادن پیام اول رفع مسدودی کن." : "You blocked this user. Unblock them before sending a message.")
      : (siteLanguage === "fa" ? "این کاربر مسدودت کرده؛ نمی‌تونی در این گفت‌وگو پیام بفرستی." : "You have been blocked. Messaging is unavailable in this conversation.");
  }

  function openBlockConfirm() {
    if (!chatPeerUsername || !chat) return;
    setBlockSending(false);
    setBlockConfirm({
      username: chatPeerUsername,
      displayName: chat.title || chatPeerUsername,
      step: 1
    });
  }

  async function updateCurrentPeerBlock(action: "block" | "unblock", usernameOverride?: string): Promise<boolean> {
    const username = usernameOverride ?? chatPeerUsername;
    if (!username) return false;
    try {
      if (action === "unblock") {
        const res = await fetch("/api/users/block", {
          method: "DELETE",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username })
        });
        await parseJson<{ ok: true }>(res);
      } else {
        const res = await fetch("/api/users/block", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username })
        });
        await parseJson<{ user: PublicUser }>(res);
        if (call?.status && call.status !== "ended") {
          await endCurrentCall();
        }
      }
      await loadBlockedUsers();
      await loadChats();
      setCerr(siteLanguage === "fa" ? (action === "block" ? "کاربر مسدود شد؛ ارسال پیام متوقف شد." : "مسدودی برداشته شد؛ دوباره می‌تونی پیام بدی.") : (action === "block" ? "User blocked. Messaging is now paused." : "User unblocked. Messaging is available again."));
      return true;
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Unable to update the block list.");
      return false;
    }
  }

  function toggleBlockCurrentPeer() {
    if (!chatPeerUsername) return;
    if (isCurrentPeerBlocked) {
      updateCurrentPeerBlock("unblock").catch(() => undefined);
      return;
    }
    openBlockConfirm();
  }

  async function submitBlockConfirm() {
    if (!blockConfirm || blockSending) return;
    if (blockConfirm.step === 1) {
      setBlockConfirm((prev) => prev ? { ...prev, step: 2 } : prev);
      return;
    }
    setBlockSending(true);
    const updated = await updateCurrentPeerBlock("block", blockConfirm.username);
    if (updated) {
      setBlockConfirm(null);
    }
    setBlockSending(false);
  }

  function syncGroupChatInfo(next: GroupDetails) {
    setChats((prev) => prev.map((c) => {
      if (c.id !== next.id) return c;
      return {
        ...c,
        title: next.title,
        avatarUrl: next.avatarUrl || "",
        memberCount: next.members.length
      };
    }));
  }

  async function fetchGroupInfo(chatId: string) {
    const res = await fetch(`/api/chats/group/${chatId}`, { credentials: "include", cache: "no-store" });
    const data = await parseJson<{ group: GroupDetails }>(res);
    setGroupInfo(data.group);
    setGroupInfoTitle(data.group.title);
    syncGroupChatInfo(data.group);
    return data.group;
  }

  async function openGroupInfoModal() {
    if (!chat || chat.kind !== "group") return;
    setGroupCropFile(null);
    setEditingGroupTitle(false);
    setArmedGroupAction(null);
    setGroupInfoOpen(true);
    
    
    setGroupMemberActionState(null);
    setGroupInfoLoading(true);
    try {
      await fetchGroupInfo(chat.id);
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot open group info");
    } finally {
      setGroupInfoLoading(false);
    }
  }

  async function saveGroupInfoTitle() {
    if (!groupInfo) return;
    const title = groupInfoTitle.trim();
    if (!title) {
      setCerr("Group title is required.");
      return;
    }
    setGroupInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/group/${groupInfo.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title })
      });
      const data = await parseJson<{ group: GroupDetails }>(res);
      setGroupInfo(data.group);
      setGroupInfoTitle(data.group.title);
      setEditingGroupTitle(false);
      syncGroupChatInfo(data.group);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot update group");
    } finally {
      setGroupInfoSaving(false);
    }
  }

  async function uploadGroupAvatar(file: File) {
    if (!groupInfo) return;
    setGroupInfoAvatarBusy(true);
    try {
      const fd = new FormData();
      fd.set("avatar", file);
      const res = await fetch(`/api/chats/group/${groupInfo.id}`, {
        method: "PATCH",
        credentials: "include",
        body: fd
      });
      const data = await parseJson<{ group: GroupDetails }>(res);
      setGroupInfo(data.group);
      syncGroupChatInfo(data.group);
      setGroupCropFile(null);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot upload group avatar");
      throw err;
    } finally {
      setGroupInfoAvatarBusy(false);
    }
  }

  async function removeGroupAvatar() {
    if (!groupInfo) return;
    setGroupInfoAvatarBusy(true);
    try {
      const res = await fetch(`/api/chats/group/${groupInfo.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ removeAvatar: true })
      });
      const data = await parseJson<{ group: GroupDetails }>(res);
      setGroupInfo(data.group);
      syncGroupChatInfo(data.group);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot remove group avatar");
    } finally {
      setGroupInfoAvatarBusy(false);
    }
  }

  async function removeGroupMemberById(userId: string) {
    if (!groupInfo) return;
    setGroupInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/group/${groupInfo.id}/members`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId })
      });
      const data = await parseJson<{ group: GroupDetails }>(res);
      setGroupInfo(data.group);
      syncGroupChatInfo(data.group);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot remove member");
    } finally {
      setGroupInfoSaving(false);
    }
  }

  async function banGroupMemberById(userId: string) {
    if (!groupInfo) return;
    setGroupInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/group/${groupInfo.id}/members`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ban", userId })
      });
      const data = await parseJson<{ group: GroupDetails }>(res);
      setGroupInfo(data.group);
      syncGroupChatInfo(data.group);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot ban member");
    } finally {
      setGroupInfoSaving(false);
    }
  }

  async function promoteGroupOwnerTo(userId: string) {
    if (!groupInfo) return;
    setGroupInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/group/${groupInfo.id}/members`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "promote-owner", userId })
      });
      const data = await parseJson<{ group: GroupDetails }>(res);
      setGroupInfo(data.group);
      syncGroupChatInfo(data.group);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot transfer ownership");
    } finally {
      setGroupInfoSaving(false);
    }
  }

  function openGroupMemberActionState(action: GroupMemberActionType, member: PublicUser) {
    setGroupMemberActionState({ action, member });
  }

  async function applyGroupMemberAction() {
    if (!groupMemberActionState) return;
    const { action, member } = groupMemberActionState;
    if (action === "promote-owner") {
      await promoteGroupOwnerTo(member.id);
    } else if (action === "ban") {
      await banGroupMemberById(member.id);
    } else {
      await removeGroupMemberById(member.id);
    }
    setGroupMemberActionState(null);
  }

  function openCreateGroupModal() {
    setNewGroupAvatar(null);
    setGroupCropFile(null);
    setGroupModalMode("create");
    setGroupTitleDraft("");
    setGroupTargetChatId("");
    setGroupSearch("");
    setGroupResults([]);
    setGroupSelectedMembers([]);
    setGroupModalOpen(true);
    setQuickOpen(false);
  }

  function openAddMembersModal() {
    if (!chat || chat.kind !== "group") return;
    setGroupModalMode("add");
    setGroupTitleDraft(chat.title);
    setGroupTargetChatId(chat.id);
    setGroupSearch("");
    setGroupResults([]);
    setGroupSelectedMembers([]);
    setGroupModalOpen(true);
  }

  function toggleGroupMember(user: PublicUser) {
    const key = user.username.toLowerCase();
    setGroupSelectedMembers((prev) => {
      if (prev.some((x) => x.username.toLowerCase() === key)) {
        return prev.filter((x) => x.username.toLowerCase() !== key);
      }
      return [...prev, user];
    });
  }

  async function submitGroupModal() {
    const members = groupSelectedMembers.map((m) => m.username);
    if (groupModalMode === "add" && members.length === 0) {
      setCerr("At least one member is required.");
      return;
    }
    setGroupSaving(true);
    try {
      if (groupModalMode === "create") {
        const title = groupTitleDraft.trim();
        if (!title) throw new Error("Group title is required.");
        const body = new FormData();
        body.set("title", title);
        body.set("members", JSON.stringify(members));
        if (newGroupAvatar) body.set("avatar", newGroupAvatar);
        const res = await fetch("/api/chats/group", {
          method: "POST",
          credentials: "include",
          body
        });
        const data = await parseJson<{ chatId: string; chat?: ChatListItem }>(res);
        setWorkspacePage("chats");
        setMobileSide(false);
        setCid(data.chatId);
      } else {
        const res = await fetch("/api/chats/group/members", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chatId: groupTargetChatId, members })
        });
        const result=await parseJson<{ ok: true; invited?:number }>(res);
        if(result.invited)setCerr(siteLanguage==='fa'?'دعوت فرستاده شد؛ بعد از پذیرش، به گروه اضافه می‌شن.':'Invitation sent. They will join after accepting.');
        if (groupInfoOpen && groupTargetChatId) {
          await fetchGroupInfo(groupTargetChatId);
        }
      }
      setGroupModalOpen(false);
      setGroupSelectedMembers([]);
      setGroupSearch("");
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot update group");
    } finally {
      setGroupSaving(false);
    }
  }

  function openCreateChannelModal() {
    setChannelCreateDraft({
      title: "",
      channelId: "",
      isPrivate: false,
      showAdminNames: true,
      allowMemberMessages: false,
      allowMemberReactions: true,
      allowMemberLinkCopy: true
    });
    setChannelCreateOpen(true);
    setQuickOpen(false);
  }

  async function submitChannelCreate() {
    const title = channelCreateDraft.title.trim();
    const channelId = channelCreateDraft.channelId.trim().replace(/^#+/, "");
    if (!title) {
      setCerr("Channel name is required.");
      return;
    }
    if (!channelId) {
      setCerr("Channel ID is required.");
      return;
    }
    setChannelSaving(true);
    try {
      const res = await fetch("/api/chats/channel", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...channelCreateDraft, title, channelId })
      });
      const data = await parseJson<{ chatId: string; chat?: ChatListItem }>(res);
      setWorkspacePage("chats");
      setMobileSide(false);
      setCid(data.chatId);
      setChannelCreateOpen(false);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot create channel");
    } finally {
      setChannelSaving(false);
    }
  }

  async function fetchChannelInfo(chatId: string) {
    const res = await fetch(`/api/chats/channel/${chatId}`, { credentials: "include", cache: "no-store" });
    const data = await parseJson<{ channel: PublicChannel }>(res);
    setChannelInfo(data.channel);
    setChannelInfoTab("overview");
    return data.channel;
  }

  async function openChannelInfoModal() {
    if (!chat || chat.kind !== "channel") return;
    setChannelPanelAction(null);setChannelPanelId(chat.id);
  }

  async function saveChannelInfo(next?: Partial<PublicChannel>) {
    if (!channelInfo) return;
    const payload = next ?? {
      title: channelInfo.title,
      channelId: channelInfo.channelId,
      isPrivate: channelInfo.isPrivate,
      showAdminNames: channelInfo.showAdminNames,
      allowMemberMessages: channelInfo.allowMemberMessages,
      allowMemberReactions: channelInfo.allowMemberReactions,
      allowMemberLinkCopy: channelInfo.allowMemberLinkCopy
    };
    setChannelInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelInfo(data.channel);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot update channel");
    } finally {
      setChannelInfoSaving(false);
    }
  }

  async function copyChannelLink(channel: PublicChannel | ChatListItem) {
    const raw = "channelLink" in channel ? channel.channelLink : "";
    if (!raw) {
      setCerr("Channel link is hidden by permissions.");
      return;
    }
    const link = typeof window === "undefined" ? raw : `${window.location.origin}${raw}`;
    await copyText(link);
  }

  async function regenerateChannelLinkForInfo() {
    if (!channelInfo) return;
    setChannelInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}/link`, {
        method: "POST",
        credentials: "include"
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelInfo(data.channel);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot change channel link");
    } finally {
      setChannelInfoSaving(false);
    }
  }

  async function joinChannelFromResult(channel: PublicChannel) {
    setChannelJoinBusy(true);
    try {
      const res = await fetch(`/api/chats/channel/${channel.id}/join`, { method: "POST", credentials: "include" });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelPreview(data.channel);
      setWorkspacePage("chats");
      setMobileSide(false);
      setCid(data.channel.id);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot join channel");
    } finally {
      setChannelJoinBusy(false);
    }
  }

  async function openChannelInvitePreview(token: string) {
    const clean = token.trim().toLowerCase();
    if (!clean) return;
    setChannelJoinBusy(true);
    try {
      const res = await fetch(`/api/channels/${encodeURIComponent(clean)}`, {
        credentials: "include",
        cache: "no-store"
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelPreviewToken(clean);
      setChannelPreview(data.channel);
      setChannelPreviewOpen(true);
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot open channel invite");
    } finally {
      setChannelJoinBusy(false);
    }
  }

  async function joinChannelFromPreview() {
    if (!channelPreview) return;
    const token = channelPreviewToken || (channelPreview.channelLink ?? "").split("/").pop() || "";
    setChannelJoinBusy(true);
    try {
      const res = await fetch(token ? `/api/channels/${encodeURIComponent(token)}` : `/api/chats/channel/${channelPreview.id}/join`, {
        method: "POST",
        credentials: "include"
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelPreview(data.channel);
      setChannelPreviewOpen(false);
      setWorkspacePage("chats");
      setMobileSide(false);
      setCid(data.channel.id);
      if (typeof window !== "undefined" && window.location.pathname.startsWith("/c/")) {
        window.history.replaceState(null, "", `/#${encodeURIComponent(data.channel.id)}`);
      }
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot join channel");
    } finally {
      setChannelJoinBusy(false);
    }
  }

  async function openChannelFromPreview() {
    if (!channelPreview?.id) return;
    setChannelPreviewOpen(false);
    setWorkspacePage("chats");
    setMobileSide(false);
    setCid(channelPreview.id);
    if (typeof window !== "undefined" && window.location.pathname.startsWith("/c/")) {
      window.history.replaceState(null, "", `/#${encodeURIComponent(channelPreview.id)}`);
    }
    await loadChats();
  }

  async function addChannelAdmin() {
    if (!channelInfo) return;
    setChannelInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}/admins`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: channelAdminUsername, permissions: channelAdminDraft })
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelInfo(data.channel);
      setChannelAdminUsername("");
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot add channel admin");
    } finally {
      setChannelInfoSaving(false);
    }
  }

  async function updateChannelAdminPermissions(userId: string, permissions: ChannelAdminPermissions) {
    if (!channelInfo) return;
    setChannelInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}/admins`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, permissions })
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelInfo(data.channel);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot update admin");
    } finally {
      setChannelInfoSaving(false);
    }
  }

  async function removeChannelAdminById(userId: string) {
    if (!channelInfo) return;
    setChannelInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}/admins`, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId })
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelInfo(data.channel);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot remove admin");
    } finally {
      setChannelInfoSaving(false);
    }
  }

  async function applyChannelMemberAction() {
    if (!channelInfo || !channelMemberActionState) return;
    const { action, member } = channelMemberActionState;
    setChannelInfoSaving(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}/members`, {
        method: action === "kick" ? "DELETE" : "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, userId: member.id })
      });
      const data = await parseJson<{ channel: PublicChannel }>(res);
      setChannelInfo(data.channel);
      setChannelMemberActionState(null);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot update channel member");
    } finally {
      setChannelInfoSaving(false);
    }
  }

  function openChannelInviteModal() {
    if (!channelInfo?.canInvite) return;
    setChannelInviteSelectedChatIds([]);
    setChannelInviteOpen(true);
  }

  function toggleChannelInviteTarget(chatId: string) {
    setChannelInviteSelectedChatIds((prev) =>
      prev.includes(chatId) ? prev.filter((id) => id !== chatId) : [...prev, chatId]
    );
  }

  async function sendChannelInvitesFromInfo() {
    if (!channelInfo) return;
    if (!channelInviteSelectedChatIds.length) {
      setCerr("Select at least one chat.");
      return;
    }
    setChannelInviteSending(true);
    try {
      const res = await fetch(`/api/chats/channel/${channelInfo.id}/invites`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetChatIds: channelInviteSelectedChatIds })
      });
      const data = await parseJson<{ sent: number; skipped: number }>(res);
      if (data.sent <= 0) {
        setCerr("No eligible invites were sent.");
        return;
      }
      setChannelInviteOpen(false);
      setChannelInviteSelectedChatIds([]);
      setCerr(data.skipped > 0 ? `Invites sent to ${data.sent} chats. ${data.skipped} skipped.` : `Invites sent to ${data.sent} chats.`);
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot send channel invites");
    } finally {
      setChannelInviteSending(false);
    }
  }

  async function setSenderVideoTrack(track: MediaStreamTrack | null) {
    const announce=()=>{localVideoIntentRef.current=Boolean(track&&track!==parkedVideoTrackRef.current);const channel=muteChannelRef.current;if(channel?.readyState==='open')channel.send(localVideoIntentRef.current?'video-on':'video-off');};
    if (chat?.kind === "group") {
      const peers = Array.from(groupPcRef.current.values());
      for (const pc of peers) {
        let sender = pc.getSenders().find((s) => s.track?.kind === "video") ?? null;
        if (!sender) {
          sender = pc.addTransceiver("video", { direction: "sendrecv" }).sender;
        }
        await sender.replaceTrack(track);announce();
      }
      return;
    }
    const pc = pcRef.current;
    if (!pc) throw new Error("Call is not ready.");
    // Direct-call video always flows through this single sender.
    // Future camera/share changes should keep using this path so renegotiation stays predictable.
    let sender = videoSenderRef.current ?? pc.getSenders().find((s) => s.track?.kind === "video") ?? null;
    if (!sender) {
      sender = pc.addTransceiver("video", { direction: "sendrecv" }).sender;
      videoSenderRef.current = sender;
    }
    if (!track) {
      const parked = ensureParkedVideoTrack();
      await sender.replaceTrack(parked ?? null);announce();
      return;
    }
    if (!sender.track) {
      await sender.replaceTrack(track);announce();
      videoSenderRef.current = sender;
      return;
    }
    await sender.replaceTrack(track);announce();
    videoSenderRef.current = sender;
  }

  async function enableCameraVideo(facing: "user" | "environment" = preferredFacingRef.current, switching = false, deviceId?:string) {
    let cam: MediaStream;
    try {
      cam = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? {deviceId:{exact:deviceId}} : { facingMode: switching ? { exact: facing } : { ideal: facing } }
      });
    } catch (error) {
      if(switching)throw error;
      try {
        cam = await navigator.mediaDevices.getUserMedia({ video: true });
      } catch (fallbackError) {
        throw new Error(describeMediaAccessError(fallbackError ?? error, "Unable to access camera."));
      }
    }
    const track = cam.getVideoTracks()[0];
    if (!track) throw new Error("Camera track not found.");
    stopCameraTrack();
    cameraTrackRef.current = track;
    const actual=track.getSettings().facingMode;
    const selected=actual==='user'||actual==='environment'?actual:facing;
    preferredFacingRef.current = selected;
    setCameraFacing(selected);
    await setSenderVideoTrack(track);
    syncPreview(track);
    setCallCamOff(false);
    void callDevices.refresh();
  }

  async function disableVideoTrack() {
    await setSenderVideoTrack(null);
    stopCameraTrack();
    syncPreview(null);
    setCameraFacing(preferredFacingRef.current);
    setCallCamOff(true);
  }

  function rotateCameraFacing() {
    const run = async () => {
      if (callCamOff || !pcRef.current) {
        setCallErr("Open camera first.");
        return;
      }
      if (callSharing) {
        setCallErr("Stop screen share first.");
        return;
      }
      const nextFacing = cameraFacing === "user" ? "environment" : "user";
      const currentId=cameraTrackRef.current?.getSettings().deviceId;
      const otherCameras=callDevices.cameras.filter(d=>d.deviceId&&d.deviceId!==currentId);
      const nextCamera=otherCameras.find(d=>(nextFacing==='environment'?/back|rear|environment/i:/front|user|face/i).test(d.label))??otherCameras[0];
      stopCameraTrack();
      try { await enableCameraVideo(nextFacing,true,nextCamera?.deviceId); }
      catch(error){await enableCameraVideo(cameraFacing).catch(()=>undefined);throw error;}
      await renegotiateDirectCall("video");
    };
    run().catch((error) => {
      setCallErr(describeMediaAccessError(error, "Unable to switch camera side."));
    });
  }

  function installScreenTrackEndHandler(track: MediaStreamTrack) {
    track.onended = () => {
      const rollback = async () => {
        try {
          stopScreenShare();
          if (cameraTrackRef.current) {
            await setSenderVideoTrack(cameraTrackRef.current);
            syncPreview(cameraTrackRef.current);
            setCallCamOff(false);
            await renegotiateDirectCall("video");
          } else {
            await disableVideoTrack();
            await renegotiateDirectCall("audio");
          }
        } catch {
          setCallErr("Unable to restore camera after screen share.");
        }
      };
      rollback().catch(() => undefined);
    };
  }

  async function startVoiceCall(mediaIntent: "audio" | "video" = "audio") {
    if (!CALL_FEATURE_ENABLED) return;
    if (!chat || !me || callConnecting) return;
    if (isSavedMessagesChat) {
      setCallErr("Voice/Video call is disabled in Saved Messages.");
      return;
    }
    if(chat.kind==='group'&&!chat.groupCallEnabled){setCerr(siteLanguage==='fa'?'برای تماس گروهی، سازنده یا مدیر گروه باید پرمیوم باشه.':'Group calls require a Premium group owner or manager.');return;}
    if(!me.premium||chat.kind==='direct'&&!chat.peerPremium){setCerr(siteLanguage==='fa'?'هر دو طرف باید پرمیوم باشند.':'Both participants must be Premium to call.');return;}
    if(me.premium){window.dispatchEvent(new Event('chatbox:call-gesture'));setLiveCallRequest({chatId:chat.id,nonce:Date.now(),intent:mediaIntent});return;}
    if(callRef.current&&callRef.current.status!=='ended'&&(pcRef.current||groupPcRef.current.size)){setCallPanelOpen(true);return;}
    cleanupCall();callRef.current=null;setCall(null);callSetupRef.current=true;setCallExpanded(false);
    connectedAt.current=0;setEndedCall(null);
    resetCallLog();callLog('role',{role:'caller'});
    setCallErr("");
    setIncomingCall(false);
    setCallPanelOpen(true);
    setCallConnecting(true);
    try {
      if (chat.kind === "group") {
        const local = await ensureGroupLocalMedia();
        local.getAudioTracks().forEach((t) => (t.enabled = !callMuted));
        const res = await fetch(`/api/chats/${chat.id}/call`, {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "group-start" })
        });
        const data = await parseJson<{ call: CallSessionView }>(res);
        setCall(data.call);
        setIncomingCall(false);
        await ensureGroupOutboundOffers(data.call);
        return;
      }
      const pc = await ensureCallPeer();
      let negotiatedIntent: "audio" | "video" = mediaIntent;
      if (mediaIntent === "video") {
        try {
          await enableCameraVideo();
        } catch (error) {
          negotiatedIntent = "audio";
          setCallErr(describeMediaAccessError(error, "Unable to access camera. Call continues as audio only."));
        }
      }
      localDescTypeRef.current = "offer";
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
      await pc.setLocalDescription(offer);
      const callData = await sendCallAction({
        action: "offer",
        sdp: sanitizeSdp(offer.sdp ?? ""),
        mediaIntent: negotiatedIntent
      });
      if (!callData) throw new Error("Cannot create call.");
      setCall(callData);
    } catch (error) {
      cleanupCall();
      setCallPanelOpen(true);
      callError('call-start-error',error);
      if(error instanceof Error&&error.message==='Call busy.'){
        setCallPanelOpen(false);setEndedCall({id:'busy:'+Date.now(),chatId:chat.id,name:chat.title,seconds:0,outcome:'busy'});
      }else setCallErr(describeMediaAccessError(error, "Unable to start call."));
    } finally {
      callSetupRef.current=false;
      
      setCallConnecting(false);
    }
  }

  async function startVideoCall() {
    if (!CALL_FEATURE_ENABLED) return;
    if (isSavedMessagesChat) {
      setCallErr("Voice/Video call is disabled in Saved Messages.");
      return;
    }
    await startVoiceCall("video");
  }

  async function acceptIncomingCall() {
    if (!CALL_FEATURE_ENABLED) return;
    if (!call || !me || answeringCall) return;
    answeringCallRef.current=true;
    resetCallLog();callLog('role',{role:'answerer'});
    setCallErr("");
    setCallPanelOpen(true);
    setIncomingCall(false);
    setCallConnecting(true);
    setAnsweringCall(true);
    try {
      if (chat?.kind === "group") {
        await ensureGroupLocalMedia();
        await ensureGroupOutboundOffers();
        return;
      }
      const response=await fetch(`/api/chats/${call.chatId}/call`,{cache:'no-store',credentials:'include',signal:AbortSignal.timeout(8000)});
      const {call:latest}=await parseJson<{call:CallSessionView|null}>(response);
      if(!latest||latest.id!==call.id||latest.status!=='ringing')throw Error('This call is no longer ringing.');
      if (!latest.offerSdp) throw new Error("Call offer is missing.");
      cleanupCall();callRef.current=latest;setCall(latest);setCallPanelOpen(true);setCallConnecting(true);
      const pc = await ensureCallPeer(true);
      localDescTypeRef.current = "answer";

      if (
        pc.currentLocalDescription?.type === "answer" &&
        pc.currentRemoteDescription?.type === "offer"
      ) {
        setCallConnecting(false);
        setAnsweringCall(false);
        return;
      }

      const normalizedOffer = sanitizeSdp(latest.offerSdp);
      if (
        pc.currentRemoteDescription?.type === "offer" &&
        sanitizeSdp(pc.currentRemoteDescription.sdp ?? "") === normalizedOffer
      ) {
        setCallConnecting(false);
        setAnsweringCall(false);
        return;
      }

      if (!pc.currentRemoteDescription && pc.signalingState === "stable") {
        await pc.setRemoteDescription({ type: "offer", sdp: normalizedOffer });
      }

      const video=pc.getTransceivers().find(t=>t.receiver.track.kind==='video');
      if(video){video.direction='sendrecv';videoSenderRef.current=video.sender;await video.sender.replaceTrack(ensureParkedVideoTrack());}
      if (call.mediaIntent === "video" && callCamOff && !callSharing) {
        try { await enableCameraVideo(); }
        catch (error) { setCallErr(describeMediaAccessError(error, "Camera access failed. Continuing as audio only.")); }
      }

      const acceptState = pc.signalingState as RTCSignalingState;
      if (acceptState !== "have-remote-offer" && acceptState !== "have-local-pranswer") {
        throw new Error(`Call state is ${acceptState}. Please try answering again.`);
      }

      const answer = await pc.createAnswer();
      const postAcceptAnswerState = pc.signalingState as RTCSignalingState;
      if (postAcceptAnswerState !== "have-remote-offer" && postAcceptAnswerState !== "have-local-pranswer") {
        setCallConnecting(false);
        setAnsweringCall(false);
        return;
      }
      await pc.setLocalDescription(answer);
      const callData = await sendCallAction({
        action: "answer",
        offerSignalId:[...(latest.signals??[])].reverse().find(s=>s.type==='offer'&&s.toUserId===me.id&&sanitizeSdp(s.payload)===normalizedOffer)?.id,
        callId: call.id,
        sdp: sanitizeSdp(answer.sdp ?? "")
      });
      if (!callData) throw new Error("Cannot answer call.");
      for(const signal of latest.signals??[])if(signal.type==='offer'&&sanitizeSdp(signal.payload)===normalizedOffer)processedDirectSignalIdsRef.current.add(signal.id);
      setCall(callData);
      setIncomingCall(false);
    } catch (error) {
      cleanupCall();
      setCallPanelOpen(true);
      callError('call-answer-error',error);
      setCallErr(describeMediaAccessError(error, "Unable to answer call."));
    } finally {
      answeringCallRef.current=false;
      setCallConnecting(false);
      setAnsweringCall(false);
    }
  }

  async function endCurrentCall(outcome?:'no-answer'|'connection-timeout') {
    if (!CALL_FEATURE_ENABLED) {
      cleanupCall();
      setCall(null);
      setIncomingCall(false);
      setCallPanelOpen(false);
      return;
    }
    let endConfirmed=false;
    try {
      if (call?.id && chat?.kind === "group" && me?.id) {
        for (const peerId of groupPcRef.current.keys()) {
          await sendGroupSignal({
            callId: call.id,
            toUserId: peerId,
            signalType: "leave",
            payload: "left"
          });
        }
      }
      if (call?.id) {
        await sendCallAction({ action: "end", callId: call.id });
        endConfirmed=true;
      }
    } catch (error) {
      callError('end-request-error',error);
    } finally {
      if(call?.id&&!endConfirmed){
        const callId=call.id,chatId=call.chatId;
        const retry=async(attempt:number)=>{try{const res=await fetch(`/api/chats/${chatId}/call`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'end',callId}),signal:AbortSignal.timeout(8000),keepalive:true});if(res.ok)return;}catch{}if(attempt<3)setTimeout(()=>void retry(attempt+1),1500);};void retry(1);
      }
      if(call?.id){endedShown.current=call.id;setEndedCall({id:call.id,chatId:cid,outcome,endPending:!endConfirmed,name:chat?.title||'',avatar:chat?.avatarUrl,seconds:connectedAt.current?Math.floor((Date.now()-connectedAt.current)/1000):0});}connectedAt.current=0;
      cleanupCall();
      setCall(null);
      setIncomingCall(false);
      setCallPanelOpen(false);
    }
  }

  useEffect(()=>{
    if(!callOutputMenu)return;
    const outside=(event:PointerEvent)=>{if(!(event.target as Element)?.closest('.callOutputControl'))setCallOutputMenu(false);};
    const escape=(event:KeyboardEvent)=>{if(event.key==='Escape')setCallOutputMenu(false);};
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape);
    return()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape);};
  },[callOutputMenu]);

  async function chooseCallOutput(id?:string){
    try{
      if(id===undefined){const media=navigator.mediaDevices as MediaDevices&{selectAudioOutput:()=>Promise<MediaDeviceInfo>};id=(await media.selectAudioOutput()).deviceId;await callDevices.refresh();}
      const audio=remoteAudioRef.current as (HTMLAudioElement&{setSinkId:(id:string)=>Promise<void>})|null;
      if(!audio?.setSinkId)throw Error(siteLanguage==='fa'?'این مرورگر تغییر خروجی صدا را پشتیبانی نمی‌کند.':'Audio output selection is not supported by this browser.');
      await audio.setSinkId(id);setCallOutputId(id);setCallOutputMenu(false);
    }catch(error){setCallErr(error instanceof Error?error.message:'Unable to select audio output.');}
  }

  function toggleCallMute() {
    const streamRef = callStreamRef.current;
    if (!streamRef) return;
    const next = !callMuted;
    streamRef.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCallMuted(next);
    const channel=muteChannelRef.current;if(channel?.readyState==='open')channel.send(next?'muted':'unmuted');
  }

  function toggleCallCameraVisual() {
    const run = async () => {
      try {
        if (!pcRef.current) {
          throw new Error("Start or answer call first.");
        }
        if (callSharing) {
          stopScreenShare();
        }
        if (callCamOff) {
          await enableCameraVideo();
          await renegotiateDirectCall("video");
        } else {
          await disableVideoTrack();
          await renegotiateDirectCall("audio");
        }
      } catch (error) {
        setCallErr(describeMediaAccessError(error, "Unable to switch camera."));
      }
    };
    run().catch(() => undefined);
  }

  function toggleCallShareVisual() {
    const run = async () => {
      try {
        if (!pcRef.current) {
          throw new Error("Start or answer call first.");
        }
        if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
          throw new Error("Screen sharing is unsupported in this browser.");
        }
        if (callSharing) {
          stopScreenShare();
          if (cameraTrackRef.current) {
            await setSenderVideoTrack(cameraTrackRef.current);
            syncPreview(cameraTrackRef.current);
            setCallCamOff(false);
            await renegotiateDirectCall("video");
          } else {
            await disableVideoTrack();
            await renegotiateDirectCall("audio");
          }
          return;
        }
        const ds = await navigator.mediaDevices.getDisplayMedia({video:true,audio:{echoCancellation:true,suppressLocalAudioPlayback:true},selfBrowserSurface:'exclude',systemAudio:'exclude',surfaceSwitching:'exclude'} as DisplayMediaStreamOptions);
        // Whole-system audio can contain the remote participant's playback.
        // Send tab audio only, with the calling tab excluded by the picker.
        if(ds.getVideoTracks()[0]?.getSettings().displaySurface!=='browser')ds.getAudioTracks().forEach(t=>{t.stop();ds.removeTrack(t);});
        const screenTrack = ds.getVideoTracks()[0];
        if (!screenTrack) throw new Error("No screen track found.");
        installScreenTrackEndHandler(screenTrack);
        screenStreamRef.current = ds;
        if(ds.getAudioTracks().length&&callStreamRef.current){
          const sender=pcRef.current?.getSenders().find(s=>s.track?.kind==='audio');
          if(sender){const mixed=await mixShareAudio(callStreamRef.current,ds);try{await sender.replaceTrack(mixed.track);shareAudioRef.current=mixed;}catch(error){await mixed.close();throw error;}}
        }
        await setSenderVideoTrack(screenTrack);
        syncPreview(screenTrack);
        setCallSharing(true);
        setCallCamOff(false);
        await renegotiateDirectCall("video");
      } catch (error) {
        callLog('screen-share-error',{peerAvailable:Boolean(pcRef.current),connection:pcRef.current?.connectionState});callError('screen-share-exception',error);
        if(screenStreamRef.current){stopScreenShare();await setSenderVideoTrack(cameraTrackRef.current??ensureParkedVideoTrack()).catch(()=>{});syncPreview(cameraTrackRef.current);setCallCamOff(!cameraTrackRef.current);}
        setCallErr(describeMediaAccessError(error, "Unable to share screen."));
      }
    };
    run().catch(() => undefined);
  }

  async function post(fd: FormData, chatIdOverride?: string, options: MessagePostOptions = {}) {
    const targetChatId = chatIdOverride || cid;
    if (!targetChatId) {
      throw new Error("No chat is available for sending.");
    }
    const foreground = !options.suppressGlobalTransferProgress;
    if (foreground && sending) throw new Error("Another message is still sending.");
    if (accountDeletionPending) {
      const message = "Your account is scheduled for deletion. Cancel deletion before sending messages.";
      setCerr(message);
      throw new Error(message);
    }
    const blockMode = getDirectBlockModeForChat(targetChatId);
    if (blockMode) {
      const message = blockedSendMessage(blockMode);
      setCerr(message);
      throw new Error(message);
    }
    const targetChat = chatsRef.current.find((item) => item.id === targetChatId);
    if (targetChat?.kind === "channel" && !targetChat.canPostToChannel) {
      const message = "You cannot chat in this channel.";
      setCerr(message);
      throw new Error(message);
    }
    const fileInput = fd.get("file");
    const uploadFile = fileInput instanceof File ? fileInput : null;
    const hasFileUpload = Boolean(uploadFile || fd.get("preparedMediaToken"));
    const showGlobalTransferProgress = hasFileUpload && !options.suppressGlobalTransferProgress;
    if (foreground) setSending(true);
    if (showGlobalTransferProgress) {
      const name = uploadFile?.name?.trim() || "file";
      setTransferProgressKind("upload");
      setTransferProgressLabel(name);
      setTransferProgressPct(0);
    }
    try {
      if (options.pendingId) fd.set("clientMessageId", options.pendingId);
      const { message: confirmed } = await uploadMessageWithProgress(
        targetChatId,
        fd,
        hasFileUpload
          ? (percent) => {
              if (showGlobalTransferProgress) {
                setTransferProgressPct(percent);
              }
              options.onUploadProgress?.(percent);
            }
          : undefined,
        hasFileUpload
          ? (abort) => {
              if (showGlobalTransferProgress) {
                transferCancelRef.current = abort;
              }
              options.onUploadAbortReady?.(abort);
            }
          : undefined
      );
      confirmedSendsRef.current[targetChatId] = mergeAndSortMessages(confirmedSendsRef.current[targetChatId] ?? [], [confirmed]);
      const uploadedVideo=uploadFile;
      if(me?.id&&confirmed.fileUrl&&uploadFile&&confirmed.kind==="file"&&isMusicAttachment(confirmed))void storeUploadedVideo(me.id,confirmed.fileUrl,uploadFile);
      // Only reuse exact original bytes. Server-compressed/prepared media must
      // keep its server source rather than an older, differently encoded file.
      if(me?.id&&confirmed.kind==='video'&&confirmed.fileUrl&&fd.get('originalQuality')==='1'&&uploadedVideo instanceof Blob&&uploadedVideo.type.startsWith('video/')){
        const objectUrl=URL.createObjectURL(uploadedVideo);
        setInlineMediaDownloads(previous=>{if(previous[confirmed.id]?.objectUrl){URL.revokeObjectURL(objectUrl);return previous;}return {...previous,[confirmed.id]:{status:'ready',progress:100,objectUrl}};});
        void storeUploadedVideo(me.id,confirmed.fileUrl,uploadedVideo);
      }
      setChats(previous => previous.map(item => item.id === targetChatId && confirmed.createdAt >= item.lastMessageAt
        ? { ...item, lastMessageAt:confirmed.createdAt, lastMessagePreview:confirmed.text || confirmed.fileName || "", lastMessageId:confirmed.id, hasMessages:true }
        : item));
      if (targetChatId === activeChatIdRef.current) {
        setMsgs(previous => mergeAndSortMessages(previous, [confirmed]));
      }
      if (options.pendingId) {
        const preparedToken=pendingInlineUploadsRef.current[options.pendingId]?.preparedMediaToken;
        if(preparedToken)void discardPreparedVideo(preparedToken);
        removePendingInlineUpload(options.pendingId);
      }
      // A successful send stays successful even if a follow-up refresh fails.
      await Promise.allSettled([...(targetChatId === activeChatIdRef.current ? [loadMsgs("after")] : []), loadChats()]);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Cannot send";
      if (!(options.suppressCancelError && message === "Upload canceled.")) {
        setCerr(message);
      }
      throw err;
    } finally {
      if (showGlobalTransferProgress) {
        setTransferProgressPct(null);
        setTransferProgressLabel("");
        transferCancelRef.current = null;
      }
      if (foreground) setSending(false);
    }
  }

  async function sendText() {
    if(nativeOffline){setCerr(siteLanguage==='fa'?'به اینترنت متصل شو و دوباره تلاش کن.':'Connect to the internet and try again.');return;}
    const tx = text.trim();
    if (!tx) return;
    if (sending) return;
    if (accountDeletionPending) {
      setCerr("Your account is scheduled for deletion. Cancel deletion before sending messages.");
      return;
    }
    try {
      if (editingMessageId && cid) {
        const res = await fetch(`/api/chats/${cid}/messages/${editingMessageId}`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: tx })
        });
        const data = await parseJson<{ message: MessageView }>(res);
        setMsgs((prev) => prev.map((item) => (item.id === editingMessageId ? data.message : item)));
        setEditingMessageId(null);
        setReplyTo(null);
        composerDraft.restore();
        await loadMsgs("after");
        await loadChats();
        return;
      }

      const outgoingText = tx;
      const fd = new FormData();
      fd.set("text", outgoingText);
      if(replyTo)fd.set("replyToMessageId",replyTo.id);
      const uploadId = makePendingUploadId();
      const targetChatId = cid;
      if (!targetChatId) {
        throw new Error("No chat is available for sending.");
      }
      addPendingInlineUpload({
        id: uploadId,
        chatId: targetChatId,
        fileName: "",
        fileSize: 0,
        previewUrl: "",
        previewKind: "text",
        caption: outgoingText,
        progress: 0,
        status: "uploading",
        text: outgoingText,
        replyToMessageId:replyTo?.id,
        createdAt: new Date().toISOString()
      });
      if (replyTo) {
        setReplyTo(null);
      }
      composerDraft.clear(targetChatId);
      setText("");
      setEmojiOpen(false);
      try {
        await post(fd, targetChatId, { pendingId: uploadId, suppressGlobalTransferProgress: true });
        removePendingInlineUpload(uploadId);
      } catch (err) {
        patchPendingInlineUpload(uploadId, { status: "failed", error: err instanceof Error ? err.message : "Cannot send" });
        throw err;
      }
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot send");
    }
  }

  async function sendFile(file: File, voice = false, duration?: number, waveform?: number[]) {
    const fd = new FormData();
    fd.set("file", file);
    if (voice) {
      fd.set("voice", "1");
      if (duration) fd.set("durationSec", String(duration));
      if (waveform?.length) fd.set("waveform", JSON.stringify(waveform.slice(0, 96)));
    }
    await post(fd);
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) {
      e.target.value = "";
      return;
    }
    const validationError = validateUploadFiles(files);
    if (validationError) {
      setCerr(validationError);
      e.target.value = "";
      return;
    }
    openUploadComposeForFile(files[0], undefined, files, documentUploadRef.current);
    e.target.value = "";
    setAttachOpen(false);
  }

  async function submitUploadCompose(files: File[], options: UploadOptions) {
    if (!pendingUploadCompose) return;
    const error = validateUploadFiles(files);
    if (error) throw new Error(error);
    const targetChatId=pendingUploadCompose.targetChatId;
    closePendingUploadCompose();
    await uploadFilesBatch(files,targetChatId,options);
  }

  function handleShellDragEnter(ev: globalThis.DragEvent) {
    if (!hasDragFiles(ev.dataTransfer)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!me || accountDeletionPending) return;
    if (!dragUploadWarningTimerRef.current) {
      setDragUploadWarning("");
      setDragUploadWarningPulse(false);
    }
    setDragUploadOverlayOpen(true);
  }

  function handleShellDragOver(ev: globalThis.DragEvent) {
    if (!hasDragFiles(ev.dataTransfer)) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!me || accountDeletionPending) return;
    if (ev.dataTransfer) {
      ev.dataTransfer.dropEffect = "copy";
    }
    if (!dragUploadOverlayOpen) {
      setDragUploadOverlayOpen(true);
    }
  }

  function handleShellDragLeave(ev: globalThis.DragEvent) {
    if (!hasDragFiles(ev.dataTransfer)) return;
    ev.preventDefault();
    ev.stopPropagation();
    // Nested dragleave is emitted whenever the pointer crosses a child. Only
    // leaving the document ends the drag; mounting the overlay must not end it.
    if (ev.relatedTarget instanceof Node && document.documentElement.contains(ev.relatedTarget)) return;
    const outside = ev.clientX <= 0 || ev.clientY <= 0 || ev.clientX >= window.innerWidth || ev.clientY >= window.innerHeight;
    if (!outside && ev.target !== document.documentElement && ev.target !== document) return;
    if (!dragUploadWarningTimerRef.current) {
      setDragUploadOverlayOpen(false);
      setDragUploadWarning("");
      setDragUploadWarningPulse(false);
    }
  }

  function handleShellDrop(ev: globalThis.DragEvent) {
    if (!hasDragFiles(ev.dataTransfer)) return;
    ev.preventDefault();
    ev.stopPropagation();
    dragUploadDepthRef.current = 0;
    if (!me) { resetDragUploadOverlay(); return; }
    if (accountDeletionPending) {
      resetDragUploadOverlay();
      setCerr("Your account is scheduled for deletion. Cancel deletion before uploading files.");
      return;
    }
    const dropped = Array.from(ev.dataTransfer?.files ?? []);
    if (dropped.length === 0) {
      resetDragUploadOverlay();
      return;
    }
    const validationError = validateUploadFiles(dropped);
    if (validationError) {
      showDragUploadWarning(validationError);
      return;
    }
    const targetChatId = resolveUploadTargetChatId();
    if (!targetChatId) {
      resetDragUploadOverlay();
      setCerr("No chat is available for upload.");
      return;
    }
    if (dropped.length === 1) {
      openUploadComposeForFile(dropped[0], targetChatId);
    } else {
      openUploadComposeForFile(dropped[0],targetChatId,dropped);
    }
  }

  fileDragHandlersRef.current = { enter: handleShellDragEnter, over: handleShellDragOver, leave: handleShellDragLeave, drop: handleShellDrop };

  function copyText(value: string) {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      setCerr("Clipboard access is unavailable.");
      return;
    }
    navigator.clipboard.writeText(value).catch(() => setCerr("Cannot copy text."));
  }

  function copyCodeBlock(copyKey: string, value: string) {
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      setCerr("Clipboard access is unavailable.");
      return;
    }
    navigator.clipboard.writeText(value).then(() => {
      setCopiedCodeKey(copyKey);
      if (copiedCodeTimerRef.current) {
        clearTimeout(copiedCodeTimerRef.current);
      }
      copiedCodeTimerRef.current = setTimeout(() => {
        setCopiedCodeKey((prev) => (prev === copyKey ? null : prev));
        copiedCodeTimerRef.current = null;
      }, 900);
    }).catch(() => setCerr("Cannot copy text."));
  }

  function togglePinChat(chatId: string) {
    setPinnedChatIds((prev) => prev.includes(chatId) ? prev.filter((x) => x !== chatId) : [chatId, ...prev]);
  }

  function isInteractiveMessageTarget(target: EventTarget | null) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("button, a, input, textarea, select, [contenteditable=true], video, audio"));
  }

  function isReplySwipeAllowedInteractiveTarget(target: EventTarget | null) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest(".imgBox"));
  }

  function isHoldSelectionBlockedTarget(target: EventTarget | null) {
    if (!(target instanceof Element)) return false;
    return Boolean(target.closest("input, textarea, select, [contenteditable=true]"));
  }

  function rememberSelectionScrollPosition() {
    const node = mref.current;
    if (!node) return;
    selectionScrollRestoreRef.current = {
      top: node.scrollTop,
      left: node.scrollLeft
    };
  }

  function setSelectedMessageIdsStable(updater: SetStateAction<string[]>) {
    if(hoverReactionTimerRef.current){clearTimeout(hoverReactionTimerRef.current);hoverReactionTimerRef.current=null;}
    if(hoverReactionHideTimerRef.current){clearTimeout(hoverReactionHideTimerRef.current);hoverReactionHideTimerRef.current=null;}
    setHoverReactionMessageId(null);
    setMessageMenu(null);
    rememberSelectionScrollPosition();
    setSelectedMessageIds(previous=>expandSelectedAlbums(msgsRef.current,typeof updater==='function'?updater(previous):updater));
  }

  useEffect(()=>{
    if(!me)return;let cancelled=false;const userId=me.id;
    for(const message of msgsRef.current){if(!["image","video"].includes(message.kind)||!message.fileUrl||inlineMediaDownloadsRef.current[message.id]?.status==='ready'||inlineMediaDownloadsRef.current[message.id]?.status==='downloading'||inlineMediaDownloadsRef.current[message.id]?.status==='cancelled')continue;
      void (message.kind==='video'?readVideoCache(userId,message.fileUrl):readPhotoCache(userId,message.fileUrl)).then(async blob=>{if(cancelled)return;if(!blob){if(message.kind==='video'&&await hasVideoDownload(userId,message.fileUrl!)&&!cancelled)void downloadInlineMedia(message);return;}const objectUrl=URL.createObjectURL(blob);setInlineMediaDownloads(old=>{if(old[message.id]?.status==='ready'){URL.revokeObjectURL(objectUrl);return old;}return {...old,[message.id]:{status:'ready',progress:100,objectUrl}};});});
    }
    return()=>{cancelled=true;};
  },[me?.id,cid,msgs.length]);
  function toggleMessageSelection(messageId: string) {
    const group=expandSelectedAlbums(msgs,[messageId]);
    setSelectedMessageIdsStable(prev=>prev.includes(messageId)?prev.filter(id=>!group.includes(id)):[...prev,...group]);
  }

  function getMessageRangeIds(anchorId: string, targetId: string): string[] {
    const ordered = list.flatMap(row=>row.type==='message'&&!row.m.callSummary?[row.m]:[]);
    const anchorIndex = ordered.findIndex((m) => m.id === anchorId);
    const targetIndex = ordered.findIndex((m) => m.id === targetId);
    if (anchorIndex < 0 || targetIndex < 0) return [];
    const start = Math.min(anchorIndex, targetIndex);
    const end = Math.max(anchorIndex, targetIndex);
    return ordered.slice(start, end + 1).map((m) => m.id);
  }

  function applyMessageSelectionDrag(targetMessageId: string) {
    const anchorId = selectionDragAnchorIdRef.current;
    if (!anchorId) return;
    const rangeIds = getMessageRangeIds(anchorId, targetMessageId);
    if (rangeIds.length === 0) return;
    const next = new Set(selectionDragBaseSelectionRef.current);
    for (const id of rangeIds) next.add(id);
    const ids=expandSelectedAlbums(msgsRef.current,Array.from(next)).filter(id=>!id.startsWith("call:"));
    if(!selectedMessageIdsRef.current.length&&ids.length<2)return;
    if(ids.length!==selectedMessageIdsRef.current.length||ids.some(id=>!selectedMessageIdsRef.current.includes(id)))setSelectedMessageIdsStable(ids);
    if (targetMessageId !== anchorId) {
      selectionDragMovedRef.current = true;
      suppressMessageClickRef.current = true;
    }
  }

  function stopMessageSelectionDrag() {
    if (messageSelectHoldTimerRef.current) {
      clearTimeout(messageSelectHoldTimerRef.current);
      messageSelectHoldTimerRef.current = null;
    }
    selectionMouseStartRef.current=null;selectionPointerRef.current=null;cancelAnimationFrame(selectionAutoFrameRef.current);selectionAutoFrameRef.current=0;
    selectionDragActiveRef.current = false;
    selectionDragMovedRef.current = false;
    selectionDragAnchorIdRef.current = null;
    selectionDragBaseSelectionRef.current = new Set();
  }

  function clearMessageTouchHold() {
    if (messageTouchHoldTimerRef.current) {
      clearTimeout(messageTouchHoldTimerRef.current);
      messageTouchHoldTimerRef.current = null;
    }
    messageTouchHoldStartRef.current = null;
  }

  function clearReplySwipeVisual(messageId?: string) {
    const targetId = messageId ?? replySwipeVisualMessageIdRef.current;
    if (!targetId) return;
    const node = messageNodeRefs.current[targetId];
    if (node) {
      const row = node.closest(".msgRow");
      if (row) {
        row.classList.remove("replySwipeActive");
      }
      node.classList.remove("replySwipeDragging");
      node.style.removeProperty("--reply-swipe-offset");
    }
    if (!messageId || replySwipeVisualMessageIdRef.current === messageId) {
      replySwipeVisualMessageIdRef.current = null;
    }
  }

  function setReplySwipeVisual(messageId: string, isMine: boolean, outwardDistance: number) {
    const clamped = Math.max(0, Math.min(REPLY_SWIPE_VISUAL_MAX_PX, outwardDistance));
    if (replySwipeVisualMessageIdRef.current && replySwipeVisualMessageIdRef.current !== messageId) {
      clearReplySwipeVisual(replySwipeVisualMessageIdRef.current);
    }
    if (clamped <= 0) {
      if (replySwipeVisualMessageIdRef.current === messageId) {
        clearReplySwipeVisual(messageId);
      }
      return;
    }
    const node = messageNodeRefs.current[messageId];
    if (!node) return;
    const row = node.closest(".msgRow");
    if (row) {
      row.classList.add("replySwipeActive");
    }
    const signed = isMine ? clamped : -clamped;
    node.style.setProperty("--reply-swipe-offset", `${signed}px`);
    node.classList.add("replySwipeDragging");
    replySwipeVisualMessageIdRef.current = messageId;
  }

  function cancelPendingSelectionHold() {
    if (messageSelectHoldTimerRef.current) {
      clearTimeout(messageSelectHoldTimerRef.current);
      messageSelectHoldTimerRef.current = null;
    }
    clearMessageTouchHold();
  }

  function suppressMediaOpenAfterSwipe() {
    suppressMediaOpenRef.current = true;
    if (suppressMediaOpenTimerRef.current) {
      clearTimeout(suppressMediaOpenTimerRef.current);
      suppressMediaOpenTimerRef.current = null;
    }
    suppressMediaOpenTimerRef.current = setTimeout(() => {
      suppressMediaOpenRef.current = false;
      suppressMediaOpenTimerRef.current = null;
    }, 480);
  }

  function clearReplySwipeGesture() {
    clearReplySwipeVisual();
    replySwipeGestureRef.current = null;
  }

  function triggerReplyBySwipe(messageId: string) {
    const msg = msgsRef.current.find((m) => m.id === messageId);
    if (!msg) return;
    suppressMediaOpenAfterSwipe();
    stopMessageSelectionDrag();
    clearMessageTouchHold();
    clearReplySwipeGesture();
    const group=mediaGroupFor(msgsRef.current,msg);
    setReplyTo({...group[0],replyAlbum:group.length>1});
    setEditingMessageId(null);
    setText((prev) => prev || "");
    setMessageMenu(null);
    setHoverReactionMessageId(null);
    suppressMessageClickRef.current = true;
  }

  function evaluateReplySwipeGesture(messageId: string, isMine: boolean, pointerX: number, pointerY: number) {
    const gesture = replySwipeGestureRef.current;
    if (!gesture) return false;
    if (gesture.messageId !== messageId || gesture.isMine !== isMine) return false;
    const dy = Math.abs(pointerY - gesture.startY);
    if (dy > REPLY_SWIPE_VERTICAL_TOLERANCE_PX) {
      clearReplySwipeGesture();
      return false;
    }
    const dx = pointerX - gesture.startX;
    const outward = isMine ? dx : -dx;
    const bounds=messageNodeRefs.current[messageId]?.getBoundingClientRect();
    if(!bounds||pointerX<bounds.left+18||pointerX>bounds.right-18||pointerY<bounds.top||pointerY>bounds.bottom)return false;
    if (outward < REPLY_SWIPE_TRIGGER_PX) return false;
    triggerReplyBySwipe(messageId);
    return true;
  }

  function beginMouseReplySwipeGesture(ev: MouseEvent<HTMLElement>, messageId: string, isMine: boolean) {
    void ev;
    void messageId;
    void isMine;
  }

  function handleMouseReplySwipeGestureMove(ev: MouseEvent<HTMLElement>, messageId: string, isMine: boolean) {
    void ev;
    void messageId;
    void isMine;
  }

  function beginTouchReplySwipeGesture(ev: TouchEvent<HTMLElement>, messageId: string, isMine: boolean) {
    if (ev.touches.length !== 1) return;
    if (hasMessageSelection) return;
    if (isHoldSelectionBlockedTarget(ev.target)) return;
    if (isInteractiveMessageTarget(ev.target) && !isReplySwipeAllowedInteractiveTarget(ev.target)) return;
    const touch = ev.touches[0],bubble=messageNodeRefs.current[messageId];if(!bubble)return;
    const bounds=bubble.getBoundingClientRect();
    if(isMine?touch.clientX>=bounds.left:touch.clientX<=bounds.right)return;
    if(touch.clientY<bounds.top||touch.clientY>bounds.bottom)return;
    replySwipeGestureRef.current = {
      messageId,
      isMine,
      startX: touch.clientX,
      startY: touch.clientY,
      source: "touch"
    };
  }

  function handleTouchReplySwipeGestureMove(ev: TouchEvent<HTMLElement>, messageId: string, isMine: boolean) {
    const gesture = replySwipeGestureRef.current;
    if (!gesture || gesture.source !== "touch") return;
    const touch = ev.touches[0];
    if (!touch) return;
    const dx = touch.clientX - gesture.startX;
    const dy = Math.abs(touch.clientY - gesture.startY);
    if (dy > REPLY_SWIPE_VERTICAL_TOLERANCE_PX) {
      clearReplySwipeGesture();
      return;
    }
    if (Math.abs(dx) >= REPLY_SWIPE_SELECT_CANCEL_PX) {
      cancelPendingSelectionHold();
      suppressMessageClickRef.current = true;
    }
    const outward = gesture.isMine ? dx : -dx;
    gesture.endX=touch.clientX;gesture.endY=touch.clientY;
    if (outward > REPLY_SWIPE_SELECT_CANCEL_PX) {
      ev.preventDefault();
      ev.stopPropagation();
    }
  }

  function triggerSelectionActionPulse(kind: SelectionActionKind) {
    setSelectionActionPulse(kind);
    if (selectionActionPulseTimerRef.current) {
      clearTimeout(selectionActionPulseTimerRef.current);
      selectionActionPulseTimerRef.current = null;
    }
    selectionActionPulseTimerRef.current = setTimeout(() => {
      setSelectionActionPulse((prev) => (prev === kind ? null : prev));
      selectionActionPulseTimerRef.current = null;
    }, 260);
  }

  function beginMessageSelectionHold(ev: MouseEvent<HTMLElement>, messageId: string) {
    if (messageId.startsWith("call:")) return;
    if (ev.button !== 0) return;
    if (isHoldSelectionBlockedTarget(ev.target)) return;
    if (isInteractiveMessageTarget(ev.target)&&!isReplySwipeAllowedInteractiveTarget(ev.target))return;
    stopMessageSelectionDrag();
    const target=ev.target instanceof Element?ev.target:null,bubble=target?.closest<HTMLElement>('.msgBubble')||ev.currentTarget.querySelector<HTMLElement>('.msgBubble');
    if(!bubble)return;
    const fromText=Boolean(target?.closest('.msgText,.msgMediaCaption,.msgCopyLine,pre'));
    selectionMouseStartRef.current={id:messageId,x:ev.clientX,y:ev.clientY,bubble,fromText};
    if(!hasMessageSelection&&fromText)return;
    ev.preventDefault();
    if (hasMessageSelection) {
      selectionDragAnchorIdRef.current = messageId;
      selectionDragBaseSelectionRef.current = new Set(selectedMessageIdsRef.current);
      selectionDragActiveRef.current = true;
      selectionDragMovedRef.current = false;
      return;
    }
    messageSelectHoldTimerRef.current = setTimeout(() => {
      const base = new Set(selectedMessageIdsRef.current);
      base.add(messageId);
      setSelectedMessageIdsStable(Array.from(base));
      selectionDragAnchorIdRef.current = messageId;
      selectionDragBaseSelectionRef.current = new Set(base);
      selectionDragActiveRef.current = true;
      selectionDragMovedRef.current = false;
      setMessageMenu(null);
      setChatCtxMenu(null);
      setHoverReactionMessageId(null);
      suppressMessageClickRef.current = true;
      messageSelectHoldTimerRef.current = null;
    }, 420);
  }

  function endMessageSelectionHold() {
    stopMessageSelectionDrag();
    clearReplySwipeGesture();
  }

  function beginMessageTouchSelectionHold(ev: TouchEvent<HTMLElement>, messageId: string) {
    if(messageId.startsWith("call:"))return;
    if (ev.touches.length !== 1) return;
    if (isHoldSelectionBlockedTarget(ev.target)) return;
    if (!hasMessageSelection && (isReplySwipeAllowedInteractiveTarget(ev.target) || ev.target instanceof Element && ev.target.closest(".msgText,.msgMediaCaption,.msgCopyLine,pre"))) return;
    const touch = ev.touches[0];
    clearMessageTouchHold();
    messageTouchHoldStartRef.current = { messageId, x: touch.clientX, y: touch.clientY };
    messageTouchHoldTimerRef.current = setTimeout(() => {
      const hold = messageTouchHoldStartRef.current;
      if (!hold || hold.messageId !== messageId) return;
      setSelectedMessageIdsStable((prev) => (prev.includes(messageId) ? prev : [...prev, messageId]));
      setMessageMenu(null);
      setHoverReactionMessageId(null);
      suppressMessageClickRef.current = true;
      if (messageTouchHoldTimerRef.current) {
        clearTimeout(messageTouchHoldTimerRef.current);
        messageTouchHoldTimerRef.current = null;
      }
    }, 460);
  }

  function handleMessageTouchSelectionMove(ev: TouchEvent<HTMLElement>) {
    if (!messageTouchHoldTimerRef.current) return;
    const hold = messageTouchHoldStartRef.current;
    const touch = ev.touches[0];
    if (!hold || !touch) return;
    const dx = Math.abs(touch.clientX - hold.x);
    const dy = Math.abs(touch.clientY - hold.y);
    if (dx > 12 || dy > 12) {
      clearMessageTouchHold();
    }
  }

  function endMessageTouchSelectionHold() {
    const gesture=replySwipeGestureRef.current;
    if(gesture?.source==='touch'&&gesture.endX!==undefined&&gesture.endY!==undefined)evaluateReplySwipeGesture(gesture.messageId,gesture.isMine,gesture.endX,gesture.endY);
    clearMessageTouchHold();clearReplySwipeGesture();
  }

  function cancelMessageTouchGesture() { clearMessageTouchHold();clearReplySwipeGesture(); }

  function handleReplySwipeMouseLeave(messageId: string) {
    const gesture = replySwipeGestureRef.current;
    if (!gesture || gesture.source !== "mouse" || gesture.messageId !== messageId) return;
    cancelPendingSelectionHold();
  }

  useEffect(()=>{
    let previousFrame=0;
    const scrollEdge=(now:number)=>{
      selectionAutoFrameRef.current=0;
      const node=mref.current,point=selectionPointerRef.current,start=selectionMouseStartRef.current;
      if(!node||!point||!start||!selectionDragActiveRef.current)return;
      const r=node.getBoundingClientRect(),b=start.bubble.getBoundingClientRect();
      const outside=point.x<b.left||point.x>b.right||point.y<b.top||point.y>b.bottom;
      const edge=26,ratio=point.y<r.top+edge?-Math.min(1,(r.top+edge-point.y)/edge):point.y>r.bottom-edge?Math.min(1,(point.y-r.bottom+edge)/edge):0;
      const elapsed=previousFrame?Math.min(32,now-previousFrame):16;previousFrame=now;
      if(outside&&point.x>=r.left-32&&point.x<=r.right+32&&ratio){
        node.scrollTop+=ratio*160*elapsed/1000;
        const hit=document.elementFromPoint(Math.max(r.left+2,Math.min(r.right-2,point.x)),Math.max(r.top+2,Math.min(r.bottom-2,point.y)))?.closest<HTMLElement>('.msgRow[data-message-id]');
        if(hit&&node.contains(hit))applyMessageSelectionDrag(hit.dataset.messageId!);
      }
      selectionAutoFrameRef.current=requestAnimationFrame(scrollEdge);
    };
    if(selectionDragActiveRef.current)selectionAutoFrameRef.current=requestAnimationFrame(scrollEdge);
    const move=(event:globalThis.MouseEvent)=>{
      selectionPointerRef.current={x:event.clientX,y:event.clientY};
      const start=selectionMouseStartRef.current;if(!start||(event.buttons&1)!==1)return;
      const rect=start.bubble.getBoundingClientRect(),outside=event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom;
      if(!selectionDragActiveRef.current){
        if(!outside||Math.hypot(event.clientX-start.x,event.clientY-start.y)<8)return;
        cancelPendingSelectionHold();
        const base=new Set(selectedMessageIdsRef.current);base.add(start.id);
        selectionDragAnchorIdRef.current=start.id;selectionDragBaseSelectionRef.current=base;selectionDragActiveRef.current=true;
      }
      event.preventDefault();window.getSelection()?.removeAllRanges();
      if(!selectionAutoFrameRef.current)selectionAutoFrameRef.current=requestAnimationFrame(scrollEdge);
      const target=document.elementFromPoint(event.clientX,event.clientY)?.closest<HTMLElement>('.msgRow[data-message-id]');
      if(target&&mref.current?.contains(target))applyMessageSelectionDrag(target.dataset.messageId!);
    };
    const stop=()=>stopMessageSelectionDrag();
    document.addEventListener('mousemove',move,{passive:false});document.addEventListener('mouseup',stop);window.addEventListener('blur',stop);
    return()=>{document.removeEventListener('mousemove',move);document.removeEventListener('mouseup',stop);window.removeEventListener('blur',stop);cancelAnimationFrame(selectionAutoFrameRef.current);selectionAutoFrameRef.current=0;};
  },[list,cid]);
  useLayoutEffect(()=>{
    if(!hasMessageSelection)return;
    const node=mref.current;if(!node)return;
    const place=()=>{for(const row of node.querySelectorAll<HTMLElement>('.msgRow.selectMode')){
      const bubble=row.querySelector<HTMLElement>('.msgBubble');if(!bubble)continue;
      const r=row.getBoundingClientRect(),slot=row.querySelector<HTMLElement>(':scope > .messageAvatarSlot');
      if(!slot)continue;const a=slot.getBoundingClientRect();
      row.style.setProperty('--selection-check-x',`${a.left-r.left+(a.width-34)/2}px`);
      row.style.setProperty('--selection-check-y',`${(a.height>1?a.top+a.height/2:r.bottom-18)-r.top-22}px`);
    }};
    place();const observer=new ResizeObserver(place);observer.observe(node);return()=>observer.disconnect();
  },[hasMessageSelection,list,selectedMessageIds.length]);

  function handleMessageSelectionDragEnter(ev: MouseEvent<HTMLElement>, messageId: string) {
    if (!selectionDragActiveRef.current) return;
    ev.preventDefault();
    if ((ev.buttons & 1) !== 1) return;
    applyMessageSelectionDrag(messageId);
  }

  function handleMessageBubbleClickCapture(ev: MouseEvent<HTMLElement>, messageId: string) {
    if (!hasMessageSelection) return;
    if(ev.target instanceof Element&&ev.target.closest(".albumCellMore,.mobileMessageMore"))return;
    if (ev.target instanceof Element && ev.target.closest(".msgSelectSlot")) {
      return;
    }
    if (suppressMessageClickRef.current) {
      suppressMessageClickRef.current = false;
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    if (isInteractiveMessageTarget(ev.target)) {
      ev.preventDefault();
      ev.stopPropagation();
    }
    if (selectedMessageIdsRef.current.includes(messageId)) {
      toggleMessageSelection(messageId);
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    toggleMessageSelection(messageId);
    ev.preventDefault();
    ev.stopPropagation();
  }

  function cancelMessageSelection() {
    stopMessageSelectionDrag();
    clearMessageTouchHold();
    setMessageMenu(null);
    setBulkDeleteModal(null);
    setSelectedMessageIdsStable([]);
    setSelectionActionPulse(null);
  }

  function handleSelectedMessageDoubleClick(ev: MouseEvent<HTMLElement>, messageId: string) {
    if (isInteractiveMessageTarget(ev.target)) return;
    if (isMobileViewport && !hasMessageSelection) return;
    if (!hasMessageSelection) {
      openMessageContextAction("reply", messageId).catch(() => undefined);
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    if (!selectedMessageIdsRef.current.includes(messageId)) return;
    cancelMessageSelection();
    ev.preventDefault();
    ev.stopPropagation();
  }

  function copySelectedMessages() {
    if (!hasMessageSelection) return;
    triggerSelectionActionPulse("copy");
    const output = selectedMessages
      .map((msg) => getMessageCopyValue(msg))
      .filter((value) => value.trim().length > 0)
      .join("\n\n");
    if (!output) {
      setCerr("Nothing to copy.");
      return;
    }
    copyText(output);
  }

  function openForwardForSelection() {
    if (!hasMessageSelection) return;
    triggerSelectionActionPulse("forward");
    setForwardTargetMessageIds(selectedMessages.map((msg) => msg.id));
    setForwardSelectedChatIds([]);
    setForwardModalOpen(true);
    setMessageMenu(null);
  }

  async function deleteSelectedMessages() {
    if (!cid || !hasMessageSelection) return;
    triggerSelectionActionPulse("delete");
    const deleteIds=expandSelectedAlbums(msgs,selectedMessageIds);
    if (deleteIds.length === 1 && !deleteIds[0].startsWith('call:')) {
      openDeleteModal(deleteIds[0]);
      return;
    }
    setBulkDeleteModal({
      messageIds: deleteIds,
      canDeleteForEveryone: !deleteIds.some(id=>id.startsWith('call:')) && deleteIds.every(id=>{const msg=msgs.find(message=>message.id===id);return Boolean(msg && canDeleteMessageForEveryone(msg));})
    });
    setDeleteForEveryoneChecked(false);
    setBulkDeleteSending(false);
  }

  async function submitBulkDeleteModal() {
    if (!cid || !bulkDeleteModal || bulkDeleteModal.messageIds.length === 0) return;
    setBulkDeleteSending(true);
    try {
      const callIds=bulkDeleteModal.messageIds.filter(id=>id.startsWith('call:')).map(id=>id.slice(5));
      if(callIds.length){const res=await fetch(`/api/chats/${cid}/call`,{method:'POST',credentials:'include',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'hide-history',callIds})});await parseJson<{ok:true}>(res);for(const id of callIds)hiddenCallIdsRef.current.add(me!.id+':'+id);setCallHistory(prev=>({...prev,items:prev.items.filter(item=>!callIds.includes(item.id))}));}
      for (const messageId of bulkDeleteModal.messageIds.filter(id=>!id.startsWith('call:'))) {
        const res = await fetch(`/api/chats/${cid}/messages/${messageId}`, {
          method: "DELETE",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ deleteForEveryone: bulkDeleteModal.canDeleteForEveryone && deleteForEveryoneChecked })
        });
        await parseJson<{ ok: true }>(res);
      }
      if (editingMessageId && bulkDeleteModal.messageIds.includes(editingMessageId)) {
        setEditingMessageId(null);
        composerDraft.restore();
      }
      if (replyTo?.id && bulkDeleteModal.messageIds.includes(replyTo.id)) {
        setReplyTo(null);
      }
      const deletingSet = new Set(bulkDeleteModal.messageIds);
      setMsgs((prev) => prev.filter((m) => !deletingSet.has(m.id)));
      setBulkDeleteModal(null);
      setSelectedMessageIdsStable([]);
      await loadMsgs("after");
      await loadChats();
    } catch (err) {
      setCerr(err instanceof Error ? err.message : "Cannot delete selected messages.");
    } finally {
      setBulkDeleteSending(false);
    }
  }

  async function downloadAlbumItem(msg:MessageView) {await downloadMessageGroup([msg]);}
  async function downloadMessageGroup(items:MessageView[]){
    if(!exportQueue)throw Error('Sign in before downloading.');
    const active=new Set(exportQueue.snapshot().filter(j=>['queued','downloading','saving'].includes(j.status)).map(j=>j.id));
    const files=items.filter(m=>m.fileUrl&&!active.has(m.id)&&!preparingExportIds.current.has(m.id)).map(m=>({id:m.id,url:m.fileUrl!,name:m.fileName||fileNameFromUrl(m.fileUrl!,m.kind==='image'?'photo.png':'download'),size:m.fileSize,kind:m.kind}));
    if(!files.length)return;for(const file of files)preparingExportIds.current.add(file.id);
    try{exportQueue.enqueue(await prepareExportFiles(files));}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))throw e;}finally{for(const file of files)preparingExportIds.current.delete(file.id);}
  }
  async function downloadSelectedMessages(){await downloadMessageGroup(selectedMessages);}

  async function openMessageContextAction(action: "reply" | "edit" | "copy" | "download" | "forward" | "delete", messageId: string) {
    const msg = msgs.find((m) => m.id === messageId);
    if (!msg) return;
    const single=messageMenu?.messageId===messageId&&messageMenu.single===true;
    const group=single?[msg]:mediaGroupFor(msgs,msg);
    try {
      if(!single&&group.length>1){
        if(action==='forward'){setForwardTargetMessageIds(group.map(m=>m.id));setForwardSelectedChatIds([]);setForwardModalOpen(true);return;}
        if(action==='delete'){setBulkDeleteModal({messageIds:group.map(m=>m.id),canDeleteForEveryone:group.every(canDeleteMessageForEveryone)});setDeleteForEveryoneChecked(false);return;}
        if(action==='download'){await downloadMessageGroup(group);return;}
      }
      if (action === "reply") {
        setReplyTo(single?{...msg,replyAlbum:false}:{...(group[0]||msg),replyAlbum:group.length>1});
        setEditingMessageId(null);
        setText((prev) => prev || "");
        return;
      }

      if (action === "edit") {
        if (!msg.isMine || msg.kind !== "text") {
          throw new Error("Only your text messages can be edited.");
        }
        setEditingMessageId(msg.id);
        setReplyTo(null);
        setText(msg.legacyReply?parseReplyText(msg.text)?.body??msg.text??"":msg.text??"");
        return;
      }

      if (action === "copy") {
        const value = getMessageCopyValue(msg);
        if (!value) throw new Error("Nothing to copy.");
        if(!navigator.clipboard?.writeText)throw Error('Clipboard access is unavailable.');
        await navigator.clipboard.writeText(value);setCopiedMessageKey(msg.id);
        return;
      }

      if (action === "download") {await downloadAlbumItem(msg);return;}

      if (action === "forward") {
        openForwardModal(msg.id);
        return;
      }

      if (action === "delete") {
        openDeleteModal(msg.id);
        return;
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Action failed.";
      if (isMissingMediaText(message)) return;
      setCerr(message);
    } finally {
      setHoverReactionMessageId(null);
      setMessageMenu(null);
    }
  }


  useEffect(()=>{if(!me?.premium)return;let alive=true;const tick=async()=>{if(document.hidden||callRef.current?.status==='active')return;try{const r=await fetch('/api/calls/incoming',{cache:'no-store'}),body=await r.json();if(alive&&body.chatId&&body.chatId!==cid){setCid(body.chatId);setCallPanelOpen(true);}}catch{}};const timer=setInterval(tick,3000);return()=>{alive=false;clearInterval(timer);};},[me?.premium,cid]);
  useEffect(()=>{if(call&&call.status!=='ended'&&(!me?.premium||chat?.kind==='direct'&&!chat.peerPremium))void endCurrentCall();},[me?.premium,chat?.peerPremium,call?.id]);
  useEffect(()=>{if(!call||call.status!=='ringing')return;const id=call.id;const timer=setTimeout(()=>{if(callRef.current?.id!==id||callRef.current.status!=='ringing'||answeringCallRef.current)return;void fetch(`/api/chats/${call.chatId}/call`,{credentials:'include',cache:'no-store'}).then(r=>parseJson<{call:CallSessionView|null}>(r)).then(data=>{if(callRef.current?.id!==id||data.call?.id!==id)return;callRef.current=data.call;setCall(data.call);}).catch(()=>{});},Math.max(0,45000-(Date.now()-Date.parse(call.createdAt))));return()=>clearTimeout(timer);},[call?.id,call?.status]);
  useEffect(()=>{if(call?.status!=='active'||callTransport!=='connected'||callSignaling!=='stable')return;let canceled=false,timer:ReturnType<typeof setTimeout>|undefined;const peers=[...(pcRef.current?[pcRef.current]:[]),...groupPcRef.current.values()];const apply=async()=>{if(canceled)return;const results=await Promise.all(peers.map(peer=>applyCallQuality(peer,callQuality,callSharing).catch(()=>false)));if(canceled)return;if(!results.every(Boolean))timer=setTimeout(()=>void apply(),750);};void apply();return()=>{canceled=true;if(timer)clearTimeout(timer);};},[call?.status,callQuality,callTransport,callSignaling,callSharing,callCamOff]);
  const callInProgress = CALL_FEATURE_ENABLED && Boolean(call) && call?.status !== "ended";
  const callUiActive = CALL_FEATURE_ENABLED && (callPanelOpen || incomingCall);
  const callMiniVisible = CALL_FEATURE_ENABLED && !callPanelOpen && (callInProgress || callConnecting);
  const isGroupCallChat = chat?.kind === "group";
  const callStatusText = incomingCall
    ? (siteLanguage==='fa'?'تماس ورودی':'Incoming call')
    : callTransport === "connected"
      ? (siteLanguage==='fa'?'متصل':'Connected')
      : callConnecting || call?.status === 'active'
        ? (siteLanguage==='fa'?'در حال اتصال امن…':'Connecting securely…')
        : call?.status === "ringing"
          ? (siteLanguage==='fa'?'در حال زنگ خوردن…':'Ringing…')
          : (siteLanguage==='fa'?'تماس پایان یافت':'Call ended');
  const peerLabel = chat?.title ?? "Unknown";
  const peerBadge = av(peerLabel).slice(0, 2);
  const normalizePresenceMode = useCallback((value?: string): PresenceMode => {
    if (value === "online" || value === "busy" || value === "away" || value === "offline") return value;
    return "online";
  }, []);
  const getManualPresenceMode = useCallback((userId?: string | null): Exclude<PresenceMode, "online"> | null => {
    if (!userId) return null;
    const mode = presenceModes[userId];
    if (mode === "busy" || mode === "away" || mode === "offline") return mode;
    return null;
  }, [presenceModes]);
  const getPresenceRingState = useCallback((userId?: string | null): PresenceRingState => {
    if (!userId) return "none";
    const online = onlineSet.has(userId);
    const mode = getManualPresenceMode(userId);
    if (!online) return "offline";
    if (mode === "busy") return "busy";
    if (mode === "away") return "away";
    if (mode === "offline") return "offline";
    return "online";
  }, [getManualPresenceMode, onlineSet]);
  const getPresenceTextForUser = useCallback((userId?: string | null): string => {
    if (!userId) return "offline";
    const online = onlineSet.has(userId);
    const mode = getManualPresenceMode(userId);
    if (mode === "offline") return formatLastSeen(manualOfflineAtByUserId[userId] || lastSeenByUserId[userId]);
    if (!online) return formatLastSeen(lastSeenByUserId[userId]);
    if (mode === "busy") return "busy";
    if (mode === "away") return "away";
    return "online";
  }, [getManualPresenceMode, manualOfflineAtByUserId, lastSeenByUserId, onlineSet,siteLanguage]);
  function formatLastSeen(iso?: string) {
    if (!iso) return "offline";
    const seenAt = new Date(iso);
    const diffMs = Date.now() - +seenAt;
    if (!Number.isFinite(diffMs) || diffMs < 0) return "offline";
    const mins = Math.floor(diffMs / 60000);
    if (mins <= 0) return siteLanguage==='fa'?"همین الان":"just now";
    if (mins < 60) return siteLanguage==='fa'?`${mins.toLocaleString('fa-IR')} دقیقه پیش`:`${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return siteLanguage==='fa'?`${hrs.toLocaleString('fa-IR')} ساعت پیش`:`${hrs}h ago`;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfSeenDay = new Date(seenAt.getFullYear(), seenAt.getMonth(), seenAt.getDate()).getTime();
    const dayDiff = Math.round((startOfToday - startOfSeenDay) / 86400000);
    const time = new Intl.DateTimeFormat(siteLanguage==='fa'?'fa-IR':'en-US', { hour: "numeric", minute: "2-digit" }).format(seenAt);
    if (dayDiff === 1) return siteLanguage==='fa'?`دیروز ${time}`:`yesterday ${time}`;
    if (dayDiff < 7) {
      const weekday = new Intl.DateTimeFormat(siteLanguage==='fa'?'fa-IR':'en-US', { weekday: "short" }).format(seenAt);
      return `${weekday} ${time}`;
    }
    return new Intl.DateTimeFormat(siteLanguage==='fa'?'fa-IR':'en-US', {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit"
    }).format(seenAt);
  }
  const directPeerActivity = chat?.kind === "direct" && chat.peerUserId
    ? userActivities[chat.peerUserId]
    : undefined;
  const directPeerPresenceText = chat?.kind === "direct"
    ? (
      directPeerActivity?.chatId === chat.id
        ? (({recording:"recording voice...",sending:"sending file...",choosing:"choosing file...",typing:"typing..."}[directPeerActivity.kind]))
        : getPresenceTextForUser(chat.peerUserId)
    )
    : `${chat?.memberCount ?? 0} members`;
  const currentChatSharedStats = useMemo(() => {
    const linksRegex = /(?:https?:\/\/|www\.)[^\s)]+/gi;
    let photos = 0;
    let videos = 0;
    let files = 0;
    let voices = 0;
    let links = 0;
    for (const m of msgs) {
      if (m.kind === "image") photos += 1;
      if (m.kind === "video") videos += 1;
      if (m.kind === "file") files += 1;
      if (m.kind === "voice") voices += 1;
      if (m.text) {
        const matches = m.text.match(linksRegex);
        if (matches?.length) links += matches.length;
      }
    }
    return { photos, videos, files, voices, links };
  }, [msgs]);
  const peerProfileUserId = peerProfile?.id ?? null;
  const peerProfilePresenceText = peerProfileUserId
    ? (
      userActivities[peerProfileUserId]?.chatId === chat?.id
        ? (({recording:"recording voice...",sending:"sending file...",choosing:"choosing file...",typing:"typing..."}[userActivities[peerProfileUserId]?.kind||"typing"]))
        : getPresenceTextForUser(peerProfileUserId)
    )
    : directPeerPresenceText;
  const myPresenceMode = normalizePresenceMode(me?.presenceMode);
  const peerProfileMatchesCurrentChat = Boolean(chat?.kind === "direct" && chat.peerUserId && peerProfileUserId && chat.peerUserId === peerProfileUserId);
  const peerSharedChatId = chats.find(item => item.kind === 'direct' && item.peerUserId === peerProfileUserId)?.id;
  const peerSharedStats = peerProfileMatchesCurrentChat ? currentChatSharedStats : { photos: 0, videos: 0, files: 0, voices: 0, links: 0 };
  const peerProfileCallEnabled = !!me?.premium && !!chat?.peerPremium && CALL_FEATURE_ENABLED && peerProfileMatchesCurrentChat && !isSavedMessagesChat;
  const groupInfoTitleTrimmed = groupInfoTitle.trim();
  const groupInfoCanSave = Boolean(
    isGroupOwner &&
    groupInfo &&
    groupInfoTitleTrimmed &&
    groupInfoTitleTrimmed !== groupInfo.title.trim()
  );
  const groupMemberActionView = useMemo(() => {
    if (!groupMemberActionState) return null;
    const label = groupMemberActionState.member.displayName || groupMemberActionState.member.username || "this member";
    if (groupMemberActionState.action === "ban") {
      return {
        title: "Ban Member",
        confirmLabel: "Ban Member",
        danger: true,
        prompt: `Ban ${label} from this group?`,
        detail: "They will be removed from this group immediately and blocked from your side."
      };
    }
    if (groupMemberActionState.action === "kick") {
      return {
        title: "Kick Member",
        confirmLabel: "Kick Member",
        danger: true,
        prompt: `Remove ${label} from this group?`,
        detail: "They will lose access to this group chat, but you can add them again later."
      };
    }
    return {
      title: "Transfer Ownership",
      confirmLabel: "Make Owner",
      danger: false,
      prompt: `Transfer ownership to ${label}?`,
      detail: "After confirmation, this member becomes the new owner and can manage group settings."
    };
  }, [groupMemberActionState]);
  async function openPeerProfilePanel() {
    if (!chat || chat.kind !== "direct" || isSavedMessagesChat || !chat.peerUsername) return;
    if (peerProfileCloseTimerRef.current) {
      clearTimeout(peerProfileCloseTimerRef.current);
      peerProfileCloseTimerRef.current = null;
    }
    setPeerProfileClosing(false);
    setPeerProfileOpen(true);
    const uname = chat.peerUsername.replace(/^@+/, "");
    try {
      const res = await fetch(`/api/users/search?q=${encodeURIComponent(`@${uname}`)}`, { credentials: "include", cache: "no-store" });
      const data = await parseJson<{ users: PublicUser[] }>(res);
      const found = data.users.find((u) => u.username.toLowerCase() === `@${uname}`.toLowerCase()) ?? null;
      setPeerProfile(found ?? {
        id: chat.peerUserId ?? "",
        username: chat.peerUsername,
        displayName: chat.title,
        bio: "",
        avatarUrl: chat.avatarUrl,
        createdAt: new Date().toISOString()
      });
    } catch {
      setPeerProfile({
        id: chat.peerUserId ?? "",
        username: chat.peerUsername,
        displayName: chat.title,
        bio: "",
        avatarUrl: chat.avatarUrl,
        createdAt: new Date().toISOString()
      });
    }
  }

  function closePeerProfilePanel(afterClose?: () => void) {
    setPeerProfileClosing(true);
    if (peerProfileCloseTimerRef.current) {
      clearTimeout(peerProfileCloseTimerRef.current);
    }
    peerProfileCloseTimerRef.current = setTimeout(() => {
      setPeerProfileOpen(false);
      setPeerProfileClosing(false);
      peerProfileCloseTimerRef.current = null;
      afterClose?.();
    }, 180);
  }

  function resetMouseTiltVars(node: HTMLElement) {
    node.style.setProperty("--mx", "0.5");
    node.style.setProperty("--my", "0.5");
    node.style.setProperty("--rx", "0deg");
    node.style.setProperty("--ry", "0deg");
  }

  function resetPeerTiltVars(node: HTMLElement) {
    node.style.setProperty("--pmx", "0.5");
    node.style.setProperty("--pmy", "0.5");
    node.style.setProperty("--prx", "0deg");
    node.style.setProperty("--pry", "0deg");
  }

  const hasUnsavedSettings = (workspacePage === "editProfile" && hasProfileChanges) ||
    (workspacePage === "profile" && hasMyAccountChanges) ||
    (workspacePage === "privacy" && JSON.stringify(privacyDraft)!==JSON.stringify(privacySavedSnapshot));

  async function resolveUnsavedNavigation(decision:UnsavedDecision,remember:boolean,target=pendingUnsavedNavigation) {
    if(!target||unsavedBusyRef.current)return;
    unsavedBusyRef.current=true;setUnsavedBusy(true);setUnsavedError("");
    try {
      if(decision==="save") {
        const saved=target.from==="privacy"?await savePrivacySettings():target.from==="profile"?await saveMyAccountProfile():await saveProfileSettings();
        if(!saved)throw new Error(siteLanguage==="fa"?"ذخیره انجام نشد؛ تغییراتت هنوز اینجاست. دوباره تلاش کن.":"Couldn’t save. Your changes are still here. Please try again.");
      } else {
        setProfileDisplayName(me?.displayName??"");setProfileUsername((me?.username??"").replace(/^@/,""));setProfileBio(me?.bio??"");setProfileLinkOnly(Boolean(me?.discoverableByLinkOnly));
        setMyAccountDisplayName(me?.displayName??"");setMyAccountUsername((me?.username??"").replace(/^@/,""));setMyAccountBio(me?.bio??"");
        resetPrivacyPromptState();
      }
      if(remember&&me)rememberUnsavedDecision(me.id,decision);
      setPendingUnsavedNavigation(null);commitWorkspacePage(target.page);setMobileSide(target.page==="chats");
    }catch(error){setUnsavedError(error instanceof Error?error.message:"Unable to save.");}
    finally{unsavedBusyRef.current=false;setUnsavedBusy(false);}
  }
  workspaceNavigationGuardRef.current=next=>{
    if(unsavedBusyRef.current||savingProfile||savingPrivacy||savingMyAccount)return;
    if(!me||!hasUnsavedSettings){commitWorkspacePage(next);return;}
    const target={page:next,from:workspacePage};setPendingUnsavedNavigation(target);setUnsavedError("");
    const choice=readUnsavedDecision(me.id);
    if(choice)void resolveUnsavedNavigation(choice,false,target);
  };

  function navigateWorkspace(page: WorkspacePage) {
    if(page==='help'){setHelpOpen(true);setQuickOpen(false);return;}
    setWorkspacePage(page);
    
    setQuickOpen(false);
    setMyAccountAvatarPromptOpen(false);
    setMyAccountStatusMenuOpen(false);
    setMobileSide(page === "chats");
    if (page === "chats" || page === "search" || page === "channels") setQ("");
  }

  // Ultra retains the original per-control pointer renderer.
  function handleTiltButtonMouseMove(ev: MouseEvent<HTMLElement>) {
    if (renderQuality !== "ultra") {
      resetMouseTiltVars(ev.currentTarget);
      return;
    }
    const rect = ev.currentTarget.getBoundingClientRect();
    const px = (ev.clientX - rect.left) / rect.width;
    const py = (ev.clientY - rect.top) / rect.height;
    ev.currentTarget.style.setProperty("--mx", `${px}`);
    ev.currentTarget.style.setProperty("--my", `${py}`);
    ev.currentTarget.style.setProperty("--rx", `${(0.5 - py) * 8}deg`);
    ev.currentTarget.style.setProperty("--ry", `${(px - 0.5) * 10}deg`);
  }

  function handleTiltButtonMouseLeave(ev: MouseEvent<HTMLElement>) {
    resetMouseTiltVars(ev.currentTarget);
  }

  // Optimized tiers use the shared bounded pointer light instead of per-control surface repainting.
  function handleTiltSurfaceMouseMove(ev: MouseEvent<HTMLElement>) {
    if (renderQuality !== "ultra") {
      resetMouseTiltVars(ev.currentTarget);
      return;
    }
    const rect = ev.currentTarget.getBoundingClientRect();
    ev.currentTarget.style.setProperty("--surface-x", `${ev.clientX - rect.left}px`);
    ev.currentTarget.style.setProperty("--surface-y", `${ev.clientY - rect.top}px`);
    const px = (ev.clientX - rect.left) / rect.width;
    const py = (ev.clientY - rect.top) / rect.height;
    ev.currentTarget.style.setProperty("--mx", `${px}`);
    ev.currentTarget.style.setProperty("--my", `${py}`);
    ev.currentTarget.style.setProperty("--rx", `${(0.5 - py) * 4.5}deg`);
    ev.currentTarget.style.setProperty("--ry", `${(px - 0.5) * 6}deg`);
  }

  function handleTiltSurfaceMouseLeave(ev: MouseEvent<HTMLElement>) {
    resetMouseTiltVars(ev.currentTarget);
  }

  function handlePeerActionMouseMove(ev: MouseEvent<HTMLButtonElement>) {
    handleTiltButtonMouseMove(ev);
  }

  function handlePeerActionMouseLeave(ev: MouseEvent<HTMLButtonElement>) {
    handleTiltButtonMouseLeave(ev);
  }

  async function copyProfileLink() {
    if (!profileShareLink || typeof navigator === "undefined" || !navigator.clipboard?.writeText) return;
    try {
      await navigator.clipboard.writeText(profileShareLink);
      setCerr("Profile link copied.");
    } catch {
      setCerr("Cannot copy profile link.");
    }
  }

  // Ultra retains the original live peer-profile lighting.
  function handlePeerProfileMouseMove(ev: React.MouseEvent<HTMLElement>) {
    if (renderQuality !== "ultra") {
      resetPeerTiltVars(ev.currentTarget);
      return;
    }
    const rect = ev.currentTarget.getBoundingClientRect();
    const px = (ev.clientX - rect.left) / rect.width;
    const py = (ev.clientY - rect.top) / rect.height;
    handleTiltSurfaceMouseMove(ev);
    ev.currentTarget.style.setProperty("--pmx", `${px}`);
    ev.currentTarget.style.setProperty("--pmy", `${py}`);

  }

  function handlePeerProfileMouseLeave(ev: React.MouseEvent<HTMLElement>) {
    resetPeerTiltVars(ev.currentTarget);resetMouseTiltVars(ev.currentTarget);
  }

  activityPriorityRef.current={chatId:cid,recording:voiceRecording.recording,sending:pendingUploadsForCurrentChat.some(item=>item.status==="uploading")};
  function pushActivity(kind: "typing" | "recording" | "sending" | "choosing" | "idle", chatId = cid) {
    if (!chatId) return;
    const currentActivity=activityPriorityRef.current;
    if(chatId===currentActivity.chatId)kind=currentActivity.recording?"recording":currentActivity.sending?"sending":choosingActivityRef.current===chatId?"choosing":kind;
    if (document.querySelector(".brandIntro")) return;
    try { if (me?.id) { const progress=JSON.parse(localStorage.getItem(onboardingProgressKey(me.id))||'null');if(progress && !progress.paused&&!localStorage.getItem("chatbox:onboarding:done:"+me.id))return; } } catch { /* Optional storage. */ }
    if (kind === "idle") {
      lastActivityChatIdRef.current = "";
    } else {
      lastActivityChatIdRef.current = chatId;
    }
    fetch("/api/users/activity", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chatId, kind })
    }).catch(() => undefined);
  }

  useEffect(() => {
    const previousChatId = lastActivityChatIdRef.current;
    if (previousChatId && previousChatId !== cid) {
      pushActivity("idle", previousChatId);
    }
    if (activityIdleTimerRef.current) {
      clearTimeout(activityIdleTimerRef.current);
      activityIdleTimerRef.current = null;
    }
    if (!chat || chat.kind !== "direct" || isSavedMessagesChat) {
      if (cid) pushActivity("idle", cid);
      return;
    }
    if (!text.trim()) {
      pushActivity("idle", chat.id);
      return;
    }
    pushActivity("typing", chat.id);
    activityIdleTimerRef.current = setTimeout(() => {
      pushActivity("idle", chat.id);
      activityIdleTimerRef.current = null;
    }, 2800);
    return () => {
      if (activityIdleTimerRef.current) {
        clearTimeout(activityIdleTimerRef.current);
        activityIdleTimerRef.current = null;
      }
    };
  }, [text, chat, cid, isSavedMessagesChat]);

  useEffect(()=>{const sending=pendingUploadsForCurrentChat.some(item=>item.status!=="failed"),kind=voiceRecording.recording?'recording':sending?'sending':null;if(!cid||!kind)return;const update=()=>pushActivity(kind,cid);update();const timer=setInterval(update,2500);return()=>{clearInterval(timer);pushActivity('idle',cid);};},[cid,pendingUploadsForCurrentChat,voiceRecording.recording]);
  useEffect(()=>{let active=false,timer:ReturnType<typeof setInterval>|null=null;const clear=()=>{if(!active)return;active=false;choosingActivityRef.current=null;if(timer)clearInterval(timer);pushActivity(voiceRecording.recording?'recording':pendingUploadsForCurrentChat.some(item=>item.status!=='failed')?'sending':'idle',cid);};const choose=(event:Event)=>{if(event.target instanceof HTMLInputElement&&event.target.type==='file'&&workspacePage==='chats'&&!voiceRecording.recording&&!pendingUploadsForCurrentChat.some(item=>item.status!=='failed')){active=true;choosingActivityRef.current=cid;pushActivity('choosing',cid);if(timer)clearInterval(timer);timer=setInterval(()=>pushActivity('choosing',cid),2500);event.target.addEventListener('cancel',clear,{once:true});event.target.addEventListener('change',clear,{once:true});}};document.addEventListener('click',choose,true);window.addEventListener('focus',clear);return()=>{document.removeEventListener('click',choose,true);window.removeEventListener('focus',clear);if(timer)clearInterval(timer);if(choosingActivityRef.current===cid)choosingActivityRef.current=null;};},[cid,workspacePage,voiceRecording.recording,pendingUploadsForCurrentChat]);

  function renderAlbumDeliveryStatus(message: MessageView) {
    const album = albums.byLeader.get(message.id);
    if (!album) return renderDeliveryStatus(message);
    const pending = album.find(item=>pendingById.get(item.id)?.status === "failed") ?? album.find(item=>pendingById.has(item.id));
    return renderDeliveryStatus({...message,id:pending?.id ?? message.id,isSeenByOther:album.every(item=>item.isSeenByOther),isDeliveredToOther:album.every(item=>item.isDeliveredToOther)});
  }

  function renderDeliveryStatus(message: MessageView) {
    const pending = pendingById.get(message.id);
    const presence = getPresenceRingState(chat?.peerUserId);
    const state = deliveryState(message.isSeenByOther, !!message.isDeliveredToOther, pending?.status);
    const path = state === "sending" ? "M12 6v6l4 2M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0z" : state === "failed" ? "M12 7v6M12 17h.01" : state === "seen" || state === "delivered" ? "M5 13l3.2 3.2L15.5 9M10.5 13l3.2 3.2L21 9" : "M5 13l3.2 3.2L15.5 9";
    return <span className="messageDeliveryStatus" data-delivery-state={state} role={state === "failed" ? "button" : "img"}
      aria-label={state === "failed" ? "Retry failed message" : state === "sending" ? "Sending" : state === "seen" ? "Seen" : state === "delivered" ? "Delivered" : "Sent"}
      tabIndex={state === "failed" ? 0 : undefined} onClick={() => { if (pending?.status === "failed") setFailedPendingSend(pending); }}
      onKeyDown={event => { if (pending?.status === "failed" && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setFailedPendingSend(pending); } }}>
      <I p={path} />
    </span>;
  }

  function renderPendingInlineUpload(upload: PendingInlineUpload) {
    const progress = Math.max(0, Math.min(100, upload.progress));
    const isFailed = upload.status === "failed";
    const processingVideo = progress >= 99 && upload.previewKind === "video" && !upload.originalQuality && !upload.forceFile;
    const statusLabel = isFailed ? (siteLanguage === "fa" ? "ارسال ناموفق" : "Send failed") : processingVideo ? (siteLanguage === "fa" ? "در حال فشرده‌سازی ویدیو…" : "Compressing video…") : `${siteLanguage === "fa" ? "در حال ارسال" : "Uploading"} ${progress}%`;
    const openFailedPrompt = () => setFailedPendingSend(upload);
    const meta = (
      <div className="msgMeta pendingMsgMeta">
        <time>{isFailed ? "Failed" : t(upload.createdAt)}</time>
        {isFailed ? (
          <button
            type="button"
            className="pendingSendStatus failed"
            onClick={(ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              openFailedPrompt();
            }}
            title="Retry message"
            aria-label="Retry failed message"
          >
            <I p="M12 7v6M12 17h.01" />
          </button>
        ) : (
          <span className="pendingSendStatus clock" title="Sending" aria-label="Sending">
            <I p="M12 6v6l4 2M21 12a9 9 0 1 1-18 0a9 9 0 0 1 18 0z" />
          </span>
        )}
      </div>
    );
    if (upload.previewKind === "text") {
      return (
        <div key={upload.id} className="msgRow out pendingUploadRow">
          <article
            className={`msgBubble out pendingUploadBubble pendingTextBubble ${isFailed ? "failed" : ""}`}
            aria-label={isFailed ? "Message failed to send" : "Message is sending"}
            onContextMenu={(ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              if (isFailed) {
                openFailedPrompt();
              } else {
                cancelPendingInlineUpload(upload.id);
              }
            }}
          >
            <p className="msgText"><EmojiText text={upload.caption} /></p>
            {meta}
          </article>
          <AvatarNode title={me?.displayName ?? "You"} src={me?.avatarUrl} small />
        </div>
      );
    }
    return (
      <div key={upload.id} className="msgRow out pendingUploadRow">
        <article
          className={`msgBubble out pendingUploadBubble ${isFailed ? "failed" : ""}`}
          aria-label={isFailed ? `${upload.fileName} failed to send` : `${upload.fileName} is uploading`}
          onContextMenu={(ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            if (isFailed) {
              openFailedPrompt();
            } else {
              cancelPendingInlineUpload(upload.id);
            }
          }}
        >
          <div className={`mediaDownloadCard uploading ${isFailed ? "failed" : ""} ${upload.previewKind}`}>
            {upload.previewKind === "image" ? (
              <img
                className="mediaDownloadBlurPreview"
                src={upload.previewUrl}
                alt=""
                draggable={false}
                loading="lazy"
                decoding="async"
              />
            ) : upload.previewKind === "video" ? (
              <video
                className="mediaDownloadBlurPreview"
                src={upload.previewUrl}
                muted
                playsInline
                preload="metadata"
              />
            ) : (
              <div className="pendingUploadFilePreview">
                <span className="pendingUploadFileIcon"><I p="M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM14 3.5V8h4" /></span>
                <strong>{upload.fileName}</strong>
                <small>{formatFileSize(upload.fileSize)}</small>
              </div>
            )}
            <div className="mediaDownloadBackdrop" aria-hidden="true" />
            <button
              type="button"
              className={`mediaDownloadButton uploading ${isFailed ? "failed" : ""}`}
              style={{ ["--download-progress" as "--download-progress"]: `${progress}%` } as CSSProperties}
              onClick={(ev) => {
                ev.preventDefault();
                ev.stopPropagation();
                if (isFailed) {
                  openFailedPrompt();
                } else {
                  cancelPendingInlineUpload(upload.id);
                }
              }}
              title={isFailed ? "Retry upload" : "Cancel upload"}
              aria-label={isFailed ? `Retry upload of ${upload.fileName}` : `Cancel upload of ${upload.fileName}`}
            >
              <span className="mediaDownloadRing" aria-hidden="true" />
              <span className="mediaDownloadIcon">
                <I p={isFailed ? "M12 7v6M12 17h.01" : "M6 6l12 12M18 6L6 18"} />
              </span>
            </button>
            <small className="mediaTransferMeta"><span className="mediaTransferSize" dir="ltr">{formatFileSize(upload.fileSize)}</span><span>{statusLabel}</span></small>
          </div>
          {upload.caption ? <p className="msgMediaCaption"><EmojiText text={upload.caption} /></p> : null}
          {meta}
        </article>
        <AvatarNode title={me?.displayName ?? "You"} src={me?.avatarUrl} small />
      </div>
    );
  }

  function renderFileInlineCard(message: MessageView) {
    const dl = inlineMediaDownloads[message.id];
    const isPartner = !message.isMine;
    const isReady = !isPartner || dl?.status === "ready";
    const isDownloading = dl?.status === "downloading";
    const progress = Math.max(0, Math.min(100, dl?.progress ?? 0));
    const statusLabel = isDownloading
      ? (siteLanguage === "fa" ? `در حال دانلود ${progress}٪` : `Downloading ${progress}%`)
      : dl?.status === "error"
        ? (siteLanguage === "fa" ? "دوباره امتحان کن" : "Retry download")
        : (siteLanguage === "fa" ? "برای دانلود بزن" : "Tap to download");
    const fileName = message.fileName ?? "file";
    const className = `mediaDownloadCard file fileInlineCard ${isReady ? "ready" : "needsDownload"} ${isDownloading ? "downloading" : ""}`;
    const filePreview = (
      <div className="fileMediaPreview">
        <span className="fileMediaIcon" aria-hidden="true">
          <I p="M7 3.5h7l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM14 3.5V8h4" />
        </span>
        <strong>{fileName}</strong>
        {message.fileSize !== undefined ? <span className="mediaTransferSize" dir="ltr">{formatFileSize(message.fileSize)}</span> : null}
      </div>
    );

    if (isReady) {
      return (
        <button
          type="button"
          className={className}
          onClick={() => { void openMediaSafely(message.fileUrl,message.fileName); }}
          title={fileName}
        >
          <div className="mediaDownloadBackdrop" aria-hidden="true" />
          {filePreview}
        </button>
      );
    }

    return (
      <div className={className} title={fileName}>
        <div className="mediaDownloadBackdrop" aria-hidden="true" />
        <button
          type="button"
          className={`mediaDownloadButton fileDownload ${isDownloading ? "downloading" : ""}`}
          style={{ ["--download-progress" as "--download-progress"]: `${progress}%` } as CSSProperties}
          onClick={() => isDownloading ? cancelInlineDownload(message.id) : void downloadInlineMedia(message).catch(() => undefined)}
          title={statusLabel}
          aria-label={isDownloading ? (siteLanguage==='fa'?'لغو دانلود ':'Cancel download ')+fileName : `${statusLabel} ${fileName}`}
        >
          <span className="mediaDownloadRing" aria-hidden="true" />
          <span className="mediaDownloadIcon">
            <I p={isDownloading?"M6 6l12 12M18 6L6 18":"M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"} />
          </span>
        </button>
        <strong className="fileMediaDownloadName">{fileName}</strong>
        <small className="mediaTransferMeta">{message.fileSize !== undefined ? <span className="mediaTransferSize" dir="ltr">{formatFileSize(message.fileSize)}</span> : null}<span>{statusLabel}</span></small>
      </div>
    );
  }

  function getMessageCopyValue(message: MessageView) {
    if(isMusicAttachment(message))return message.fileName?.trim()||"";
    if (message.kind === "image" || message.kind === "voice" || message.kind === "video") return "";
    if (message.kind === "text") return unwrapReplyBody(message.text).trim();
    return (message.text ?? message.fileName ?? message.fileUrl ?? "").trim();
  }

  function renderMessageQuickActions(message: MessageView) {
    const canCopy = getMessageCopyValue(message).length > 0;
    const canDownload = Boolean(message.fileUrl)&&message.kind!=="voice";
    if (!canCopy && !canDownload) return null;
    return (
      <div className="msgQuickActions" aria-label="Message actions">
        {canDownload ? (
          <button
            type="button"
            className="msgQuickAction"
            title={uiLabel("Download",siteLanguage==="fa")}
            aria-label={siteLanguage==="fa"?"دانلود پیوست پیام":"Download message attachment"}
            onClick={(ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              openMessageContextAction("download", message.id).catch(() => undefined);
            }}
          >
            <I p="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14" />
          </button>
        ) : null}
        {canCopy ? (
          <button
            type="button"
            className={`msgQuickAction messageCopyAction ${copiedMessageKey===message.id?"copied":""}`}
            title={copiedMessageKey===message.id?(siteLanguage==='fa'?'کپی شد':'Copied'):uiLabel("Copy",siteLanguage==="fa")}
            aria-label={copiedMessageKey===message.id?(siteLanguage==='fa'?'کپی شد':'Copied'):(siteLanguage==="fa"?"کپی پیام":"Copy message")}
            onClick={(ev) => {
              ev.preventDefault();
              ev.stopPropagation();
              openMessageContextAction("copy", message.id).catch(() => undefined);
            }}
          >
            <I p="M9 9h11v12H9zM4 4h11v2H6v9H4z" />
          </button>
        ) : null}
      </div>
    );
  }

  if (!authReady) {
    return (
      <main className="authWrap" data-theme-scope="welcome" data-color-theme="amethyst">
        <div className="authCard" role="status">
          {authBootError ? <>
            <p>{siteLanguage === "fa" ? "ارتباط با کپ‌تاک برقرار نشد. دوباره تلاش کن." : "Could not connect to ChatBox. Please try again."}</p>
            <button className="primaryBtn" onClick={() => setAuthBootAttempt(value => value + 1)}>{siteLanguage === "fa" ? "تلاش دوباره" : "Try again"}</button>
          </> : tx("loading")}
        </div>
      </main>
    );
  }

  if(me?.identity?.requiresEmail&&!me.identity.nationalMode)return <main className="authWrap" data-theme-scope="welcome" data-color-theme="amethyst">
      <IdentityExperience user={me} fa={siteLanguage==='fa'} onComplete={()=>void loadMe()} onTrusted={value=>{setLoginChallenge({...value,username:value.username||u});setLoginCode('');setAuthNotice('Approval code sent to your trusted CupTalk session.');}}/></main>;

  if (!me) {
    return (
      <main className="authWrap" data-theme-scope="welcome" data-color-theme="amethyst" dir={siteLanguage === "fa" ? "rtl" : "ltr"}>
        
      <IdentityExperience user={me} fa={siteLanguage==='fa'} onComplete={()=>void loadMe()} onTrusted={value=>{setLoginChallenge({...value,username:value.username||u});setLoginCode('');setAuthNotice('Approval code sent to your trusted CupTalk session.');}}/>
  <TermsGate/><ExportPermissionGate/><AuthAtmosphere intro={false} reduced={false}/>
        <form className={`authCard authCardAnimated ${loginChallenge?"authCodeChallenge":""}`} onSubmit={loginChallenge ? verifyLoginCode : auth}>
          <div className="authBrandRow">
            <div className="authBrandIcon"><DrawnBrandMark/></div>
            <div className="authBrandCopy" dir={siteLanguage === "fa" ? "rtl" : "ltr"}>
              <h1>{loginChallenge ? tx("enterApprovalCode") : mode === "login" ? (siteLanguage === "fa" ? <>به <bdi dir="ltr">CupTalk</bdi> خوش اومدی</> : <>Welcome to <bdi dir="ltr">CupTalk</bdi></>) : tx("createAccount")}</h1>
              <p>{loginChallenge ? tx("approvalHelp") : (siteLanguage==='fa'?(mode==='register'?'یوزرنیم، ایمیل و رمزت رو وارد کن':'با ایمیل یا یوزرنیم و رمز وارد شو'):(mode==='register'?'Enter your username, email and password':'Sign in with email or username and password'))}</p>
            </div>
            {renderLanguageControl("authLanguageInline")}
          </div>
          {loginChallenge ? (
            <>
              <div className="authChallengeMeta">
                <span>{tx("signingInAs")}</span>
                <strong>{loginChallenge.username.startsWith("@") ? loginChallenge.username : `@${loginChallenge.username}`}</strong>
              </div>
              <label>
                {tx("approvalCode")}
                <VerificationCodeInput value={loginCode} onChange={setLoginCode} fa={siteLanguage==='fa'} disabled={busy} label={tx("approvalCode")}/>
              </label>
              <div className={`authChallengeTimer ${loginChallengeExpired ? "expired" : ""}`}>
                {loginChallengeExpired ? tx("codeExpired") : tx("codeExpiresIn", { seconds: loginChallengeSecondsLeft })}
              </div>
            </>
          ) : (
            <>
              <label>
                {mode==='login'?(siteLanguage==='fa'?'ایمیل یا یوزرنیم':'Email or username'):tx("username")}
                <input dir="ltr" spellCheck={false} autoCapitalize="none" value={u} onChange={(e) => setU(e.target.value)} placeholder={tx("username")} autoComplete="username" required />
              </label>
              {mode==='register'&&<label>{siteLanguage==='fa'?'ایمیل':'Email'}<input type="email" dir="ltr" autoComplete="email" required maxLength={254} value={registrationEmail} onChange={e=>setRegistrationEmail(e.target.value)}/></label>}
              {mode === "register" ? (
                <label>
                  {tx("name")}
                  <input value={n} onChange={(e) => setN(e.target.value)} placeholder={tx("displayName")} autoComplete="name" />
                </label>
              ) : null}
              <label>
                {tx("password")}
                <input dir="ltr" autoComplete={mode === "register" ? "new-password" : "current-password"} type="password" value={p} onChange={(e) => setP(e.target.value)} placeholder="******" required />
              </label>
            </>
          )}
          {!loginChallenge&&<><GoogleContinue fa={siteLanguage==='fa'}/>{mode==='login'&&<PasswordRecoveryButton fa={siteLanguage==='fa'}/>}</>}
          {authNotice ? <div className="authNotice">{authNotice}</div> : null}
          {aerr ? <div className="authErr">{aerr}</div> : null}{supportAvailable&&<a className="secondaryBtn authSupportLink" href="/support">{siteLanguage==='fa'?'حسابت بی‌دلیل مسدود شده؟ ارتباط با پشتیبانی':'Appeal this suspension · Contact support'}</a>}
          {loginChallenge ? (
            <>
              <button className="primaryBtn" type="submit" disabled={busy || loginCode.length !== 6 || loginChallengeExpired}>
                {busy ? tx("checking") : tx("verifySignIn")}
              </button>
              <button type="button" className="secondaryBtn authResendBtn" disabled={busy || !loginResendAvailable} onClick={() => resendLoginCode().catch(() => undefined)}>
                {loginResendAvailable ? tx("resendCode") : tx("resendCodeIn", { seconds: loginResendSecondsLeft })}
              </button>
              <button
                type="button"
                className="secondaryBtn"
                onClick={() => {
                  setLoginChallenge(null);
                  setLoginCode("");
                  setAerr("");
                  setAuthNotice("");
                }}
              >
                {tx("useAnotherAccount")}
              </button>
            </>
          ) : (
            <>
              <button className="primaryBtn" type="submit" disabled={busy}>{busy ? tx("pleaseWait") : mode === "login" ? tx("signIn") : tx("register")}</button>
              <button type="button" className="secondaryBtn" onClick={() => switchAuthMode(mode === "login" ? "register" : "login")}>
                {mode === "login" ? tx("needAccount") : tx("haveAccount")}
              </button>
            </>
          )}
        </form>
      </main>
    );
  }

  return (
    <main
      className="tgShell"
      data-user-id={me.id}
      data-render-quality={renderQuality}
      data-quality-preference={adaptiveQuality.preference}
      data-wallpaper={wallpaper.value}
      style={wallpaper.style}
      data-color-theme={colorTheme}
      data-site-language={siteLanguage}
      data-workspace-page={workspacePage}
      data-chat-list-open={mobileSide ? "true" : "false"}
      onCopy={event => { if (event.defaultPrevented) return; const selection = window.getSelection(); if (!selection?.rangeCount) return; const fragment = selection.getRangeAt(0).cloneContents(); if (fragment.querySelector("img[data-emoji]")) { event.preventDefault(); event.clipboardData.setData("text/plain", readEmojiDOM(fragment)); } }}
    >
      <AppDownload userId={me.id} fa={siteLanguage === "fa"}/>
      <IdentityExperience user={me} fa={siteLanguage==='fa'} onComplete={()=>void loadMe()} onTrusted={value=>{setLoginChallenge({...value,username:value.username||u});setLoginCode('');setAuthNotice('Approval code sent to your trusted CupTalk session.');}}/>
      {!nativeConfig()&&me.identity?.adminDelegated&&<form className="adminDelegationBanner" method="post" action="/admin/api/impersonate"><strong>{siteLanguage==='fa'?'ورود مدیریتی به حساب کاربر':'Admin account access'}</strong><input type="hidden" name="stop" value="1"/><button type="submit">{siteLanguage==='fa'?'پایان و بازگشت به پنل':'End and return to admin'}</button></form>}
      {reportTarget&&<ReportUserDialog target={reportTarget} fa={siteLanguage === "fa"} theme={colorTheme} quality={renderQuality} onClose={()=>setReportTarget(null)}/>}
      {sessionReportPrompt&&<SessionReportDialog fa={siteLanguage==='fa'} theme={colorTheme} quality={renderQuality} busy={securityBusy} canReport={Boolean(securitySessions.find(s=>s.id===sessionReportPrompt)?.canReport)} mode={sessionReportMode} rememberChoice={rememberSessionReportChoice} onRememberChange={setRememberSessionReportChoice} onClose={closeSessionReportPrompt} onChoose={chooseSessionReportAction}/>}
      <PortraitChatGuard active={workspacePage === "chats" && Boolean(cid) && !mobileSide} fa={siteLanguage === "fa"} onLeave={()=>{setMobileSide(true);setCid("");}}/>
      <nav className="tgAppRail" aria-label="Primary navigation">
        <button className="tgRailBrand" type="button" aria-label={nativeOffline?(siteLanguage==='fa'?'اتصال اینترنت قطع است':'Internet connection unavailable'):'CupTalk'} onClick={() => nativeConfig()?navigateWorkspace("chats"):openAppDownload()}>
          {nativeOffline?<svg className="nativeOfflineIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={siteLanguage==='fa'?'آفلاین':'Offline'}><path d="m3 3 18 18M2 8.8a16 16 0 0 1 2.9-1.9M8 5.4a16 16 0 0 1 14 3.4M5 12a11 11 0 0 1 3-1.7M12 9.5a11 11 0 0 1 7 2.5M8 15.2a6 6 0 0 1 8 0M12 19h.01"/></svg>:<BrandMark crisp={true} original={colorTheme === "amethyst"&&themeEdition.edition==='classic'} colors={colorTheme==='experimental'?[experimentalTheme.theme.colors.primary,experimentalTheme.theme.colors.secondary]:colorTheme === "black_glass" ? ["#AEBFD4", "#FFFFFF"] : (colorThemeOptions.find(theme => theme.id === colorTheme)?.colors ?? colorThemeOptions[0].colors)} />}
        </button>
        <div className="tgRailPrimary">
          <button type="button" className={workspacePage === "chats" ? "active" : ""} aria-current={workspacePage === "chats" ? "page" : undefined} aria-label={siteLanguage === "fa" ? "چت‌ها" : "Chats"} title={siteLanguage === "fa" ? "چت‌ها" : "Chats"} onClick={() => navigateWorkspace("chats")}>
            <RailIcon name="chats" />
            <span className="tgRailLabel">{siteLanguage === "fa" ? "چت‌ها" : "Chats"}</span>
          </button>
          <button type="button" className={workspacePage === "search" ? "active" : ""} aria-current={workspacePage === "search" ? "page" : undefined} aria-label={(siteLanguage === "fa" ? "جست‌وجو" : "Search")} title={(siteLanguage === "fa" ? "جست‌وجو" : "Search")} onClick={() => navigateWorkspace("search")}>
            <RailIcon name="search" />
            <span className="tgRailLabel">{(siteLanguage === "fa" ? "جست‌وجو" : "Search")}</span>
          </button>
          <button type="button" className={workspacePage === "friends" || workspacePage === "requests" ? "active" : ""} aria-current={workspacePage === "friends" || workspacePage === "requests" ? "page" : undefined} aria-label={tx("friends")} title={tx("friends")} onClick={() => navigateWorkspace("friends")}>
            <RailIcon name="users" />
            <span className="tgRailLabel">{tx("friends")}</span>
          </button>
          <button type="button" className={workspacePage === "channels" ? "active" : ""} aria-current={workspacePage === "channels" ? "page" : undefined} aria-label={(siteLanguage === "fa" ? "کانال‌ها" : "Channels")} title={(siteLanguage === "fa" ? "کانال‌ها" : "Channels")} onClick={() => navigateWorkspace("channels")}>
            <RailIcon name="channel" />
            <span className="tgRailLabel">{(siteLanguage === "fa" ? "کانال‌ها" : "Channels")}</span>
          </button>
          <button type="button" className={settingsPageOpen && !settingsOpen ? "active" : ""} aria-current={settingsPageOpen && !settingsOpen ? "page" : undefined} aria-label={tx("settings")} title={tx("settings")} onClick={() => navigateWorkspace("settings")}>
            <RailIcon name="settings" />
            <span className="tgRailLabel">{tx("settings")}</span>{pendingLoginCodeAlerts.length + unreadInformationAlertCount > 0 ? <span className="railNotification" aria-label={siteLanguage === "fa" ? `${pendingLoginCodeAlerts.length + unreadInformationAlertCount} اعلان امنیتی تازه` : `${pendingLoginCodeAlerts.length + unreadInformationAlertCount} security notifications`} /> : null}
          </button>
          <button type="button" className={`mobileProfileNav ${myAccountOpen ? "active" : ""}`} aria-current={myAccountOpen ? "page" : undefined} aria-label={siteLanguage === "fa" ? "حساب" : "Account"} onClick={() => navigateWorkspace("profile")}><UiIcon name="user" /><span className="tgRailLabel">{siteLanguage === "fa" ? "حساب" : "Account"}</span></button>
        </div>
        <div className="tgRailFooter">
          <button type="button" aria-label={tx("savedMessages")} title={tx("savedMessages")} onClick={() => { const id = getSavedMessagesChatId(); if (id) switchChatWithAnim(id); }}><RailIcon name="bookmark" /></button>
          <button type="button" className={`tgRailAvatar ${myAccountOpen ? "active" : ""}`} aria-current={myAccountOpen ? "page" : undefined} aria-label={siteLanguage === "fa" ? "حساب" : "Account"} title={siteLanguage === "fa" ? "حساب" : "Account"} onClick={() => navigateWorkspace("profile")}>
            <AvatarNode title={me.displayName} src={me.avatarUrl} small />
          </button>
          <button type="button" className="danger" aria-label={tx("logout")} title={tx("logout")} onClick={requestLogout}>
            <RailIcon name="logout" />
          </button>
        </div>
      </nav>
      <KeyboardViewport/>
      {sharedMediaView&&<SharedMediaGallery key={sharedMediaView.chatId+String(sharedMediaView.search)} search={sharedMediaView.search} userId={me?.id} quality={renderQuality} onDownload={message=>void downloadMessageGroup([message])} motion={renderQuality!=="low"} chatId={sharedMediaView.chatId} initial={sharedMediaView.kind} fa={siteLanguage==='fa'} onClose={()=>setSharedMediaView(null)} onOpen={message=>{setSharedMediaView(null);closePeerProfilePanel();if(message.kind==='image'||message.kind==='video')void openImageViewer(message);else void openMediaSafely(message.fileUrl,message.fileName);}} onJump={message=>{setSharedMediaView(null);closePeerProfilePanel();openNotificationMessage(message.chatId,message.id);}}/>}
      <QualityGuidance model={adaptiveQuality} fa={siteLanguage === "fa"} />
      {me&&<NetworkNotice key={`network-notice:${me.id}`} userId={me.id} fa={siteLanguage==='fa'}/>}{logoutConfirm&&<div className="logoutConfirmBackdrop" role="presentation" onClick={()=>setLogoutConfirm(false)}><section className="logoutConfirmPanel" role="alertdialog" aria-modal="true" aria-labelledby="logout-confirm-title" dir={siteLanguage==='fa'?'rtl':'ltr'} onClick={e=>e.stopPropagation()}><span className="logoutConfirmIcon"><UiIcon name="logout"/></span><h3 id="logout-confirm-title">{siteLanguage==='fa'?'از حساب خارج می‌شوید؟':'Sign out of CupTalk?'}</h3><p>{siteLanguage==='fa'?'برای ورود دوباره به اطلاعات ورود حسابتان نیاز دارید.':'You will need your sign-in details to return.'}</p><footer><button autoFocus className="secondaryBtn" onClick={()=>setLogoutConfirm(false)}>{siteLanguage==='fa'?'انصراف':'Cancel'}</button><button className="dangerBtn" onClick={()=>void logout()}>{siteLanguage==='fa'?'خروج از حساب':'Sign out'}</button></footer></section></div>}
      <TermsGate/><ExportPermissionGate/><DownloadTray onRetry={async files=>{try{exportQueue?.enqueue(await prepareExportFiles(files));}catch(e){if(!(e instanceof DOMException&&e.name==='AbortError'))setCerr(e instanceof Error?e.message:'Could not choose destination.');}}} queue={exportQueue} fa={siteLanguage==='fa'}/>
      <NotificationCenter key={me.id} userId={me.id} fa={siteLanguage === 'fa'} activeChatId={workspacePage === 'chats'&&(!isMobileViewport||!mobileSide) ? cid : undefined} mutedChatIds={chats.filter(c=>isChatMuted(c.mutedUntil,clockNow)).map(c=>c.id)} onMessage={openNotificationMessage} onFriend={respondFriendRequest} onError={setCerr} />
      <aside style={{display:workspacePage==='chats'?undefined:'none'}} className={`tgSidebar ${mobileSide ? "open" : ""} ${emojiOpen && !isMobileViewport ? "showEmojiLibrary" : ""}`}>
        {emojiOpen && !isMobileViewport && <div className="desktopEmojiSlot"><EmojiPicker fa={siteLanguage === "fa"} onSelect={e=>{if(reactionPickerTarget){void reactToMessage(reactionPickerTarget,e).catch(()=>undefined);setReactionPickerTarget(null);setEmojiOpen(false);}else textAreaRef.current?.insert(e);}} onClose={()=>{setReactionPickerTarget(null);setEmojiOpen(false);}} /></div>}
        <div className="chatSidebarContents">
        {!settingsPageOpen ? (
          <div className="tgSideTop">
            <div className="tgSearch">
              <I p="M16 16l4.5 4.5M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type @username, #channel, or paste a link" aria-label="Search chats, users, or channels" />
            </div>
            {!nativeConfig()&&<button type="button" className="mobileAppDownload" onClick={openAppDownload} aria-label={siteLanguage==='fa'?'دانلود اپ کپ‌تاک':'Download CupTalk'}><BrandMark original colors={["#16cfea","#b744e5"]}/></button>}
            <span id="notification-bell-slot" />
          </div>
        ) : null}

        {isUserDiscoveryQuery(q) ? (
          <div className="searchResultBox">
            {searching ? <p>Searching...</p> : null}
            {channelResults.map((channel) => (
              <button key={channel.id} className="channelSearchResult" onClick={() => {
                if (channel.isMember) {
                  switchChatWithAnim(channel.id);
                  setQ("");
                  return;
                }
                setChannelPreview(channel);
                setChannelPreviewToken("");
                setChannelPreviewOpen(true);
              }}>
                <AvatarNode title={channel.title} src={channel.avatarUrl} small />
                <div className="resMeta">
                  <strong>{channel.title}</strong>
                  <small>{channel.channelId ? `#${channel.channelId}` : "Private channel"} - {channel.memberCount} members</small>
                </div>
                <em>{channel.isMember ? "Open" : "Join"}</em>
              </button>
            ))}
            {users.map((x) => (
              <button key={x.id} onClick={() => isUserDiscoveryQuery(q) && !q.trim().startsWith("@") ? openUserProfilePreview(x) : openUser(x.username, x)}>
                <AvatarNodeWithStatus title={x.username} src={x.avatarUrl} small status={getPresenceRingState(x.id)} />
                <div className="resMeta">
                  <strong>{x.username}</strong>
                  {x.displayName && x.displayName !== x.username ? <small>{x.displayName}</small> : null}
                </div>
              </button>
            ))}
            {!searching && users.length === 0 && channelResults.length === 0 ? <p>{tx("noExactMatch")}</p> : null}
          </div>
        ) : null}

        {!settingsPageOpen ? (
        <div className="tgChatList" aria-label={archiveOpen?'Archived chats':'Chats'} onTouchStart={e=>{archivePull.current=canBrowseArchive&&e.currentTarget.scrollTop<=0?e.touches[0].clientY:null;}} onTouchEnd={e=>{if(archivePull.current!==null&&e.changedTouches[0].clientY-archivePull.current>64)setArchiveRevealed(true);archivePull.current=null;}}>
          {canBrowseArchive&&(archiveOpen?<button className="archiveBack secondaryBtn" onClick={()=>{setArchiveOpen(false);setArchiveRevealed(false);}}><UiIcon name="back"/>{siteLanguage==='fa'?'برگشت به گفت‌وگوها':'Back to chats'}</button>:<details className={`archiveAccess ${archiveRevealed?'revealed':''}`}><summary aria-label={siteLanguage==='fa'?'گزینه‌های فهرست':'Chat list options'}>⋯ <Chevron/></summary><button className="secondaryBtn" onClick={()=>{setArchiveOpen(true);setCid('');setMsgs([]);}}>{siteLanguage==='fa'?'گفت‌وگوهای آرشیوشده':'Archived chats'}</button></details>)}
          {canBrowseArchive&&!archiveOpen&&archiveRevealed&&<button className="archiveBack secondaryBtn" onClick={()=>{setArchiveOpen(true);setCid('');setMsgs([]);}}>{siteLanguage==='fa'?'بازکردن آرشیو':'Open archive'}</button>}
            {pinnedShownCount > 0 ? <div className="chatListSectionLabel">Pinned</div> : null}
            {shownChats.map((c, index) => {
              const isPinned = pinnedChatIds.includes(c.id);
              const unreadCount = c.unreadCount ?? 0;
              const showRegularLabel = c.kind!=="channel" && pinnedShownCount > 0 && !isPinned && (index === 0 || pinnedChatIds.includes(shownChats[index - 1].id));
              return (
                <div key={c.id} className="chatListRowBlock">
                  {c.kind==='channel'&&(index===0||shownChats[index-1].kind!=='channel')&&<div className="chatChannelsDivider"><span>{siteLanguage==='fa'?'کانال‌ها':'Channels'}</span></div>}
                  {showRegularLabel ? <div className="chatListSectionLabel">Chats</div> : null}
                  <button
                    className={`tgChatRow ${c.id === cid ? "active" : ""} ${contactFlashChatId === c.id ? "clickFx" : ""} ${isPinned ? "pinned" : ""} ${unreadCount > 0 ? "unread" : ""}`}
                    aria-current={c.id === cid ? "true" : undefined}
                    onContextMenu={(ev) => {
                      ev.preventDefault();
                      ev.stopPropagation();
                      setMessageMenu(null);
                      setChatCtxMenu({ x: ev.clientX, y: ev.clientY, chatId: c.id });
                    }}
                    onClick={() => {
                      setWorkspacePage("chats");
                      triggerContactClickFx(c.id);
                      if (c.id === cid) {
                        loadMsgs("latest").catch(() => undefined);
                        setMobileSide(false);
                        return;
                      }
                      switchChatWithAnim(c.id);
                    }}
                  >
                    <ChatRowContents
                      avatar={<AvatarNodeWithStatus title={c.title} src={c.kind==="group"?groupAvatarSource(c.id,c.avatarUrl):c.avatarUrl}
                        status={c.kind === "direct" && c.peerUserId ? getPresenceRingState(c.peerUserId) : "none"} />}
                      friend={c.kind==='direct'&&!c.isSavedMessages&&!!c.isFriend} online={!['offline','none'].includes(getPresenceRingState(c.peerUserId))} premium={!c.isSavedMessages&&c.peerPremium} title={displayChatTitle(c.title)} preview={displayChatPreview(c.lastMessagePreview)}
                      time={sd(c.lastMessageAt)} pinned={isPinned} unread={unreadCount} muted={isChatMuted(c.mutedUntil,clockNow)} draft={composerDraft.drafts[c.id]} fa={siteLanguage==='fa'}
                    />
                  </button>
                  {c.isSavedMessages&&me.chatModeration&&<AdminSupportInbox chats={chats} fa={siteLanguage==='fa'} onOpen={id=>{setWorkspacePage('chats');switchChatWithAnim(id);}}/>}
                  {c.isSavedMessages&&me.chatModeration&&<BanSupportInbox fa={siteLanguage==='fa'} theme={colorTheme}/>}
                </div>
              );
            })}
            {shownChats.length === 0 ? (
              <div className="chatListEmpty" role="status">
                <strong>{chatFilterActive ? "No chats found" : "No chats yet"}</strong>
                <span>{chatFilterActive ? "Try a different name or message preview." : "Start a new message from the compose button."}</span>
              </div>
            ) : null}
        </div>
        ) : null}

        {!settingsPageOpen ? (
        <button type="button" className={`newFab ${quickOpen ? "open" : ""}`} aria-label={siteLanguage === "fa" ? "ایجاد گفتگو" : "Create conversation"} aria-expanded={quickOpen} aria-controls="create-conversation-menu" onClick={() => setQuickOpen(v => !v)}>
          <I p="M12 5v14M5 12h14" />
        </button>
        ) : null}
        {!settingsPageOpen && quickMenuVisible ? (
          <div id="create-conversation-menu" className={`newFabMenu ${quickMenuClosing ? "closing" : ""}`}>
            <button onClick={openCreateChannelModal}><I p="M5 8h14M5 16h14M10 4L8 20M16 4l-2 16" /><span>{tx("newChannel")}</span></button>
            <button onClick={openCreateGroupModal}><I p="M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M17 8v8M13 12h8" /><span>{tx("newGroup")}</span></button>
            <button onClick={() => { navigateWorkspace("search"); setQ("@"); }}><I p="M4 16v4h4L20 8l-4-4L4 16z" /><span>{tx("newMessage")}</span></button>
          </div>
        ) : null}














        </div>
      </aside>

      <section className={`tgMain ${!["chats"].includes(workspacePage) ? "sectionMain" : ""}`} {...workspacePointerEffects} onClick={() => {  setAppSettingsOpen(false); }}>
        {privacyOpen ? (
        <section className="workspacePanel" aria-label="Privacy and security">
          <div className="appSettingsSheet" onClick={(e) => e.stopPropagation()}>
            <header>
              <button className="iconCircle" onClick={() => { setPrivacyDropdownOpen(null); if (privacySection === "main") { closePrivacyPrompt(); } else { setPrivacySection("main"); setTrustedUsersInput(""); setTrustedUsersError(""); } }}><I p="M14.5 5l-7 7 7 7" /></button>
              <h3><IconLabel icon="shield">{tx("privacySecurity")}</IconLabel></h3>
              <span className="iconCircle ghost" aria-hidden="true" />
            </header>
            <div className="appSettingsList">
              {!canManageSecurity&&<p role="alert" className="securityAccessWarning">{sessionLockMessage}</p>}
              {true ? (
                <>
                  <div className="settingsSectionIntro">
                    <span>{tx("controlCenter")}</span>
                    <strong>{tx("privacyIntroTitle")}</strong>
                    <small>{tx("privacyIntroSub")}</small>
                  </div>
                  <div className="privacyCompactGrid">
                  {renderPrivacySelect(
                    "groupInvites",
                    tx("groupInvites"),
                    privacyDraft.groupInvites,
                    [
                      { value: "everyone", label: tx("everyone") },
                      { value: "friends", label: tx("friendsOnly") },
                      { value: "nobody", label: tx("nobody") }
                    ],
                    (next) => setPrivacyDraft((p) => ({ ...p, groupInvites: next as PrivacySettings["groupInvites"] }))
                  )}
                  {renderPrivacySelect(
                    "messageForwarding",
                    tx("messageForwarding"),
                    privacyDraft.messageForwarding,
                    [
                      { value: "everyone", label: tx("everyone") },
                      { value: "friends", label: tx("friendsOnly") },
                      { value: "nobody", label: tx("nobody") }
                    ],
                    (next) => setPrivacyDraft((p) => ({ ...p, messageForwarding: next as PrivacySettings["messageForwarding"] }))
                  )}
                  {renderPrivacySelect(
                    "onlineStatusVisibility",
                    tx("onlineStatus"),
                    privacyDraft.onlineStatusVisibility,
                    [
                      { value: "everyone", label: tx("everyone") },
                      { value: "friends", label: tx("friendsOnly") },
                      { value: "selected", label: tx("selectedUsers") }
                    ],
                    (next) => setPrivacyDraft((p) => ({ ...p, onlineStatusVisibility: next as PrivacySettings["onlineStatusVisibility"] }))
                  )}
                  {privacyDraft.onlineStatusVisibility === "selected" ? <p className="groupHint privacyTrustedHint">{tx("onlineStatusTrustedHint")}</p> : null}
                  {renderPrivacySelect(
                    "profileVisibility",
                    me.profileLocked?(siteLanguage==='fa'?'نمایش پروفایل · قفل مدیریت':'Profile visibility · locked by admin'):tx("profileVisibility"),
                    me.profileLocked?"nobody":privacyDraft.profileVisibility,
                    [
                      { value: "everyone", label: tx("everyone") },
                      { value: "friends", label: tx("friendsOnly") },
                      { value: "selected", label: tx("selectedUsers") },
                      {value:"nobody",label:siteLanguage==='fa'?'هیچ‌کس':'Nobody'}
                    ],
                    (next) => setPrivacyDraft((p) => ({ ...p, profileVisibility: next as PrivacySettings["profileVisibility"] }))
                  )}
                  {privacyDraft.profileVisibility === "selected" ? <p className="groupHint privacyTrustedHint">{tx("profileVisibilityTrustedHint")}</p> : null}
                  <details className="loginVerificationSettings"><summary><span className="loginVerificationIcon"><UiIcon name="shield"/></span><span className="loginVerificationHeading"><strong>{tx("newLoginVerification")}</strong><small>{siteLanguage==='fa'?'ورود از دستگاه تازه را چطور تأیید کنیم؟':'Choose how sign-ins from new devices are verified.'}</small></span></summary><div className="loginVerificationBody">
                  <fieldset className="nationalLoginSettings">
                  {renderPrivacySelect(
                    "newLoginVerificationMode",
                    siteLanguage==='fa'?'نحوهٔ تأیید ورود':'Sign-in approval', 
                    privacyDraft.newLoginVerificationMode,
                    [
                      { value: "allow_ask_trusted", label: tx("allowAskTrusted") },
                      { value: "block_until_approved", label: tx("blockUntilApproved") },
                      { value: "allow_alert_only", label: tx("allowAlertOnly") }
                    ],
                    (next) => setPrivacyDraft((p) => ({ ...p, newLoginVerificationMode: next as NewLoginVerificationMode }))
                  )}</fieldset>
                  <EmailSecuritySettings user={me} fa={siteLanguage==='fa'} onUpdated={()=>void loadMe()}/>
                  </div></details>
                  </div>
                  <div className="privacyActionGrid">
                  <button
                    type="button"
                    className="privacyNavBtn settingsTiltBtn"
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => setPrivacySection("trusted-users")}
                  >
                    <span className="settingsPageIcon"><I p="M16 11a3 3 0 1 0-2.9-3.7M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM2.5 20a5.5 5.5 0 0 1 11 0M13.5 19.5a4.8 4.8 0 0 1 8 0" /></span>
                    <span className="settingsPageCopy">
                      <strong>{tx("trustedUsers")}</strong>
                      <small>{tx("trustedUsersSub")}</small>
                    </span>
                    <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
                  </button>
                  <button
                    type="button"
                    className="privacyNavBtn settingsTiltBtn"
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => setPrivacySection("sessions")}
                  >
                    <span className="settingsPageIcon"><I p="M5 7h14M7 11h10M9 15h6M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" /></span>
                    <span className="settingsPageCopy">
                      <strong>{tx("activeSessions")}</strong>
                      <small>{tx("activeSessionsSub")}</small>
                    </span>
                    <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
                  </button>
              <button type="button" className="privacyNavBtn settingsTiltBtn" onClick={()=>setPrivacySection('reported-devices')}><span className="settingsPageIcon"><UiIcon name="flag"/></span><span className="settingsPageCopy"><strong>{siteLanguage==='fa'?'دستگاه‌های گزارش‌شده':'Reported devices'}</strong><small>{siteLanguage==='fa'?'برداشتن گزارش و اجازهٔ ورود دوباره به حسابت':'Review blocks and restore access to your account'}</small></span></button>
                  <button
                    type="button"
                    className="privacyNavBtn settingsTiltBtn"
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => setPrivacySection("password")}
                  >
                    <span className="settingsPageIcon"><I p="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v10H6V11zM12 15v2" /></span>
                    <span className="settingsPageCopy">
                      <strong>{tx("changePassword")}</strong>
                      <small>{tx("changePasswordSub")}</small>
                    </span>
                    <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
                  </button>
                  <button
                    type="button"
                    className="privacyNavBtn settingsTiltBtn"
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => setPrivacySection("alerts")}
                  >
                    <span className="settingsPageIcon"><I p="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></span>
                    <span className="settingsPageCopy">
                      <strong>{tx("newLoginAlerts")}</strong>
                      <small>{tx("newLoginAlertsSub")}</small>
                    </span>
                    <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
                  </button>
                  <button type="button" className="privacyNavBtn settingsTiltBtn" onClick={() => { setPrivacySection("blocked-users"); loadBlockedUsers().catch(() => undefined); }}>
                    <span className="settingsPageIcon"><I p="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM6 6l12 12" /></span>
                    <span className="settingsPageCopy"><strong>{siteLanguage === "fa" ? "کاربران مسدودشده" : "Blocked users"}</strong><small>{siteLanguage === "fa" ? "مشاهده و مدیریت فهرست مسدودی" : "Review and manage your block list"}</small></span>
                    <span className="settingsPageArrow">{blockedUsers.length}</span>
                  </button>
                  <button
                    type="button"
                    className={`privacyNavBtn deleteAccountNavBtn settingsTiltBtn ${accountDeletionPending ? "pending" : ""}`}
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => {
                      if (accountDeletionPending) {
                        cancelDeleteAccount().catch(() => undefined);
                        return;
                      }
                      setDeleteAccountConfirm({ step: 1 });
                    }}
                    disabled={deleteAccountBusy||!canManageSecurity}
                  >
                    <span className="settingsPageIcon danger"><I p="M8 9h8M10 9v8M14 9v8M5 6h14M9 6l1-2h4l1 2M7 6l1 15h8l1-15" /></span>
                    <span className="settingsPageCopy">
                      <strong>{accountDeletionPending ? tx("cancelAccountDeletion") : tx("deleteAccount")}</strong>
                      <small>{accountDeletionPending ? tx("scheduledDeletionIn", { time: accountDeletionCountdown }) : tx("deleteAccountSub")}</small>
                    </span>
                    <span className="settingsPageArrow"><I p={accountDeletionPending ? "M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5" : "M9 6l6 6-6 6"} /></span>
                  </button>
                  </div>
                  <div className="privacySaveRow">
                    <button type="button" className={`primaryBtn privacySaveBtn ${privacySavedFlash ? "savedFlash" : ""}`} disabled={savingPrivacy||!canManageSecurity} onClick={() => savePrivacySettings().catch(() => undefined)}>
                      <I p="M4 12l5 5L20 6" />
                      <span>{savingPrivacy ? tx("saving") : tx("save")}</span>
                    </button>
                  </div>
                </>
              ) : null}
              {privacySection === "blocked-users" ? (
                <FloatingSettingsPanel title={(siteLanguage === "fa" ? "کاربران مسدودشده" : "Blocked users")} fa={siteLanguage === "fa"} onClose={() => setPrivacySection("main")}>
                <div className="settingsBlock">

                  {blockedUsers.length === 0 ? <p className="settingsEmptyState">{siteLanguage === "fa" ? "کاربر مسدودشده‌ای نداری." : "You have not blocked anyone."}</p> : null}
                  {blockedUsers.map(user => (
                    <div className="friendListRow" key={user.id}>
                      <span className="friendListPerson"><AvatarNode title={user.displayName} src={user.avatarUrl} small /><span><strong>{user.displayName}</strong><small>{user.username}</small></span></span>
                      <button type="button" disabled={Boolean(unblockingUserId)} onClick={async () => {
                        setUnblockingUserId(user.id);
                        try { await updateCurrentPeerBlock("unblock", user.username); } finally { setUnblockingUserId(""); }
                      }}>{siteLanguage === "fa" ? "رفع مسدودی" : "Unblock"}</button>
                    </div>
                  ))}
                </div>
                </FloatingSettingsPanel>
              ) : null}
              {privacySection === "trusted-users" ? (
                <FloatingSettingsPanel title={tx("trustedUsers")} fa={siteLanguage === "fa"} onClose={() => setPrivacySection("main")}>
                <div className="settingsBlock">
                  {!canManageSecurity&&<p className="securityAccessWarning" role="alert">{sessionLockMessage}</p>}
                  <div className="trustedUsersEntry">
                    <label htmlFor="trusted-user-identifier" className="trustedUsersLabel"><span aria-hidden="true">@</span>{tx("addTrustedUser")}</label>
                    <div className="trustedUsersInputRow">
                      <input id="trusted-user-identifier" dir="auto" autoComplete="off" disabled={!canManageSecurity} value={trustedUsersInput}
                        onChange={event=>setTrustedUsersInput(event.target.value)}
                        onKeyDown={event=>{if(event.key==='Enter'){event.preventDefault();void addTrustedUser().catch(()=>undefined);}}}
                        placeholder={siteLanguage==='fa'?'نام کاربری یا لینک پروفایل':'Username or profile link'}/>
                      <button type="button" className="secondaryBtn" disabled={!canManageSecurity} onClick={()=>void addTrustedUser().catch(()=>undefined)}>{siteLanguage==='fa'?'+ افزودن':'+ Add'}</button>
                    </div>
                    <p className="groupHint">{siteLanguage==='fa'?'نام کاربری دقیق یا لینک پروفایل دوستت رو بذار اینجا. این فهرست برای گزینهٔ «کاربران منتخب» استفاده می‌شه.':'Enter an exact username or CupTalk profile link. This list is used for the Selected users privacy options.'}</p>
                    {trustedUsersError&&<p className="groupHint privacyInlineError" role="alert">{trustedUsersError}</p>}
                  </div>
                  <div className="groupSelectedList">
                    {trustedSelectedUserIds.map((userId) => {
                      const label = selectedPrivacyUserLabel(userId);
                      return (
                        <button key={`trusted-${userId}`} type="button" disabled={!canManageSecurity} onClick={() => removeTrustedUser(userId)}>
                          <span>{label.displayName}</span>
                          <small>{label.username} - {tx("remove")}</small>
                        </button>
                      );
                    })}
                    {trustedSelectedUserIds.length === 0 ? <p>{siteLanguage === "fa" ? "هنوز کسی رو به این فهرست اضافه نکردی." : "No trusted users added yet."}</p> : null}
                  </div>
                </div>
                </FloatingSettingsPanel>
              ) : null}
              {privacySection === "sessions" ? (
                <FloatingSettingsPanel title={tx("activeSessions")} fa={siteLanguage === "fa"} onClose={() => setPrivacySection("main")}>
                <div className="settingsBlock activeSessionList">
                  {!canManageSecurity&&<p className="securityAccessWarning" role="alert">{sessionLockMessage}</p>}
                  <button type="button" className="secondaryBtn privacyMainActionBtn" disabled={securityBusy} aria-disabled={!canManageSecurity} onClick={() => canManageSecurity?revokeOtherSessions():(setCerr(sessionLockMessage),Promise.resolve()).catch(() => undefined)}><UiIcon name="logout"/>{siteLanguage === "fa" ? "خروج از نشست‌های دیگر" : "Sign out other sessions"}</button>
                  {securitySessions.map(s=><SecuritySessionCard key={s.id} session={{...s,deviceName:localizedSessionDeviceName(s.deviceName,siteLanguage==='fa'),browser:localizedSessionBrowser(s.browser,siteLanguage==='fa')}} fa={siteLanguage==='fa'} busy={securityBusy} onSignOut={()=>requestRevokeSession(s.id)} onReport={()=>requestRevokeSession(s.id,'report')} onTrust={()=>void changeSessionTrust(s)} onApprove={()=>void decideSession(s,'approve')} onDeny={()=>void decideSession(s,'deny')}/>)}
                  {securitySessions.length === 0 ? <p className="settingsEmptyState">{siteLanguage === "fa" ? "نشست فعالی پیدا نشد." : "No active sessions found."}</p> : null}
                  {sessionReportError ? <p className="sessionReportInlineError" role="alert">{sessionReportError}</p> : null}
                </div>
                </FloatingSettingsPanel>
              ) : null}
              {privacySection==='reported-devices'&&<FloatingSettingsPanel title={siteLanguage==='fa'?'دستگاه‌های گزارش‌شده':'Reported devices'} fa={siteLanguage==='fa'} onClose={()=>setPrivacySection('main')}><ReportedDevices fa={siteLanguage==='fa'} canRestore={Boolean(me?.sessionCapabilities?.canReportDevices)} onError={setCerr}/></FloatingSettingsPanel>}
              {privacySection === "password" ? (
                <FloatingSettingsPanel title={tx("changePassword")} fa={siteLanguage === "fa"} onClose={() => setPrivacySection("main")}>
                <div className="settingsBlock">
                  {!canManageSecurity&&<p className="securityAccessWarning" role="alert">{sessionLockMessage}</p>}
                  <label className="settingsMeta settingsInput">
                    <span>*</span>
                    <div>
                      <small>{siteLanguage === "fa" ? "رمز عبور فعلی" : "Current Password"}</small>
                      <input type="password" autoComplete="current-password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))} />
                    </div>
                  </label>
                  <label className="settingsMeta settingsInput">
                    <span>*</span>
                    <div>
                      <small>{siteLanguage === "fa" ? "رمز عبور جدید" : "New Password"}</small>
                      <input type="password" autoComplete="new-password" value={passwordForm.newPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))} />
                    </div>
                  </label>
                  <label className="settingsMeta settingsInput">
                    <span>*</span>
                    <div>
                      <small>{siteLanguage === "fa" ? "تکرار رمز عبور جدید" : "Confirm New Password"}</small>
                      <input type="password" autoComplete="new-password" value={passwordForm.confirmNewPassword} onChange={(e) => setPasswordForm((p) => ({ ...p, confirmNewPassword: e.target.value }))} />
                    </div>
                  </label>
                  <button type="button" className="primaryBtn" disabled={!canManageSecurity || passwordBusy || !passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmNewPassword} onClick={() => submitChangePassword().catch(() => undefined)}>
                    {passwordBusy ? (siteLanguage === "fa" ? "در حال ذخیره…" : "Updating…") : (siteLanguage === "fa" ? "تغییر رمز عبور" : "Update Password")}
                  </button>
                </div>
                </FloatingSettingsPanel>
              ) : null}
              {privacySection === "alerts" ? (
                <FloatingSettingsPanel title={tx("newLoginAlerts")} fa={siteLanguage === "fa"} onClose={() => setPrivacySection("main")}>
                <div className="settingsBlock">
                  {loginAlerts.map((a) => (
                    <div key={a.id} className="settingsMeta privacyAlertCard">
                      <div>
                        <strong>{siteLanguage === "fa" ? "ورود از دستگاه جدید" : "New Login Detected"}</strong>
                        <small>{a.device_name || "Unknown Device"} - {a.browser || "Unknown Browser"} - {a.ip_address || "Unknown IP"}</small>
                        <small>{a.login_time ? new Date(a.login_time).toLocaleString() : "-"}</small>
                        {a.status === "pending" && a.codeExpiresAt ? (
                          <div className="privacyAlertCode">
                            <span>Approval code</span>
                            {a.code ? (
                              <code>{a.code}</code>
                            ) : (
                              <small>Code unavailable. Choose Resend Code on the sign-in screen.</small>
                            )}
                            <small>{a.codeExpiresAt ? `Expires at ${new Date(a.codeExpiresAt).toLocaleTimeString()}` : "Expires soon"}</small>
                          </div>
                        ) : null}
                      </div>
                      {a.status === "pending" ? (
                        <div className="privacyAlertActions">
                          {!a.codeExpiresAt && <button type="button" disabled={loginAlertBusy} onClick={() => respondLoginAlert(a.id, "approve").then(()=>window.dispatchEvent(new Event('chatbox:notifications-refresh'))).catch(() => undefined)}>Yes, It Was Me</button>}
                          <button type="button" className="danger" disabled={loginAlertBusy} onClick={() => respondLoginAlert(a.id, "deny").then(()=>window.dispatchEvent(new Event('chatbox:notifications-refresh'))).catch(() => undefined)}>No, Secure My Account</button>
                        </div>
                      ) : <small>{a.informationOnly ? (siteLanguage === "fa" ? "اطلاع‌رسانی ورود · نیازی به تأیید نیست" : "Login notification · no approval needed") : a.status}</small>}
                    </div>
                  ))}
                  {loginAlerts.length === 0 ? <p>No alerts.</p> : null}
                </div>
                </FloatingSettingsPanel>
              ) : null}
            </div>
          </div>
        </section>
        ) : null}

        {helpOpen ? (
        <FloatingSettingsPanel title={tx('help')} fa={siteLanguage==='fa'} onClose={()=>setHelpOpen(false)}>
              <div className="helpReplayPrompt">
              <UiIcon name="help" />
              <h2>{siteLanguage==='fa'?'آموزش رو دوباره ببینیم؟':'See the welcome & tutorial again?'}</h2>
              <p>{siteLanguage==='fa'?'این بخش برای بازپخش خوش‌آمدگویی و آموزش کپ‌تاکه. دوست داری دوباره با هم یه دور برنامه رو ببینیم؟':'This is where you replay the CupTalk welcome and tutorial. Would you like another look around?'}</p>
              <button type="button" className="workspaceAction onboardingReplay" onClick={() => {setHelpOpen(false);window.dispatchEvent(new CustomEvent("chatbox:onboarding-replay", { detail: { userId: me.id } }));}}>
                <UiIcon name="help" />{siteLanguage === "fa" ? "بازپخش خوش‌آمدگویی و آموزش" : "Replay welcome & tutorial"}
              </button>
              <button type="button" className="secondaryBtn" onClick={()=>setHelpOpen(false)}>{siteLanguage==='fa'?'فعلاً نه':'Not now'}</button>
              </div>
        </FloatingSettingsPanel>
        ) : null}

        {friendsOpen ? (
        <section className="workspacePanel" aria-label="Friends">
          <div className="appSettingsSheet" onClick={(e) => e.stopPropagation()}>
            <header>
              <button className="iconCircle" onClick={() => setFriendsOpen(false)}><I p="M14.5 5l-7 7 7 7" /></button>
              <h3><IconLabel icon="users">{tx("friends")}</IconLabel></h3>
              <span className="iconCircle ghost" aria-hidden="true" />
            </header>
            <div className="appSettingsList">
              <button
                type="button"
                className="friendRequestsLauncher"
                onClick={() => {
                  navigateWorkspace("requests");
                  loadFriendRequests().catch(() => undefined);
                }}
              >
                <span className="settingsPageIcon"><I p="M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM2 20a6 6 0 0 1 12 0M17 8v8M13 12h8" /></span>
                <span className="settingsPageCopy">
                  <strong>{tx("friendRequests")}</strong>
                  <small>{friendRequests.length > 0 ? tx("reviewPendingInvites") : tx("noPendingInvites")}</small>
                </span>
                {friendRequests.length > 0 ? <em>{friendRequests.length}</em> : null}
              </button>
              {friends.length === 0 ? <div className="workspaceEmpty"><I p="M16 11a3 3 0 1 0-2.9-3.7M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6zM2.5 20a5.5 5.5 0 0 1 11 0M13.5 19.5a4.8 4.8 0 0 1 8 0" /><p>{tx("noFriendsYet")}</p><button type="button" onClick={() => setFriendDiscoveryOpen(value => !value)}><I p="M16 16l4 4M17 10a7 7 0 1 1-14 0a7 7 0 0 1 14 0" />{siteLanguage === "fa" ? "پیدا کردن دوست" : "Find a friend"}</button></div> : null}
              {friends.length > 0 && <button className="workspaceAction" onClick={() => setFriendDiscoveryOpen(value => !value)}>{siteLanguage === "fa" ? "پیدا کردن دوست" : "Find a friend"}</button>}
              {friendDiscoveryOpen && <DiscoveryPanel userId={me.id} friendStatus={id=>friends.some(friend=>friend.id===id)?!['offline','none'].includes(getPresenceRingState(id)):undefined} mode="users" fa={siteLanguage === "fa"} onUser={openUserProfilePreview} onChannel={openDiscoveredChannel} />}
              <PersonalContacts fa={siteLanguage === 'fa'} onOpen={username=>void openUser(username).catch(()=>undefined)} />
              {friends.map((friend) => (
                <div key={friend.id} className="friendListRow">
                  <button type="button" className="friendListPerson" onClick={() => openUser(friend.username).catch(() => undefined)}>
                    <AvatarNode title={friend.displayName} src={friend.avatarUrl} small />
                    <span>
                      <strong className="friendName"><bdi>{friend.displayName}</bdi><FriendPresence online={!['offline','none'].includes(getPresenceRingState(friend.id))} fa={siteLanguage==='fa'}/></strong>
                      <small>{friend.username}</small>
                    </span>
                  </button>
                  <button type="button" className="friendRemoveX danger" aria-label={`Remove ${friend.displayName}`} onClick={() => openRemoveFriendModal(friend)}>
                    X
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
        ) : null}

        {friendRequestsOpen ? (
        <section className="workspacePanel" aria-label="Friend requests">
          <div className="appSettingsSheet friendRequestsSheet" onClick={(e) => e.stopPropagation()}>
            <header>
              <button className="iconCircle" onClick={() => setFriendRequestsOpen(false)}><I p="M14.5 5l-7 7 7 7" /></button>
              <h3>{tx("friendRequests")}</h3>
              <span className="iconCircle ghost" aria-hidden="true" />
            </header>
            <div className="appSettingsList friendRequestsList">
              {friendRequests.length === 0 ? <div className="workspaceEmpty"><I p="M5 5h14v14H5zM8 12l3 3 5-6" /><p>{tx("noPendingFriendRequests")}</p></div> : null}
              {friendRequests.map((req) => {
                const expiresInMs = Math.max(0, new Date(req.expiresAt).getTime() - Date.now());
                const expiresInMinutes = Math.max(1, Math.ceil(expiresInMs / 60000));
                const busy = friendRequestBusyId === req.id;
                return (
                  <article key={req.id} className="friendRequestCard">
                    <div className="friendRequestPerson">
                      <AvatarNode title={req.fromUser.displayName} src={req.fromUser.avatarUrl} small />
                      <div>
                        <strong>{req.fromUser.displayName}</strong>
                        <small>{req.fromUser.username} - {tx("expiresInMinutes", { minutes: expiresInMinutes })}</small>
                      </div>
                    </div>
                    <div className="friendRequestActions">
                      <button type="button" disabled={busy} onClick={() => respondFriendRequest(req.id, "ignore").catch(() => undefined)}>{tx("ignore")}</button>
                      <button type="button" className="danger" disabled={busy} onClick={() => respondFriendRequest(req.id, "deny").catch(() => undefined)}>{tx("deny")}</button>
                      <button type="button" className="primary successAction" disabled={busy} onClick={() => respondFriendRequest(req.id, "accept").catch(() => undefined)}>{tx("accept")}</button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        ) : null}

        {workspacePage === "application" && nativeConfig() ? <NativeAppSettings userId={me.id} fa={siteLanguage === "fa"} onBack={()=>navigateWorkspace("settings")} onClearMedia={()=>{Object.values(inlineMediaDownloadsRef.current).forEach(item=>{if(item.objectUrl)URL.revokeObjectURL(item.objectUrl);});setInlineMediaDownloads({});}} resetChoices={<button type="button" className="secondaryBtn resetUnsavedChoice" onClick={()=>{try{localStorage.removeItem(unsavedDecisionKey(me.id));localStorage.removeItem(`chatbox:session-report-choice:${me.id}`);localStorage.removeItem(`chatbox:skip-session-report-prompt:${me.id}`);localStorage.removeItem("chatbox:session-report-choice");localStorage.removeItem("chatbox:skip-session-report-prompt");}catch{}setCerr(siteLanguage==="fa"?"انتخاب‌های ذخیره و خروج از نشست فراموش شدن؛ دفعهٔ بعد دوباره می‌پرسم.":"Save and session confirmation preferences cleared. I’ll ask again next time.");}}><UiIcon name="refresh" /><span>{siteLanguage==="fa"?"بازنشانی انتخاب‌های به‌خاطرسپرده":"Reset remembered choices"}</span></button>}/> : null}

        {workspacePage === "appearance" ? (
          <section className="workspacePanel" aria-label="Appearance and quality">
            <div className="appSettingsSheet">
              <header><button className="iconCircle" aria-label="Back to settings" onClick={() => navigateWorkspace("settings")}><I p="M14.5 5l-7 7 7 7" /></button><h3><IconLabel icon="appearance">{siteLanguage === "fa" ? "ظاهر و کیفیت" : "Appearance & quality"}</IconLabel></h3></header>
              <div className="appSettingsList">
            <div className="settingsQualityCard">
              <div className="settingsThemeHead">
                <div>
                  <strong><IconLabel icon="theme">{siteLanguage === "fa" ? "تم رنگی" : "Color theme"}</IconLabel></strong>
                  <small>{siteLanguage === "fa" ? "تغییراتت همون موقع ذخیره می‌شن." : "Changes are saved automatically on this device."}</small>
                </div>
                <div className="themeEditionControls"><button type="button" className="themeEditionToggle" role="switch" aria-label={siteLanguage==='fa'?'تم‌های کلاسیک':'Classic themes'} aria-checked={themeEdition.edition==='classic'} onClick={()=>themeEdition.setEdition(themeEdition.edition==='classic'?'modern':'classic')}><span aria-hidden="true"/><span>{siteLanguage==='fa'?'کلاسیک':'Classic'}</span></button><span className="settingsQualityBadge">{colorTheme==='experimental'?(siteLanguage==='fa'?'تم آزمایشی':'Experimental theme'):colorThemeOptions.find((theme) => theme.id === colorTheme)?.label}</span></div>
              </div>
              <div className="settingsThemeGrid" role="radiogroup" aria-label="Color theme">
                {colorThemeOptions.map((theme) => (
                  <button
                    key={theme.id}
                    type="button"
                    role="radio"
                    aria-checked={colorTheme === theme.id}
                    className={`settingsThemeOption ${colorTheme === theme.id ? "active" : ""}`}
                    style={{"--theme-a":theme.colors[0],"--theme-b":theme.colors[1]} as CSSProperties}
                    data-palette={theme.id}
                    onClick={() => {sunsetEvent.select(theme.id==='vice_sunset'); if(theme.id!=='vice_sunset')setColorTheme(theme.id);}}
                  >
                    <span className="settingsThemeSwatch" style={{ "--theme-a": theme.colors[0], "--theme-b": theme.colors[1] } as CSSProperties} />
                    <span>{theme.label}</span>
                  </button>
                ))}
                {experimentalTheme.available&&<button type="button" role="radio" aria-checked={colorTheme==='experimental'} className={`settingsThemeOption ${colorTheme==='experimental'?'active':''}`} style={{"--theme-a":experimentalTheme.theme.colors.primary,"--theme-b":experimentalTheme.theme.colors.secondary} as CSSProperties} onClick={()=>{sunsetEvent.select(false);setColorTheme('experimental');}}><span className="settingsThemeSwatch" style={{'--theme-a':experimentalTheme.theme.colors.primary,'--theme-b':experimentalTheme.theme.colors.secondary} as CSSProperties}/><span>{siteLanguage==='fa'?'تم آزمایشی':'Experimental theme'}</span></button>}
              </div>
            </div>
            {experimentalTheme.available&&<ExperimentalThemePanel theme={experimentalTheme.theme} onChange={experimentalTheme.setTheme} active={colorTheme==='experimental'} onActivate={()=>{sunsetEvent.select(false);setColorTheme('experimental');}} fa={siteLanguage==='fa'}/>}
            <div className="settingsQualityCard">
              <div className="settingsQualityHead">
                <div>
                  <strong><IconLabel icon="quality">{tx("renderQuality")}</IconLabel></strong>
                  <small>{tx("renderQualitySub")}</small>
                </div>
                <span className="settingsQualityBadge">{adaptiveQuality.preference === "auto" ? `${siteLanguage === "fa" ? "خودکار" : "Auto"} · ${qualityLabel(renderQuality,siteLanguage==="fa")}` : qualityLabel(renderQuality,siteLanguage==="fa")}</span>
              </div>
              {!nativeConfig()&&<><button type="button" className="secondaryBtn resetUnsavedChoice" onClick={()=>{try{localStorage.removeItem(unsavedDecisionKey(me.id));localStorage.removeItem(`chatbox:session-report-choice:${me.id}`);localStorage.removeItem(`chatbox:skip-session-report-prompt:${me.id}`);localStorage.removeItem("chatbox:session-report-choice");localStorage.removeItem("chatbox:skip-session-report-prompt");}catch{}setCerr(siteLanguage==="fa"?"انتخاب‌های ذخیره و خروج از نشست فراموش شدن؛ دفعهٔ بعد دوباره می‌پرسم.":"Save and session confirmation preferences cleared. I’ll ask again next time.");}}><UiIcon name="refresh" /><span>{siteLanguage==="fa"?"بازنشانی انتخاب‌های به‌خاطرسپرده":"Reset remembered choices"}</span></button><MediaCacheControl userId={me.id} fa={siteLanguage==='fa'} onClear={()=>{Object.values(inlineMediaDownloadsRef.current).forEach(item=>{if(item.objectUrl)URL.revokeObjectURL(item.objectUrl);});setInlineMediaDownloads({});}}/></>}
              <QualitySelector value={adaptiveQuality.preference} onChange={adaptiveQuality.choose} fa={siteLanguage === "fa"} />
              <div className="qualityRecommendation"><small>{siteLanguage === "fa" ? (adaptiveQuality.measuring?'پیشنهاد دستگاه: در حال سنجش…':`پیشنهاد دستگاه: ${qualityLabel(adaptiveQuality.recommended,true)}`) : (adaptiveQuality.measuring?'Device recommendation: measuring…':`Device recommendation: ${adaptiveQuality.recommended}`)}</small><button type="button" onClick={adaptiveQuality.open}><UiIcon name="help" />{siteLanguage === "fa" ? "راهنمای انتخاب" : "Help me choose"}</button></div>
            </div>
            <WallpaperPicker value={wallpaper.value} onChange={wallpaper.setValue} fa={siteLanguage === "fa"} custom={wallpaper.custom} onActivate={wallpaper.activate} onUpload={wallpaper.save} onRemove={wallpaper.remove}/>
              </div>
            </div>
          </section>
        ) : null}

        {settingsOpen ? (
        <section className="workspacePanel profileEditor" aria-label="Account">
          <header>
            <button className="iconCircle" aria-label="Back to settings" onClick={() => setSettingsOpen(false)}><I p="M14.5 5l-7 7 7 7" /></button>
              <h3><IconLabel icon="editProfile">{tx("editProfile")}</IconLabel></h3>
            <button className={`iconCircle profileSaveTick ${hasProfileChanges ? "ready" : ""}`} aria-label={siteLanguage === "fa" ? "ذخیره پروفایل" : "Save profile"} onClick={() => saveProfileSettings().catch(() => undefined)} disabled={savingProfile || !hasProfileChanges}><I p="M4 12l5 5L20 6" /></button>
          </header>
          <div className="settingsProfile">
            <div className="settingsAvatarWrap">
              <PremiumAvatar>{avatarSrc ? (
                <AvatarPreview src={avatarSrc} title={me.displayName} status={myPresenceMode}><AvatarImage className="settingsAvatar settingsAvatarImg" src={avatarSrc} identity={me.id} alt={me.displayName} /></AvatarPreview>
              ) : (
                <AvatarImage className="settingsAvatar settingsAvatarImg" identity={me.id} alt={me.displayName} />
              )}</PremiumAvatar>
              <div className="settingsAvatarActions"><button className="settingsTiltBtn" disabled={avatarBusy} onClick={openAvatarEditor}><UiIcon name="editProfile" />{siteLanguage === "fa" ? "ویرایش عکس" : "Edit picture"}</button></div>

            </div>
            <div className="profileSummary">
              <h4>{me.displayName}</h4>
              <p>{me.username}</p>
              <PresenceMenu value={myPresenceMode} onChange={savePresenceMode} fa={siteLanguage === "fa"} labels={{ online: tx("online"), busy: tx("busy"), away: tx("away"), offline: tx("offline") }} />
            </div>
          </div>
          <div className="settingsBlock">
            <label className="settingsMeta settingsInput">
              <div>
                  <small><IconLabel icon="at">{tx("username")}</IconLabel></small>
                <input value={profileUsername} onChange={(e) => setProfileUsername(e.target.value.replace(/^@+/, ""))} placeholder="username" />
              </div>
            </label>
            <label className="settingsMeta settingsInput">
              <div>
                  <small><IconLabel icon="user">{tx("name")}</IconLabel></small>
                <input value={profileDisplayName} onChange={(e) => setProfileDisplayName(e.target.value)} placeholder="Display name" />
              </div>
            </label>
            <AccountEmailSettings user={me} fa={siteLanguage==='fa'}/>
            <label className="settingsMeta settingsInput">
              <div>
                  <small><IconLabel icon="bio">{tx("bio")}</IconLabel></small>
                <textarea value={profileBio} onChange={(e) => setProfileBio(e.target.value)} maxLength={180} placeholder="Add bio" />
              </div>
            </label>
            <div className="settingsPrivacyCard">
              <div className="settingsPrivacyHead">
                <span className="profileFieldIcon"><I p="M10 13a5 5 0 0 0 7 .2l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7-.2l-3 3a5 5 0 0 0 7 7l2-2" /></span>
                <div>
                  <strong>{tx("privateDiscovery")}</strong>
                  <small>{tx("privateDiscoverySub")}</small>
                </div>
                <button
                  type="button"
                  className={`settingsToggleBtn ${profileLinkOnly ? "active" : ""}`}
                  disabled={!canManageSecurity} aria-label={tx("privateDiscovery")} role="switch" aria-checked={profileLinkOnly}
                  onClick={() => setProfileLinkOnly((v) => !v)}
                >
                  <span />
                </button>
              </div>
              <div className="settingsLinkBox">
                <small>{tx("userLink")}</small>
                <a
                  className="settingsLinkValue settingsTiltBtn"
                  href={profileShareLink||undefined} target="_blank" rel="noopener noreferrer"
                  onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave}
                >{profileShareLink||tx("saveProfileOnce")}</a>
                <div className="settingsLinkActions">
                  <button
                    type="button"
                    className="settingsTiltBtn"
                    disabled={!profileShareLink}
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => copyProfileLink().catch(() => undefined)}
                  >
                    {tx("copyLink")}
                  </button>
                  <button
                    type="button"
                    className="settingsTiltBtn"
                    disabled={changingProfileLink||!canManageSecurity}
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => changeProfileLink().catch(() => undefined)}
                  >
                    {changingProfileLink ? tx("changing") : tx("changeLink")}
                  </button>
                </div>
              </div>
            </div>

          </div>
        </section>
        ) : null}
        {workspacePage === "settings" ? (
          <section className="workspacePanel settingsHome" aria-label="Settings">
          <section className="settingsPage">
            <header className="settingsPageHead">
              <button className="iconCircle" aria-label="Back to chats" onClick={() => navigateWorkspace("chats")}><I p="M14.5 5l-7 7 7 7" /></button>
              <h3><IconLabel icon="settings">{tx("settings")}</IconLabel></h3>
              {renderLanguageControl("settingsLanguageControl")}
            </header>
            <div className="settingsPageList" aria-label="Settings options">
              {nativeConfig()&&<button type="button" className="settingsPageItem tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={()=>navigateWorkspace("application")}><span className="settingsPageIcon"><UiIcon name="desktop"/></span><span className="settingsPageCopy"><strong>{siteLanguage==='fa'?'تنظیمات برنامه':'Application settings'}</strong><small>{siteLanguage==='fa'?'داده‌های پنهان، اجرای پس‌زمینه و پوشهٔ دانلود':'Cache, background operation and download folder'}</small></span><span className="settingsPageArrow"><I p="M9 6l6 6-6 6"/></span></button>}
              <button type="button" className="settingsPageItem tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => navigateWorkspace("appearance")}>
                <span className="settingsPageIcon"><UiIcon name="appearance" /></span>
                <span className="settingsPageCopy"><strong>{siteLanguage === "fa" ? "ظاهر و کیفیت" : "Appearance & quality"}</strong><small>{colorTheme==='experimental'?(siteLanguage==='fa'?'تم آزمایشی':'Experimental theme'):COLOR_THEME_OPTIONS.find(theme => theme.id === colorTheme)?.label} · {adaptiveQuality.preference === "auto" ? `${qualityLabel("auto",siteLanguage==="fa")} (${qualityLabel(renderQuality,siteLanguage==="fa")})` : qualityLabel(renderQuality,siteLanguage==="fa")}</small></span>
                <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
              </button>
              <button type="button" className={`settingsPageItem ${settingsOpen ? "active" : ""}`} aria-current={settingsOpen ? "page" : undefined} onClick={() => navigateWorkspace("editProfile")}>
                <span className="settingsPageIcon"><UiIcon name="editProfile" /></span>
                <span className="settingsPageCopy"><strong>{tx("editProfile")}</strong><small>{siteLanguage === "fa" ? "پروفایل، تصویر و لینک شخصی" : "Profile, avatar and personal link"}</small></span>
                <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
              </button>
              <button
                type="button"
                className={`settingsPageItem settingsTiltBtn ${privacyOpen ? "active" : ""}`} aria-current={privacyOpen ? "page" : undefined}
                onMouseMove={handleTiltButtonMouseMove}
                onMouseLeave={handleTiltButtonMouseLeave}
                onClick={() => { navigateWorkspace("privacy"); resetPrivacyPromptState(privacySavedSnapshot); }}
              >
                <span className="settingsPageIcon"><UiIcon name="shield" /></span>
                <span className="settingsPageCopy">
                  <strong>{tx("privacySecurity")}</strong>
                  <small>{tx("privacySecuritySub")}</small>
                </span>
                <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
              </button>
              <button
                type="button"
                className={`settingsPageItem settingsTiltBtn ${helpOpen ? "active" : ""}`} aria-current={helpOpen ? "page" : undefined}
                onMouseMove={handleTiltButtonMouseMove}
                onMouseLeave={handleTiltButtonMouseLeave}
                onClick={() => navigateWorkspace("help")}
              >
                <span className="settingsPageIcon"><UiIcon name="help" /></span>
                <span className="settingsPageCopy">
                  <strong>{tx("help")}</strong>
                  <small>{tx("helpSub")}</small>
                </span>
                <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
              </button>
              <button
                type="button"
                className={`settingsPageItem settingsTiltBtn ${friendsOpen ? "active" : ""}`} aria-current={friendsOpen ? "page" : undefined}
                onMouseMove={handleTiltButtonMouseMove}
                onMouseLeave={handleTiltButtonMouseLeave}
                onClick={() => navigateWorkspace("friends")}
              >
                <span className="settingsPageIcon"><UiIcon name="users" /></span>
                <span className="settingsPageCopy">
                  <strong>{tx("friends")}</strong>
                  <small>{friendRequests.length > 0 ? tx("pendingRequests", { count: friendRequests.length, plural: friendRequests.length === 1 ? "" : "s" }) : tx("friendsSub")}</small>
                </span>
                <span className="settingsPageArrow"><I p="M9 6l6 6-6 6" /></span>
              </button>
              <button type="button" className="settingsPageItem settingsMobileLogout danger" onClick={requestLogout}>
                <span className="settingsPageIcon"><UiIcon name="logout" /></span>
                <span className="settingsPageCopy"><strong>{tx("logout")}</strong></span>
              </button>
            </div>
          </section>
          </section>
        ) : null}
        {workspacePage === "channels" ? (
          <section className="workspacePanel" aria-label="Channels"><div className="appSettingsSheet">
            <header><h3><IconLabel icon="channel">{siteLanguage === "fa" ? "کانال‌ها" : "Channels"}</IconLabel></h3><button className="primaryBtn" onClick={openCreateChannelModal}>{tx("newChannel")}</button></header>
            <div className="appSettingsList channelsWorkspaceList">
              <section className="subscribedChannelsPanel">
              <h4>{siteLanguage === "fa" ? "کانال‌های عضو شده" : "Your subscribed channels"}</h4>
              <div className="channelCardGrid">
              {orderChats(chats.filter(chat=>canBrowseArchive||!chat.archived), pinnedChatIds, "channels").map(channel => <button className="workspaceChannel" key={channel.id} onClick={() => switchChatWithAnim(channel.id)}><AvatarNode title={channel.title} src={channel.avatarUrl} small /><span><strong>{channel.title}</strong><small><EmojiText text={channel.lastMessagePreview} /></small></span></button>)}
              </div>
              {!chats.some(item => item.kind === "channel") ? <p className="settingsEmptyState">{siteLanguage === "fa" ? "هنوز عضو کانالی نیستی." : "You have not joined any channels yet."}</p> : null}
              </section>
              <section className="channelDiscoveryPanel">
              <button className="workspaceAction" onClick={() => setChannelDiscoveryOpen(value => !value)}><I p="M16 16l4 4M17 10a7 7 0 1 1-14 0a7 7 0 0 1 14 0" />{siteLanguage === "fa" ? "جست‌وجوی کانال" : "Discover channels"}</button>
              {channelDiscoveryOpen && <DiscoveryPanel userId={me.id} friendStatus={id=>friends.some(friend=>friend.id===id)?!['offline','none'].includes(getPresenceRingState(id)):undefined} mode="channels" fa={siteLanguage === "fa"} onUser={openUserProfilePreview} onChannel={openDiscoveredChannel} />}
              </section>
            </div>
          </div></section>
        ) : null}
        {workspacePage === "search" ? (
          <section className="workspacePanel" aria-label="Search"><div className="appSettingsSheet">
            <header><h3><IconLabel icon="search">{siteLanguage === "fa" ? "جست‌وجو" : "Search"}</IconLabel></h3></header>
            <div className="appSettingsList"><DiscoveryPanel userId={me.id} friendStatus={id=>friends.some(friend=>friend.id===id)?!['offline','none'].includes(getPresenceRingState(id)):undefined} fa={siteLanguage === "fa"} onUser={openUserProfilePreview} onChannel={openDiscoveredChannel} /></div>
          </div></section>
        ) : null}
        {workspacePage === "chats" ? (chat ? (
          <>
            <header className={`tgHeader ${hasMessageSelection?"selectionActive":""}`}>
              <button className="iconCircle mobileOnly" onClick={openMobileChatList} aria-label={isMobileViewport ? "Back to chat list" : "Open chat list"}>
                <I p={isMobileViewport ? "M15 6l-6 6l6 6" : "M4 6h16M4 12h16M4 18h16"} />
              </button>
              {isSavedMessagesChat ? <button onClick={()=>setSharedMediaView({chatId:chat.id,kind:"image"})} className="headProfileBtn savedChatHeading"><AvatarNode title={chat.title} src={chat.kind==="group"?groupAvatarSource(chat.id,chat.avatarUrl):chat.avatarUrl} /></button> : <button className="headProfileBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => chat.isAdminSupport?setSharedMediaView({chatId:chat.id,kind:'image'}):chat.kind === "channel" ? openChannelInfoModal().catch(() => undefined) : chat.kind==="group"?void openGroupInfoModal():openPeerProfilePanel().catch(() => undefined)}>
                <AvatarNode title={chat.title} src={chat.kind==="group"?groupAvatarSource(chat.id,chat.avatarUrl):chat.avatarUrl} />
              </button>}
              {isSavedMessagesChat ? <button onClick={()=>setSharedMediaView({chatId:chat.id,kind:"image"})} className="headInfo headInfoBtn savedChatHeading"><strong>{displayChatTitle(chat.title)}</strong><span>{siteLanguage === "fa" ? "فضای شخصی تو" : "Your personal space"}</span></button> : <button className="headInfo headInfoBtn" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => chat.isAdminSupport?setSharedMediaView({chatId:chat.id,kind:'image'}):chat.kind === "channel" ? openChannelInfoModal().catch(() => undefined) : chat.kind==="group"?void openGroupInfoModal():openPeerProfilePanel().catch(() => undefined)}>
                <strong className="friendName"><bdi>{displayChatTitle(chat.title)}</bdi>{chat.kind==='direct'&&chat.isFriend&&<FriendPresence online={!['offline','none'].includes(getPresenceRingState(chat.peerUserId))} fa={siteLanguage==='fa'}/>}</strong>
                {chat.isAdminSupport?<span>{chat.supportCustomerId?(siteLanguage==='fa'?'گفت‌وگوی کاربر با پشتیبانی':'Customer support conversation'):(siteLanguage==='fa'?'پشتیبانی CupTalk':'CupTalk support')}</span>:chat.kind === "channel" ? <span>{chat.channelId ? `#${chat.channelId}` : "Channel"} - {chat.memberCount} members</span> : chat.kind==="group"?<span>{siteLanguage==="fa"?`${chat.memberCount} عضو`:`${chat.memberCount} members`}</span> : <PresenceStatusText fa={siteLanguage==='fa'} text={directPeerPresenceText} />}
              </button>}
              <div className={`headActions ${hasMessageSelection ? "selectionMode" : ""}`}>
                {!hasMessageSelection ? (
                  <>
                    <button type="button" className="iconCircle" aria-label={siteLanguage==="fa"?"جست‌وجو در گفتگو":"Search conversation"} onClick={()=>setSharedMediaView({chatId:chat.id,kind:"image",search:true})}><UiIcon name="search"/></button>
                    {chat?.kind === "group"&&(chat.canManageGroup||me.chatModeration) ? (
                      <button className="iconCircle" onClick={openAddMembersModal} title="Add members">
                        <UiIcon name="plus"/>
                      </button>
                    ) : null}
                    {chat?.kind === "group" ? (
                      <button className="iconCircle" onClick={() => openGroupInfoModal().catch(() => undefined)} title="Group info">
                        <I p="M12 7.2a1.3 1.3 0 1 0 0 2.6a1.3 1.3 0 0 0 0-2.6zM11 11h2v6h-2zM12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20z" />
                      </button>
                    ) : null}
                    {chat?.kind === "channel" ? (
                      <button className="iconCircle" onClick={() => openChannelInfoModal().catch(() => undefined)} title="Channel settings">
                        <I p="M12 7.2a1.3 1.3 0 1 0 0 2.6a1.3 1.3 0 0 0 0-2.6zM11 11h2v6h-2zM12 2a10 10 0 1 0 0 20a10 10 0 0 0 0-20z" />
                      </button>
                    ) : null}
                    {chat?.kind==='channel'&&<button className="iconCircle" aria-label={siteLanguage==='fa'?'خروج از کانال':'Leave channel'} title={siteLanguage==='fa'?'خروج از کانال':'Leave channel'} onClick={()=>{setChannelPanelAction('leave');setChannelPanelId(chat.id);}}><UiIcon name="logout"/></button>}
                    {chatPeerUsername ? (
                      <button
                        className={`iconCircle blockIconButton ${isCurrentPeerBlocked ? "danger active" : ""}`}
                        title={siteLanguage === "fa" ? (isCurrentPeerBlocked ? "رفع مسدودی کاربر" : "مسدودکردن کاربر") : (isCurrentPeerBlocked ? "Unblock user" : "Block user")}
                        aria-label={siteLanguage === "fa" ? (isCurrentPeerBlocked ? "رفع مسدودی کاربر" : "مسدودکردن کاربر") : (isCurrentPeerBlocked ? "Unblock user" : "Block user")}
                        onClick={() => toggleBlockCurrentPeer()}
                      >
                        <I p={isCurrentPeerBlocked ? "M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.5 8.5l7 7M15.5 8.5l-7 7" : "M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.8 12h6.4"} />
                      </button>
                    ) : null}
                    {callActionsAvailable ? (
                      <button className="iconCircle" aria-label={siteLanguage==='fa'?'تماس صوتی':'Voice call'} onClick={() => startVoiceCall().catch(() => undefined)}><CallIcon name="phone"/></button>
                    ) : null}
                    {callActionsAvailable && callDevices.camera!==false ? (
                      <button className="iconCircle" aria-label={siteLanguage==='fa'?'تماس تصویری':'Video call'} onClick={() => startVideoCall().catch(() => undefined)}><CallIcon name="video"/></button>
                    ) : null}
                  </>
                ) : null}
                {hasMessageSelection ? <>
                  <span className="headSelectionCount" aria-live="polite">{selectedMessageIds.length.toLocaleString(siteLanguage==='fa'?'fa-IR':'en-US')}</span>
                  {selectedMessageIds.length===1&&!hasSelectedCalls&&<button className="headSelectAction" aria-label={siteLanguage==='fa'?'پاسخ':'Reply'} onClick={()=>{const target=selectedMessages[0];if(!target)return;setReplyTo({...target,replyAlbum:false});setEditingMessageId(null);cancelMessageSelection();}}><I p="M4 19c0-7 5-11 13-11m-5-5 5 5-5 5"/><span className="selectionActionLabel">{siteLanguage==='fa'?'پاسخ':'Reply'}</span></button>}
                  <button disabled={hasSelectedCalls} className="headSelectAction" aria-label={siteLanguage==='fa'?'فوروارد':'Forward'} onClick={openForwardForSelection}><I p="M3 13c0-5 3-8 11-8m-3-3 3 3-3 3M10 21c0-5 3-8 11-8m-3-3 3 3-3 3"/><span className="selectionActionLabel">{siteLanguage==='fa'?'فوروارد':'Forward'}</span></button>
                  <button className="headSelectAction danger" aria-label={siteLanguage==='fa'?'حذف':'Delete'} onClick={()=>void deleteSelectedMessages().catch(()=>undefined)}><UiIcon name="trash"/><span className="selectionActionLabel">{siteLanguage==='fa'?'حذف':'Delete'}</span></button>
                  <button className="headSelectAction selectionCancel" aria-label={siteLanguage==='fa'?'لغو انتخاب':'Cancel selection'} onClick={cancelMessageSelection}><UiIcon name="close"/></button>
                </> : null}
              </div>
            </header>

            {callMiniVisible ? (
              <button className="callMiniBar" onClick={() => setCallPanelOpen(true)}>
                <div className="callMiniInfo">
                  <strong>{displayChatTitle(chat.title)}</strong>
                  <PresenceStatusText fa={siteLanguage==='fa'} text={directPeerPresenceText} />
                </div>
                <div className="callMiniState">
                  <span>{callStatusText}</span>
                </div>
              </button>
            ) : null}

            {endedCall&&<CallEnded call={endedCall} theme={colorTheme} fa={siteLanguage==='fa'} onClose={()=>setEndedCall(null)}/>}
            {callUiActive ? createPortal(<div className={`premiumCallRoot ${callExpanded?"callExpanded":""}`} data-color-theme={colorTheme} data-call-quality={renderQuality} data-call-video={remoteVideoOn}>
              <section className="callStage" role="dialog" aria-modal="true" aria-label={siteLanguage==='fa'?'تماس':'Call'}>
                <CallPresentation active={callTransport==='connected'} ringing={call?.status==='ringing'&&!call.answeredAt&&!call.answerSdp&&!answeringCall} incoming={incomingCall} startedAt={connectedAt.current} muted={remoteCallMuted} quality={renderQuality} readStream={()=>remoteAudioStreamRef.current} readStage={()=>document.querySelector('.premiumCallRoot')} fa={siteLanguage==='fa'}/>
                <header className="callStageHead">
                  <button className="callHeadArrow callHeadFullscreen" aria-label={siteLanguage==='fa'?'تمام‌صفحه':'Fullscreen call'} onClick={()=>setCallExpanded(v=>!v)}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/></svg></button>
                  <div className="callStagePeer">
                    <strong>{peerLabel}</strong>
                    <span>{callStatusText}</span>
                  </div>
                  <div className="callHeadTools">
                    {callDevices.canChooseOutput&&<div className="callOutputControl callHeadOutput">
                      <button className="callHeadArrow callOutputButton" aria-label={siteLanguage==='fa'?'خروجی صدا':'Audio output'} title={siteLanguage==='fa'?'خروجی صدا':'Audio output'} aria-expanded={callOutputMenu} onClick={()=>setCallOutputMenu(v=>!v)}><CallIcon name="speaker"/></button>
                      {callOutputMenu&&<div className="callOutputMenu" role="menu" aria-label={siteLanguage==='fa'?'خروجی صدا':'Audio output'}>
                        <button role="menuitemradio" aria-checked={callOutputId===''} onClick={()=>void chooseCallOutput('')}>{siteLanguage==='fa'?'خروجی پیش‌فرض دستگاه':'Device default'}</button>
                        {callDevices.outputs.filter(d=>d.deviceId!=='default').map((device,index)=><button key={device.deviceId} role="menuitemradio" aria-checked={callOutputId===device.deviceId} onClick={()=>void chooseCallOutput(device.deviceId)}>{device.label||(siteLanguage==='fa'?`خروجی صدا ${index+1}`:`Audio output ${index+1}`)}</button>)}
                        {'selectAudioOutput' in navigator.mediaDevices&&<button role="menuitem" onClick={()=>void chooseCallOutput() }>{siteLanguage==='fa'?'انتخاب دستگاه دیگر':'Choose another device'}</button>}
                      </div>}
                    </div>}
                    <button className="callHeadArrow callHeadMinimize" aria-label="Close call panel" onClick={() => setCallPanelOpen(false)}><CallIcon name="minimize"/></button>
                  </div>
                </header>

                <div className="callStageBody">
                  <div className="callStageBackdrop">
                    {isGroupCallChat ? (
                      <div className="groupRemoteGrid">
                        {remotePeers.map((peer) => (
                          <RemoteVideoTile key={peer.peerId} stream={peer.stream} name={peer.peerId.slice(0, 6)} />
                        ))}
                        {remotePeers.length === 0 ? (
                          <div className={`callAvatar ${callConnecting || call?.status==='active'&&callTransport!=='connected' ? "loading" : ""}`}>
                            {chat?.avatarUrl?<img src={chat.avatarUrl} alt="" draggable={false}/>:<span>{peerBadge}</span>}
                          </div>
                        ) : null}
                      </div>
                    ) : (
                      <>
                        <video ref={remoteVideoBackdropRef} className={`callRemoteVideoBg ${remoteVideoOn ? "on" : ""}`} autoPlay playsInline muted />
                        <div className={`callRemoteFrame ${remoteVideoOn?'on':''}`}><video ref={remoteVideoRef} className={`callRemoteVideo ${remoteVideoOn ? "on" : ""}`} autoPlay playsInline muted /></div>
                        <div className={`callAvatar ${callConnecting || call?.status==='active'&&callTransport!=='connected' ? "loading" : ""} ${remoteVideoOn ? "hidden" : ""}`}>
                          {chat?.avatarUrl?<img src={chat.avatarUrl} alt="" draggable={false}/>:<span>{peerBadge}</span>}
                        </div>
                      </>
                    )}
                    <div className={`callSelfPreview ${(!callCamOff||callSharing)?'on':''}`}>
                      <video ref={localVideoRef} className={`callLocalVideo ${(!callCamOff || callSharing) ? "on" : ""}`} autoPlay playsInline muted />
                      {!callCamOff&&!callSharing&&callDevices.cameras.length>1&&<button className="callCameraFlip" aria-label={siteLanguage==='fa'?'چرخاندن دوربین':'Switch camera'} title={siteLanguage==='fa'?'چرخاندن دوربین':'Switch camera'} onClick={rotateCameraFacing}><CallIcon name="rotate"/></button>}
                    </div>
                    <small className="callSelfTag">{uiLabel("You",siteLanguage==="fa")}</small>
                  </div>
                </div>

                {callErr ? <p className="callStageErr">{callErr}</p> : null}

                {incomingCall ? (
                  <div className="callIncomingRow">
                    <button className="callIncomingBtn ok" disabled={answeringCall} onClick={() => acceptIncomingCall().catch(() => undefined)}>{siteLanguage==='fa'?(answeringCall?'در حال پاسخ…':'پاسخ'):(answeringCall?'Answering…':'Answer')}</button>
                    <button className="callIncomingBtn end" onClick={() => endCurrentCall().catch(() => undefined)}>{siteLanguage==='fa'?'رد تماس':'Decline'}</button>
                  </div>
                ) : (
                  <footer className="callDock">
                    <button className={`callDockItem callMicControl ${callMuted ? "active" : ""}`} onClick={toggleCallMute}>
                      <span className="callDockIcon"><CallIcon name={callMuted?"micOff":"mic"}/></span>
                      <small>{siteLanguage==='fa'?(callMuted?'وصل میکروفون':'بی‌صدا'):(callMuted?'Unmute':'Mute')}</small>
                    </button>
                    {callDevices.camera!==false&&<button className={`callDockItem callCameraControl ${callCamOff ? "" : "active"}`} onClick={toggleCallCameraVisual}>
                      <span className="callDockIcon"><CallIcon name={callCamOff?"videoOff":"video"}/></span>
                      <small>{siteLanguage==='fa'?(callCamOff?'شروع ویدیو':'توقف ویدیو'):(callCamOff?'Start video':'Stop video')}</small>
                    </button>
                    }
                    <button className={`callDockItem callScreenControl ${callSharing ? "active" : ""}`}  title={!navigator.mediaDevices?.getDisplayMedia?(siteLanguage==='fa'?'این مرورگر اشتراک صفحه را پشتیبانی نمی‌کند.':'Screen sharing is not supported by this browser.'):undefined} onClick={()=>{if(!navigator.mediaDevices?.getDisplayMedia){setCallErr(siteLanguage==='fa'?'مرورگر این گوشی اجازهٔ اشتراک صفحه نمی‌دهد. برای ارسال صفحه از مرورگر دسکتاپ استفاده کن؛ دریافت تصویر در موبایل امکان‌پذیر است.':'This mobile browser cannot share its screen. Use a desktop browser to share; you can still watch on mobile.');return;}toggleCallShareVisual();}}>
                      <span className="callDockIcon"><CallIcon name="screen"/></span>
                      <small>{siteLanguage==='fa'?(callSharing?'توقف اشتراک':'اشتراک صفحه'):(callSharing?'Stop sharing':'Screencast')}</small>
                    </button>
                    <button className="callDockItem end" onClick={() => endCurrentCall().catch(() => undefined)}>
                      <span className="callDockIcon"><CallIcon name="end"/></span>
                      <small>{siteLanguage==='fa'?'پایان تماس':'End call'}</small>
                    </button>
                  </footer>
                )}
              </section></div>,document.body) : null}

            <div
              className={`chatMessagesFrame ${chatInteractionLocked ? "blocked" : ""} ${accountDeletionPending ? "accountDeleting" : ""}`}
            >
              <div
                ref={mref}
                className="tgMessages"
                onScroll={() => {
                  const wrap = mref.current;
                  if (!wrap) return;
                  const gap = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight;
                  if(chatScroll.restoring.current || (chatScroll.pending.current&&!chatScroll.pending.current.bottom))return;
                  shouldStickToBottomRef.current = gap < 12;
                  if (gap < 12) scrollToLatestInProgressRef.current = false;
                  const shouldShowBottom = (scrollToLatestInProgressRef.current && gap >= 12) || gap > 84 || newMessagesBelowCountRef.current > 0;
                  setShowScrollBottomButton(shouldShowBottom);
                  if (gap < 84 && newMessagesBelowCountRef.current > 0) {
                    newMessagesBelowCountRef.current = 0;
                    setNewMessagesBelowCount(0);
                    markCurrentChatSeen().catch(() => undefined);
                  }
                  if (wrap.scrollTop <= 36) {
                    loadOlderMessages().catch(() => undefined);
                  }
                  setMessageMenu(null);
                }}
                onClick={() => {  setAttachOpen(false); setEmojiOpen(false); }}
              >
                <div className={`historyLoadingIndicator ${loadingOlderMessages?'visible':''}`} role="status" aria-live="polite">{loadingOlderMessages?(siteLanguage==='fa'?'در حال دریافت پیام‌های قبلی…':'Loading older messages…'):''}</div>
                <div className="timeline">

                {list.map((r, i) => r.type === "date" ? (
                  <div className="dateChip" key={`date-${r.key}`}>{r.label}</div>
                ) : r.type === "pending" ? renderPendingInlineUpload(r.upload) : r.m.callSummary ? <CallHistoryCard key={r.m.id} call={r.m.callSummary} mine={r.m.isMine} fa={siteLanguage==='fa'} selected={false} selecting={false} onSelect={()=>{}} rowProps={{
 onMouseDown:ev=>beginMessageSelectionHold(ev,r.m.id),onMouseUp:endMessageSelectionHold,
 onMouseEnter:ev=>handleMessageSelectionDragEnter(ev,r.m.id),onMouseMove:ev=>handleMessageSelectionDragEnter(ev,r.m.id),
 onMouseLeave:cancelPendingSelectionHold,onClickCapture:ev=>handleMessageBubbleClickCapture(ev,r.m.id),
 onTouchStart:ev=>beginMessageTouchSelectionHold(ev,r.m.id),onTouchMove:handleMessageTouchSelectionMove,
 onTouchEnd:endMessageTouchSelectionHold,onTouchCancel:cancelMessageTouchGesture
 }} /> : albums.hidden.has(r.m.id) ? null : (
                  <div
                    key={r.m.id}
                    data-message-id={r.m.id}
                    data-chat-id={r.m.chatId}
                    className={`msgRow ${r.m.isMine ? "out" : "in"} ${hasMessageSelection ? "selectMode" : ""} ${selectedMessageIds.includes(r.m.id) ? "selected" : ""}`}
                    onMouseDown={(ev) => {
                      beginMouseReplySwipeGesture(ev, r.m.id, r.m.isMine);
                      beginMessageSelectionHold(ev, r.m.id);
                    }}
                    onMouseUp={endMessageSelectionHold}
                    onMouseEnter={(ev) => handleMessageSelectionDragEnter(ev, r.m.id)}
                    onMouseLeave={() => handleReplySwipeMouseLeave(r.m.id)}
                    onMouseMove={(ev) => {
                      handleMessageSelectionDragEnter(ev, r.m.id);
                      handleMouseReplySwipeGestureMove(ev, r.m.id, r.m.isMine);
                    }}
                    onClickCapture={(ev) => handleMessageBubbleClickCapture(ev, r.m.id)}
                    onDoubleClickCapture={(ev) => handleSelectedMessageDoubleClick(ev, r.m.id)}
                    onTouchStart={(ev) => {
                      beginTouchReplySwipeGesture(ev, r.m.id, r.m.isMine);
                      beginMessageTouchSelectionHold(ev, r.m.id);
                    }}
                    onTouchMove={(ev) => {
                      handleMessageTouchSelectionMove(ev);
                      handleTouchReplySwipeGestureMove(ev, r.m.id, r.m.isMine);
                    }}
                    onTouchEnd={endMessageTouchSelectionHold}
                    onTouchCancel={cancelMessageTouchGesture}
                  >
                    {!r.m.isMine ? <span className={`messageAvatarSlot ${avatarEnds.has(r.m.id)?'hasAvatar':'empty'}`} aria-hidden={selectedMessageIds.includes(r.m.id)||undefined}>{avatarEnds.has(r.m.id)?<AvatarNode title={r.m.senderDisplayName} src={r.m.senderAvatarUrl || (chat?.kind === "direct" ? chat.avatarUrl : undefined)} small />:null}</span> : null}
                    <article
                      ref={(node) => {
                        messageNodeRefs.current[r.m.id] = node;
                      }}
                      className={`msgBubble ${r.m.isMine ? "out" : "in"} ${albums.byLeader.has(r.m.id) ? "mediaBubble albumMediaBubble" : r.m.kind !== "text" ? `mediaBubble ${r.m.kind}MediaBubble` : ""} ${replyJumpMessageId === r.m.id ? "replyJumpGlow" : ""} ${selectedMessageIds.includes(r.m.id) ? "selected" : ""}`}
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        ev.stopPropagation();
                        const pending = pendingById.get(r.m.id);
                        if (pending) { if (pending.status === "failed") setFailedPendingSend(pending); return; }
                        openMessageMenuAt(r.m.id, ev.clientX, ev.clientY);
                      }}
                    >
                    {!r.m.isMine ? (
                      <small className="sender">
                        {r.m.senderDisplayName}
                      </small>
                    ) : null}
                    {albums.byLeader.has(r.m.id) ? <MediaAlbum messages={albums.byLeader.get(r.m.id)!} fa={siteLanguage === "fa"} transfer={id=>pendingById.get(id)} downloads={id=>inlineMediaDownloads[id]} onDownload={message=>void downloadInlineMedia(message)} onCancel={cancelInlineDownload} onRevealed={id=>setInlineMediaDownloads(old=>old[id]?.fresh?{...old,[id]:{...old[id],fresh:false}}:old)} motion={renderQuality==='high'||renderQuality==='ultra'} onOpen={message=>{const pending=pendingById.get(message.id);if(pending){if(pending.status === "failed")setFailedPendingSend(pending);return;}openImageViewer(message).catch(() => undefined);}} onMenu={(message,x,y,single)=>{if(!pendingById.has(message.id))openMessageMenuAt(message.id,x,y,single);}}/> : null}
                    {r.m.forwardedFromDisplayName ? (
                      <div className="msgForwardedHead">
                        <span className="msgForwardedLabel">{siteLanguage === "fa" ? "فورواردشده از" : "Forwarded from"}</span>
                        <div className="msgForwardedMeta">
                          <AvatarNode
                            title={r.m.forwardedFromDisplayName}
                            src={r.m.forwardedFromAvatarUrl}
                            small
                          />
                          <span className="msgForwardedName">
                            {r.m.forwardedFromDisplayName || r.m.forwardedFromUsername}
                          </span>
                        </div>
                      </div>
                    ) : null}
                    {r.m.kind!=="text"&&r.m.replyTo&&<button className="msgReplyPreview" onClick={()=>jumpToReplyTarget({messageId:r.m.replyTo!.messageId,author:r.m.replyTo!.author,preview:r.m.replyTo!.preview})}><strong dir="auto">{r.m.replyTo.author}</strong><span dir="auto">{r.m.replyTo.preview}</span></button>}
                    {r.m.kind === "text" && r.m.text ? (() => {
                      const reply = r.m.replyTo?{...r.m.replyTo,author:r.m.replyTo.deleted?(siteLanguage==='fa'?'پیام حذف‌شده':'Deleted message'):r.m.replyTo.author,body:r.m.text||''}:r.m.legacyReply===true?parseReplyText(r.m.text):null;
                      if (!reply) {
                        const channelInvite = parseChannelInviteText(r.m.text);
                        if (channelInvite) {
                          return (
                            <div className="msgChannelInvite">
                              <span className="msgChannelInviteEyebrow">Channel Invite</span>
                              <strong>You are invited to {channelInvite.title}!</strong>
                              <p>Click for join</p>
                              <button
                                type="button"
                                className="msgChannelInviteJoin"
                                onClick={(ev) => {
                                  ev.preventDefault();
                                  ev.stopPropagation();
                                  openChannelInvitePreview(channelInvite.token).catch(() => undefined);
                                }}
                              >
                                Join
                              </button>
                            </div>
                          );
                        }
                        const pieces = messagePartOffsets(r.m.text ?? "", splitTextWithCodeBlocks(r.m.text).flatMap((piece) =>
                          piece.type === "text" ? normalizePlainSegments(piece.content) : [piece]
                        ));
                        if (pieces.length === 1 && pieces[0]?.type === "text") {
                          return <p className="msgText"><MessageText text={pieces[0].content} offset={pieces[0].offset} references={r.m.references} onReference={ref=>void openMessageReference(r.m.id,ref)} /></p>;
                        }
                        return (
                          <>
                            {pieces.map((piece, idx) => {
                              if (piece.type === "text") return <p key={`t-${idx}`} className="msgText"><MessageText text={piece.content} offset={piece.offset} references={r.m.references} onReference={ref=>void openMessageReference(r.m.id,ref)} /></p>;
                                if (piece.type === "copy") return <button key={`cp-${idx}`} type="button" className={`msgCopyLine ${r.m.isMine ? "" : "partner"}`} onClick={() => copyText(piece.content)}>{piece.content}</button>;
                              return (
                                <div key={`c-${idx}`} className="msgCodeBlock">
                                  <div className="msgCodeHead">
                                    <span>{piece.lang}</span>
                                    <button
                                      type="button"
                                      className={`msgCodeCopyBtn ${copiedCodeKey === `${r.m.id}:${idx}` ? "copied" : ""}`}
                                      onClick={() => copyCodeBlock(`${r.m.id}:${idx}`, piece.code)}
                                      title={siteLanguage==="fa"?"کپی کد":"Copy code"}
                                    >
                                      <I p="M9 9h11v12H9zM4 4h11v2H6v9H4z" />
                                    </button>
                                  </div>
                                  <pre><code>{piece.code}</code></pre>
                                </div>
                              );
                            })}
                          </>
                        );
                      }
                      const replyPieces = messagePartOffsets(r.m.text ?? "", splitTextWithCodeBlocks(reply.body).flatMap((piece) =>
                        piece.type === "text" ? normalizePlainSegments(piece.content) : [piece]
                      ),(r.m.text ?? "").length-reply.body.length);
                      return (
                        <>
                          <button
                            type="button"
                            className="msgReplyQuote"
                            onClick={() => jumpToReplyTarget({ messageId:r.m.replyTo?.messageId, author: reply.author, preview: reply.preview, fromMessageId: r.m.id })}
                          >
                            <strong className="msgReplyAuthor">{reply.author}</strong>
                            <span className="msgReplyPreview"><EmojiText text={reply.preview || "Message"} /></span>
                          </button>
                          {reply.body.trim() ? (
                            <>
                              {replyPieces.map((piece, idx) => {
                                if (piece.type === "text") return <p key={`rt-${idx}`} className="msgText"><MessageText text={piece.content} offset={piece.offset} references={r.m.references} onReference={ref=>void openMessageReference(r.m.id,ref)} /></p>;
                                if (piece.type === "copy") return <button key={`rcp-${idx}`} type="button" className={`msgCopyLine ${r.m.isMine ? "" : "partner"}`} onClick={() => copyText(piece.content)}>{piece.content}</button>;
                                return (
                                  <div key={`rc-${idx}`} className="msgCodeBlock">
                                    <div className="msgCodeHead">
                                      <span>{piece.lang}</span>
                                      <button
                                        type="button"
                                        className={`msgCodeCopyBtn ${copiedCodeKey === `${r.m.id}:reply:${idx}` ? "copied" : ""}`}
                                        onClick={() => copyCodeBlock(`${r.m.id}:reply:${idx}`, piece.code)}
                                        title={siteLanguage==="fa"?"کپی کد":"Copy code"}
                                      >
                                        <I p="M9 9h11v12H9zM4 4h11v2H6v9H4z" />
                                      </button>
                                    </div>
                                    <pre><code>{piece.code}</code></pre>
                                  </div>
                                );
                              })}
                            </>
                          ) : null}
                        </>
                      );
                    })() : null}
                    {!albums.byLeader.has(r.m.id) && r.m.kind === "image" && r.m.fileUrl ? (() => {
                      const dl=inlineMediaDownloads[r.m.id],ready=r.m.isMine||dl?.status==='ready';
                      const downloading=dl?.status==='downloading';
                      const progress=Math.max(0,Math.min(100,dl?.progress??0));
                      const statusLabel=downloading ? (siteLanguage==='fa'?`در حال دانلود ${progress}٪`:`Downloading ${progress}%`) : dl?.status==='error' ? (siteLanguage==='fa'?'تلاش دوباره':'Retry download') : (siteLanguage==='fa'?'برای دانلود بزن':'Tap to download');
                      return <PhotoSurface label={siteLanguage==='fa'?'عکس':'Image'} key={r.m.id} preview={r.m.previewUrl} src={ready?(dl?.objectUrl||r.m.fileUrl):undefined} ready={ready} fresh={dl?.fresh} motion={renderQuality==='high'||renderQuality==='ultra'} width={r.m.previewWidth} height={r.m.previewHeight} alt={r.m.fileName??'image'} onRevealed={()=>{if(dl?.fresh)setInlineMediaDownloads(old=>old[r.m.id]?.fresh?{...old,[r.m.id]:{...old[r.m.id],fresh:false}}:old);}} onMissing={()=>markMediaMissing(r.m.fileUrl)} onOpen={event=>{
                        if(suppressMediaOpenRef.current){suppressMediaOpenRef.current=false;event.preventDefault();event.stopPropagation();return;}
                        void openImageViewer(r.m);
                      }}>
                        <button type="button" className={`mediaDownloadButton ${downloading?'downloading':''}`} style={{'--download-progress':`${progress}%`} as CSSProperties} onClick={()=>downloading?cancelInlineDownload(r.m.id):void downloadInlineMedia(r.m).catch(()=>undefined)} title={statusLabel} aria-label={downloading?(siteLanguage==='fa'?'لغو دانلود':'Cancel download'):statusLabel}>
                          <span className="mediaDownloadRing" aria-hidden="true"/>
                          <span className="mediaDownloadIcon"><I p={downloading?'M6 6l12 12M18 6L6 18':'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14'}/></span>
                        </button>
                        <small className="mediaTransferMeta">{r.m.fileSize!==undefined?<span className="mediaTransferSize" dir="ltr">{formatFileSize(r.m.fileSize)}</span>:null}<span>{statusLabel}</span></small>
                      </PhotoSurface>;
                    })() : null}
                    {!albums.byLeader.has(r.m.id) && r.m.kind === "video" && r.m.fileUrl ? (() => {
                      const dl = inlineMediaDownloads[r.m.id];
                      const isPartner = !r.m.isMine;
                      const isReady = !isPartner || dl?.status === "ready";
                      const readyUrl = dl?.objectUrl || r.m.fileUrl;
                      if (!isReady) {
                        const progress = Math.max(0, Math.min(100, dl?.progress ?? 0));
                        const statusLabel = dl?.status === "downloading"
                          ? (siteLanguage === "fa" ? `در حال دانلود ${progress}٪` : `Downloading ${progress}%`)
                          : dl?.status === "error"
                            ? (siteLanguage === "fa" ? "دوباره امتحان کن" : "Retry download")
                            : (siteLanguage === "fa" ? "برای دانلود بزن" : "Tap to download");
                        const previewSrc = r.m.previewUrl;
                        return (
                          <div className="mediaDownloadCard video"><span className="mediaKindBadge">{siteLanguage==='fa'?'ویدیو':'Video'}</span>
                            {previewSrc ? (
                              <img
                                className="mediaDownloadBlurPreview"
                                src={previewSrc}
                                alt=""
                                draggable={false}
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <div className="mediaDownloadBlurPreviewFallback" aria-hidden="true" />
                            )}
                            <div className="mediaDownloadBackdrop" aria-hidden="true" />
                            <button
                              type="button"
                              className={`mediaDownloadButton ${dl?.status === "downloading" ? "downloading" : ""}`}
                              style={{ ["--download-progress" as "--download-progress"]: `${progress}%` } as CSSProperties}
                              onClick={() => dl?.status==='downloading' ? cancelInlineDownload(r.m.id) : void downloadInlineMedia(r.m).catch(() => undefined)}
                              title={statusLabel}
                              aria-label={dl?.status==='downloading'?(siteLanguage==='fa'?'لغو دانلود':'Cancel download'):statusLabel}
                            >
                              <span className="mediaDownloadRing" aria-hidden="true" />
                              <span className="mediaDownloadIcon">
                                <I p={dl?.status==='downloading'?"M6 6l12 12M18 6L6 18":"M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14"} />
                              </span>
                            </button>
                            <small className="mediaTransferMeta">{r.m.fileSize !== undefined ? <span className="mediaTransferSize" dir="ltr">{formatFileSize(r.m.fileSize)}</span> : null}<span>{statusLabel}</span></small>
                          </div>
                        );
                      }
                      return (
                        <div className="videoBox"><span className="mediaKindBadge">{siteLanguage==='fa'?'ویدیو':'Video'}</span>
                          <BrandedVideo src={readyUrl} fallbackSrc={r.m.fileUrl} poster={r.m.previewUrl} controls playsInline /><button type="button" className="mediaExpandButton" aria-label={siteLanguage === "fa" ? "باز کردن ویدیو" : "Open video"} onClick={() => void openImageViewer(r.m)}><I p="m9 5 10 7-10 7V5Z" /></button>
                        </div>
                      );
                    })() : null}
                    {r.m.kind === "file" && r.m.fileUrl ? isMusicAttachment(r.m)?<MusicMessage key={r.m.id} message={r.m} userId={me?.id} fa={siteLanguage==="fa"} quality={renderQuality}/>:renderFileInlineCard(r.m) : null}
                    {r.m.text&&<MessageVideoEmbed text={r.m.text} fa={siteLanguage==="fa"}/>}
                    {r.m.kind === "voice" && r.m.fileUrl ? <VoicePlayer motion={renderQuality!=="low"} fa={siteLanguage === "fa"} src={r.m.fileUrl} dur={r.m.durationSec} mine={r.m.isMine} waveform={r.m.waveform} /> : null}
                    {r.m.kind !== "text" && r.m.text?.trim() ? (
                      <p className="msgMediaCaption"><MessageText text={r.m.text ?? ""} references={r.m.references} onReference={ref=>void openMessageReference(r.m.id,ref)} /></p>
                    ) : null}
                    {(r.m.reactions?.length ?? 0) > 0 ? (
                      <div className="msgReactionRow">
                        {r.m.reactions.map((reaction) => (
                          <button
                            type="button"
                            key={reaction.emoji}
                            className={`msgReactionChip ${reaction.reactedByMe ? "mine" : ""} ${reactionPulseKey === `${r.m.id}:${reaction.emoji}` ? "pulse" : ""}`}
                            onClick={() => reactToMessage(r.m.id, reaction.emoji).catch(() => undefined)}
                            disabled={!canReactInCurrentChat}
                          >
                            <span className="msgReactionEmoji"><EmojiText text={reaction.emoji} /></span>
                            {reaction.count > 1 ? <span className="msgReactionCount">{reaction.count}</span> : null}
                            {(reaction.reactors?.length ?? 0) > 0 ? (
                              <span className="msgReactionActors" aria-hidden="true">
                                {(reaction.reactors ?? []).slice(0, reaction.count > 3 ? 2 : 3).map((actor) => (
                                  <span key={actor.userId} className="msgReactionActor" title={actor.displayName}>
                                    <AvatarImage src={actor.avatarUrl} identity={actor.userId} alt={actor.displayName} />
                                  </span>
                                ))}
                                {reaction.count > 3 ? (
                                  <span className="msgReactionActor msgReactionActorMore" title={`${reaction.count} reactions`}>+</span>
                                ) : null}
                              </span>
                            ) : null}
                          </button>
                        ))}
                      </div>
                    ) : null}
                    <div className="msgMeta">{renderMessageQuickActions(r.m)}<button className="mobileMessageMore" type="button" aria-label={siteLanguage === "fa" ? "گزینه‌های پیام" : "Message options"} onClick={event => { event.stopPropagation(); const box = event.currentTarget.getBoundingClientRect(); openMessageMenuAt(r.m.id, box.left, box.top); }}><I p="M5 12h.01M12 12h.01M19 12h.01" /></button>{r.m.editedAt&&<span className="messageEdited" title={new Date(r.m.editedAt).toLocaleString(siteLanguage==='fa'?'fa-IR':'en')}>{siteLanguage==='fa'?'ویرایش‌شده':'edited'}</span>}{(r.m.kind==="file"||r.m.kind==="voice")&&<small className="messageMediaType">{r.m.kind==='voice'?(siteLanguage==='fa'?'صوت':'Audio'):(siteLanguage==='fa'?'فایل':'File')}</small>}<time>{t(r.m.createdAt)}</time>{r.m.isMine ? renderAlbumDeliveryStatus(r.m) : null}</div>
                    </article>
                    {r.m.isMine ? <span className={`messageAvatarSlot ${avatarEnds.has(r.m.id)?'hasAvatar':'empty'}`} aria-hidden={selectedMessageIds.includes(r.m.id)||undefined}>{avatarEnds.has(r.m.id)?<AvatarNode title={me?.displayName ?? "You"} src={me?.avatarUrl} small />:null}</span> : null}
                    {hasMessageSelection ? (
                      <button
                        type="button"
                        className={`msgSelectSlot ${selectedMessageIds.includes(r.m.id) ? "selected" : ""}`}
                        aria-pressed={selectedMessageIds.includes(r.m.id)}
                        aria-label={selectedMessageIds.includes(r.m.id) ? "Deselect message" : "Select message"}
                        onClick={(ev) => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          toggleMessageSelection(r.m.id);
                        }}
                      >
                        <I p="M5 12.5l4 4L19 7.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
              </div>
              {accountDeletionPending ? (
                <div className="chatBlockOverlay accountDeleting" role="status" aria-live="polite">
                  <div className="chatBlockPrompt accountDeletePrompt">
                    <span className="chatBlockIcon accountDeleteIcon" aria-hidden="true">
                      <I p="M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.5 8.5l7 7M15.5 8.5l-7 7" />
                    </span>
                    <strong>Your account is being deleted</strong>
                    <p>Chats are locked. Account deletion in <b>{accountDeletionCountdown}</b>.</p>
                    <button
                      type="button"
                      className="chatBlockAction accountDeleteCancel tiltButton"
                      disabled={deleteAccountBusy||!canManageSecurity}
                      onMouseMove={handleTiltButtonMouseMove}
                      onMouseLeave={handleTiltButtonMouseLeave}
                      onClick={() => cancelDeleteAccount().catch(() => undefined)}
                    >
                      {deleteAccountBusy ? "Canceling..." : "Cancel Account Deletion"}
                    </button>
                  </div>
                </div>
              ) : directChatBlockMode ? (
                <div className={`chatBlockOverlay ${directChatBlockMode}`} role="status" aria-live="polite">
                  <div className="chatBlockPrompt">
                    <span className="chatBlockIcon" aria-hidden="true">
                      <I p={directChatBlockMode === "blockedByMe" ? "M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.5 8.5l7 7M15.5 8.5l-7 7" : "M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.8 12h6.4"} />
                    </span>
                    <strong>{directChatBlockTitle}</strong>
                    <p>{directChatBlockBody}</p>
                    {directChatBlockMode === "blockedByMe" ? (
                      <button
                        type="button"
                        className="chatBlockAction tiltButton"
                        onMouseMove={handleTiltButtonMouseMove}
                        onMouseLeave={handleTiltButtonMouseLeave}
                        onClick={() => updateCurrentPeerBlock("unblock").catch(() => undefined)}
                      >
                        {siteLanguage === "fa" ? "رفع مسدودی کاربر" : "Unblock User"}
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
              {showScrollBottomButton ? (
                <button
                  type="button"
                  className="scrollToBottomBtn"
                  aria-label="Scroll to latest messages"
                  onClick={() => {
                    const wrap = mref.current;
                    if (!wrap) return;
                    chatScroll.pending.current=null;
                    wrap.scrollTo({ top: wrap.scrollHeight, behavior: renderQuality === "low" || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                    shouldStickToBottomRef.current = true;
                    newMessagesBelowCountRef.current = 0;
                    setNewMessagesBelowCount(0);
                    scrollToLatestInProgressRef.current = wrap.scrollHeight - wrap.scrollTop - wrap.clientHeight >= 12;
                    if (!scrollToLatestInProgressRef.current) setShowScrollBottomButton(false);
                    markCurrentChatSeen().catch(() => undefined);
                  }}
                >
                  {newMessagesBelowCount > 0 ? (
                    <span className="scrollToBottomBadge">{newMessagesBelowCount > 99 ? "99+" : newMessagesBelowCount}</span>
                  ) : null}
                  <I p="M6 9l6 6 6-6" />
                </button>
              ) : null}
            </div>

            <footer className={`tgComposerWrap ${composerInteractionLocked ? "blocked" : ""} ${accountDeletionPending ? "accountDeleting" : ""}`}>
              {transferProgressPct !== null ? (
                <div className="uploadProgress">
                  <button
                    type="button"
                    className="uploadProgressCancel"
                    aria-label={`Cancel ${transferProgressKind}`}
                    title={`Cancel ${transferProgressKind}`}
                    onClick={() => transferCancelRef.current?.()}
                  >
                    <I p="M6 6l12 12M18 6L6 18" />
                  </button>
                  <div className="uploadProgressMeta">
                    <span className="uploadProgressName">{transferProgressKind === "upload" ? "Uploading" : "Downloading"} {transferProgressLabel}</span>
                    <span>{transferProgressPct}%</span>
                  </div>
                  <div className="uploadProgressTrack">
                    <span style={{ width: `${transferProgressPct}%` }} />
                  </div>
                </div>
              ) : null}
              {replyTo ? (
                <div className="replyBar">
                  <div>
                    <strong>Replying to {replyTo.senderDisplayName}</strong>
                    <span><EmojiText text={getReplyMessagePreview(replyTo, 80)} /></span>
                  </div>
                  <button onClick={() => setReplyTo(null)} aria-label="Close reply bar">
                    <I p="M6 6l12 12M18 6L6 18" />
                  </button>
                </div>
              ) : null}
              {editingMessageId ? (
                <div className="replyBar edit">
                  <div>
                    <strong>Editing message</strong>
                    <span>Press send to save changes.</span>
                  </div>
                  <button onClick={() => { setEditingMessageId(null); composerDraft.restore(); }} aria-label="Close edit bar">
                    <I p="M6 6l12 12M18 6L6 18" />
                  </button>
                </div>
              ) : null}
              {emojiOpen && isMobileViewport ? <div className="mobileEmojiSlot"><EmojiPicker fa={siteLanguage === "fa"} onSelect={e=>{if(reactionPickerTarget){void reactToMessage(reactionPickerTarget,e).catch(()=>undefined);setReactionPickerTarget(null);setEmojiOpen(false);}else textAreaRef.current?.insert(e);}} onClose={()=>{setReactionPickerTarget(null);setEmojiOpen(false);}} /></div> : null}

              {attachOpen ? (
                <div className="attachMenu">
                  {ATTACH_MENU.map((item) => (
                    <button key={item.label} onClick={() => { documentUploadRef.current=item.label === "File"; if(fref.current){ fref.current.accept=documentUploadRef.current ? "" : "image/*,video/*"; fref.current.click(); } }}>
                      <I p={item.path} />
                      <span>{item.label}</span>
                    </button>
                  ))}
                </div>
              ) : null}

              <div className="tgComposer" data-recording={voiceActive ? "true" : undefined}>
                <button className="iconCircle" aria-label={siteLanguage === "fa" ? "ایموجی" : "Emoji"} aria-expanded={emojiOpen} disabled={composerInteractionLocked || voiceActive} onClick={() => { setReactionPickerTarget(null);setEmojiOpen((v) => !v); setAttachOpen(false); }}><I p="M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM9 10h.01M15 10h.01M8 14.5c.9 1.4 2.2 2.2 4 2.2s3.1-.8 4-2.2" /></button>
                <div className="tgComposerField">
                  {voiceActive ? (
                    <div className="voiceRecordingState">
                      <span className="voiceRecordingLabel" role="status" dir="auto"><span className="voiceRecordingDot" aria-hidden="true" /><span className="voiceRecordingLabelText">{voiceRecording.starting ? (siteLanguage === "fa" ? "در انتظار میکروفون…" : "Waiting for microphone…") : (siteLanguage === "fa" ? "در حال ضبط" : "Recording")}</span></span>
                      {rec && <><time className="voiceRecordingTime" dir="ltr">{recordingTime}</time><RecordingWaveform ref={voiceMeterRef} fa={siteLanguage==='fa'} light={renderQuality==='low'}/></>}
                    </div>
                  ) : (
                    <MessageEditor key={`${me.id}:${cid}`} ref={textAreaRef} value={text} onChange={composerDraft.change}
                      placeholder={accountDeletionPending ? "Account deletion is scheduled." : channelComposerLocked ? "You cannot chat in this channel." : directChatBlockMode === "blockedByMe" ? (siteLanguage === "fa" ? "این کاربر رو مسدود کردی." : "You blocked this user.") : directChatBlockMode === "blockedMe" ? "Messaging is unavailable." : "Message"}
                      disabled={composerInteractionLocked} onPasteFiles={files=>{const error=validateUploadFiles(files);if(error){setCerr(error);return;}openUploadComposeForFile(files[0],undefined,files,false);}} onFocus={() => { setEmojiOpen(false); setAttachOpen(false); }} onSend={() => { sendText().catch(() => undefined); }} />
                  )}
                </div>
                <input ref={fref} className="hidden" type="file" multiple onChange={onFile} disabled={composerInteractionLocked} />
                {voiceActive ? <button type="button" className="iconCircle voiceRecordingCancel" onClick={voiceRecording.cancel} aria-label={siteLanguage === "fa" ? "لغو ضبط ویس" : "Cancel voice recording"}><UiIcon name="trash" /></button> : <button className="iconCircle" aria-label={siteLanguage === "fa" ? "پیوست فایل" : "Attach file"} aria-expanded={attachOpen} disabled={composerInteractionLocked} onClick={() => { setAttachOpen((v) => !v); setEmojiOpen(false); }}><I p="M8 12.4l7-7a3.2 3.2 0 114.5 4.5l-8.8 8.8a5 5 0 11-7.1-7.1l8.8-8.8" /></button>}
                <button type="button" className={`sendCircle ${rec ? "rec" : ""}`} onPointerDown={event=>{if(text.trim())event.preventDefault();}} aria-label={rec ? (siteLanguage === "fa" ? "توقف و ارسال ویس" : "Stop and send voice") : voiceRecording.starting ? (siteLanguage === "fa" ? "در انتظار میکروفون" : "Waiting for microphone") : text.trim() ? (siteLanguage === "fa" ? "ارسال پیام" : "Send message") : (siteLanguage === "fa" ? "ضبط ویس" : "Record voice")} disabled={sending || composerInteractionLocked || voiceRecording.starting} onClick={() => { if (rec) voiceRecording.finish(); else if (text.trim()) void sendText().catch(() => undefined); else void voiceRecording.start(); }}>
                  {rec ? <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg> : text.trim() ? <I p="M3 11.9l16.8-7-4.9 14.7-4.1-6.3-7.8-1.4zM19.8 4.9l-9 8.4" /> : <CallIcon name="mic"/>}
                </button>
              </div>
            </footer>
          </>
        ) : <div className="emptyMain">Select a chat</div>) : null}
      </section>

        {myAccountAvatarPromptOpen && <AvatarEditor current={avatarSrc} fa={siteLanguage === "fa"} draft={avatarDraft} busy={avatarBusy} error={avatarEditorError} onChange={draft => { setAvatarDraft(draft); setAvatarEditorError(""); }} onUpload={() => avatarFileRef.current?.click()} onClose={() => setMyAccountAvatarPromptOpen(false)} onSave={() => saveAvatarDraft()} />}

              <input
                ref={avatarFileRef}
                className="hidden"
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    openAvatarCropForFile(f);
                  }
                  e.target.value = "";
                }}
              />

      {dragUploadOverlayOpen ? (
        <div className="dragUploadOverlay" aria-live="polite" aria-label="Drop upload area">
          <div ref={dragUploadCardRef} className={`dragUploadCard ${dragUploadWarning ? "warning" : ""} ${dragUploadWarningPulse ? "pulse" : ""}`}>
            <svg
              className="dragUploadCardBorder"
              viewBox={`0 0 ${dragUploadBorderSize.width} ${dragUploadBorderSize.height}`}
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <rect
                className="dragUploadCardBorderRect"
                x="1.5"
                y="1.5"
                width={Math.max(1, dragUploadBorderSize.width - 3)}
                height={Math.max(1, dragUploadBorderSize.height - 3)}
                rx="14"
                ry="14"
                pathLength={74}
              />
            </svg>
            <strong>{siteLanguage === "fa" ? "اینجا رها کن!" : "Drop here!"}</strong>
            <p>{dragUploadWarning || (siteLanguage === "fa" ? "فایل‌ها را برای ارسال اینجا رها کن" : "Drop files here to upload")}</p>
            <div className="dragUploadActions">
              <button type="button" className="dragUploadCancel" onClick={resetDragUploadOverlay}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <span className="dragUploadWarningIndicator" title="Uploads are limited to 30 MB total">30 MB max</span>
            </div>
          </div>
        </div>
      ) : null}

      <AdminSupportIntro userId={me.id} chatId={cid} active={Boolean(chat?.isAdminSupport&&!chat.supportCustomerId&&!me.chatModeration)} fa={siteLanguage==='fa'}/>
      {adminForwardConfirm&&<div className="groupModalBack adminForwardConfirmBack"><section className="groupModal actionModal" role="dialog" aria-modal="true" aria-label={siteLanguage==='fa'?'تأیید فوروارد برای Admin':'Confirm forwarding to Admin'}><h3>{siteLanguage==='fa'?'برای Admin هم ارسال شود؟':'Forward to Admin too?'}</h3><p>{siteLanguage==='fa'?'Admin هم بین گیرنده‌های انتخاب‌شده است. می‌خواهی این پیام‌ها را برای تیم پشتیبانی بفرستی؟':'Admin is among your selected recipients. Do you want to forward these messages to the support team?'}</p><footer><button className="secondaryBtn" onClick={()=>setAdminForwardConfirm(false)}>{siteLanguage==='fa'?'نه':'No'}</button><button className="primaryBtn" onClick={()=>void submitForwardModal(true)}>{siteLanguage==='fa'?'بله، ارسال کن':'Yes, forward'}</button></footer></section></div>}
      <ExternalLinkGuard uid={me?.id||''} fa={siteLanguage==='fa'} theme={colorTheme}/>{/* External navigation is confirmed before any new tab is opened. */}
              <LiveCallExperience uid={me.id} premium={!!me.premium} fa={siteLanguage==="fa"} theme={colorTheme} quality={renderQuality} request={liveCallRequest} onChat={setCid}/>
      <MediaRuntime userId={me.id} onClear={()=>{Object.values(inlineMediaDownloadsRef.current).forEach(item=>{if(item.objectUrl)URL.revokeObjectURL(item.objectUrl);});setInlineMediaDownloads({});}}/><audio ref={remoteAudioRef} autoPlay playsInline />

      {pendingUploadCompose ? <UploadComposer files={pendingUploadCompose.files} asDocument={pendingUploadCompose.asDocument} fa={siteLanguage === "fa"} onClose={closePendingUploadCompose} onSend={submitUploadCompose} /> : null}

      {failedPendingSend ? (
        <div className="uploadComposeBack pendingSendPromptBack" onClick={() => setFailedPendingSend(null)}>
          <section className="uploadComposeModal pendingSendPrompt" onClick={(ev) => ev.stopPropagation()}>
            <header>
              <h3>{uiLabel("Send failed",siteLanguage==="fa")}</h3>
              <button
                type="button"
                className="iconCircle"
                onClick={() => setFailedPendingSend(null)}
                aria-label="Close retry prompt"
              >
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p>{uiLabel(failedPendingSend.error || "This message could not be sent. Would you like to try again?",siteLanguage==="fa")}</p>
            <footer>
              <button
                className="secondaryBtn"
                onClick={() => cancelPendingInlineUpload(failedPendingSend.id)}
              >
                Cancel
              </button>
              <button
                className="uploadComposeSendBtn"
                onClick={() => retryPendingInlineUpload(failedPendingSend).catch(() => undefined)}
                disabled={sending}
              >
                <I p="M4 4v6h6M20 20v-6h-6M6.3 17.7A8 8 0 0 0 18.8 15M17.7 6.3A8 8 0 0 0 5.2 9" />
                <span>{uiLabel("Retry",siteLanguage==="fa")}</span>
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {savingProfile ? (
        <div className="saveProfileOverlay" role="status" aria-live="polite" aria-label="Saving profile changes">
          <div className="saveProfileOverlayCard">
            <div className="saveProfileLoaderOrbit" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <strong>{uiLabel("Saving profile...",siteLanguage==="fa")}</strong>
          </div>
        </div>
      ) : null}

      {avatarCropState ? (
        <div className="avatarCropBack" onClick={() => { if (!avatarCropSaving) closeAvatarCrop(); }}>
          <section className="avatarCropModal" onClick={(ev) => ev.stopPropagation()}>
            <header>
              <h3>{uiLabel("Crop Profile Photo",siteLanguage==="fa")}</h3>
              <button
                type="button"
                className="iconCircle"
                aria-label="Close crop dialog"
                onClick={() => closeAvatarCrop()}
                disabled={avatarCropSaving}
              >
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p>{uiLabel("Drag to move the photo. Use mouse wheel or pinch to zoom.",siteLanguage==="fa")}</p>
            <div className="avatarCropFrameWrap">
              <div
                ref={avatarCropFrameRef}
                className={`avatarCropFrame ${avatarCropDragging ? "dragging" : ""}`}
                onWheel={handleAvatarCropWheel}
                onMouseDown={handleAvatarCropMouseDown}
                onTouchStart={handleAvatarCropTouchStart}
                onTouchMove={handleAvatarCropTouchMove}
                onTouchEnd={handleAvatarCropTouchEnd}
                onTouchCancel={handleAvatarCropTouchCancel}
              >
                <img
                  ref={avatarCropImageRef}
                  src={avatarCropState.src}
                  alt="Selected profile image"
                  draggable={false}
                  onLoad={(ev) => {
                    setAvatarCropImageMeta({
                      width: ev.currentTarget.naturalWidth || ev.currentTarget.width || 1,
                      height: ev.currentTarget.naturalHeight || ev.currentTarget.height || 1
                    });
                    measureAvatarCropFrame();
                  }}
                  style={{
                    width: `${avatarCropBaseSize.width}px`,
                    height: `${avatarCropBaseSize.height}px`,
                    transform: `translate(-50%, -50%) translate3d(${avatarCropPan.x}px, ${avatarCropPan.y}px, 0) scale(${avatarCropZoom})`
                  }}
                />
                <span className="avatarCropMask" aria-hidden="true" />
              </div>
            </div>
            <div className="avatarCropZoomRow">
              <button
                type="button"
                className="iconCircle"
                aria-label="Zoom out"
                onClick={() => applyAvatarCropZoom(avatarCropZoomRef.current - AVATAR_CROP_ZOOM_STEP)}
                disabled={avatarCropSaving}
              >
                <I p="M6 12h12" />
              </button>
              <input
                type="range"
                min={AVATAR_CROP_ZOOM_MIN}
                max={AVATAR_CROP_ZOOM_MAX}
                step={0.01}
                value={avatarCropZoom}
                onChange={(ev) => applyAvatarCropZoom(Number(ev.target.value))}
                disabled={avatarCropSaving}
                aria-label="Zoom"
              />
              <button
                type="button"
                className="iconCircle"
                aria-label="Zoom in"
                onClick={() => applyAvatarCropZoom(avatarCropZoomRef.current + AVATAR_CROP_ZOOM_STEP)}
                disabled={avatarCropSaving}
              >
                <I p="M6 12h12M12 6v12" />
              </button>
            </div>
            <footer>
              <button className="secondaryBtn" onClick={() => closeAvatarCrop()} disabled={avatarCropSaving}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn" onClick={() => saveAvatarCropAndUpload().catch(() => undefined)} disabled={avatarCropSaving || avatarBusy}>
                {avatarCropSaving || avatarBusy ? "Saving..." : "Save"}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {imageViewer ? (
        <div className="imageViewerBack" onClick={() => closeImageViewer()}>
          <button
            type="button"
            className="imageViewerCloseBtn"
            aria-label="Close image viewer"
            onClick={(ev) => {
              ev.stopPropagation();
              closeImageViewer();
            }}
          >
            {"\u00D7"}
          </button>




          {imageViewer.mediaCount>1&&<><button type="button" className="albumViewerArrow previous" disabled={imageViewer.mediaIndex<=1} aria-label={siteLanguage==='fa'?'عکس قبلی آلبوم':'Previous album item'} onClick={event=>{event.stopPropagation();navigateViewerAlbum(-1);}}><I p="M15 5l-7 7 7 7"/></button><button type="button" className="albumViewerArrow next" disabled={imageViewer.mediaIndex>=imageViewer.mediaCount} aria-label={siteLanguage==='fa'?'عکس بعدی آلبوم':'Next album item'} onClick={event=>{event.stopPropagation();navigateViewerAlbum(1);}}><I p="M9 5l7 7-7 7"/></button></>}
          <section className="imageViewerPanel" onClick={(ev) => ev.stopPropagation()}>
            <div
              ref={imageViewerFrameRef}
              className={`imageViewerFrame ${imageViewerZoom > 0 ? "canPan" : ""} ${imageViewerDragging ? "panning" : ""}`}
              onWheel={imageViewer.kind=== "image" ? handleImageViewerWheel : undefined}
              onMouseMove={handleImageViewerFrameMouseMove}
              onMouseDown={imageViewer.kind=== "image" ? handleImageViewerFrameMouseDown : undefined}
              onMouseLeave={handleImageViewerFrameMouseLeave}
              onTouchStart={imageViewer.kind=== "image" ? handleImageViewerFrameTouchStart : undefined}
              onTouchMove={imageViewer.kind=== "image" ? handleImageViewerFrameTouchMove : undefined}
              onTouchEnd={imageViewer.kind=== "image" ? handleImageViewerFrameTouchEnd : undefined}
              onTouchCancel={imageViewer.kind=== "image" ? handleImageViewerFrameTouchCancel : undefined}
            >
              {imageViewer.kind === "video" ? <BrandedVideo expandedControls className="mediaViewerVideo" src={imageViewer.url} fallbackSrc={imageViewer.originalUrl} controls autoPlay playsInline /> : (
              <img
                ref={imageViewerImageRef}
                src={imageViewer.url}
                alt={imageViewer.alt}
                draggable={false}
                onLoad={handleImageViewerImageLoad}
                style={{ transform: `translate3d(${imageViewerPan.x}px, ${imageViewerPan.y}px, 0) scale(${getImageViewerScale(imageViewerZoom)})` }}
              />              )}

            </div>
          </section>
          <footer className="mediaViewerDetails" dir={siteLanguage === "fa" ? "rtl" : "ltr"} onClick={event => event.stopPropagation()}>
            <strong>{imageViewer.kind === "video" ? siteLanguage === "fa" ? "ویدیو" : "Video" : siteLanguage === "fa" ? "عکس" : "Photo"}{imageViewer.mediaCount > 0 ? ` ${imageViewer.mediaIndex} ${siteLanguage === "fa" ? "از" : "of"} ${imageViewer.mediaCount}` : ""}{imageViewer.group ? <> · <bdi>{imageViewer.chatTitle}</bdi></> : null}</strong>
            <span><bdi>{imageViewer.senderName}</bdi> · <time dateTime={imageViewer.createdAt}>{new Intl.DateTimeFormat(siteLanguage === "fa" ? "fa-IR" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(imageViewer.createdAt))}</time></span>
          </footer>

        </div>
      ) : null}

      {messageMenu ? (
        <>
          {canReactInCurrentChat ? (
            <div
              className="msgReactionPicker msgReactionPickerDock tiltSurface"
              style={messageReactionDockStyle ?? undefined}
              data-reaction-for={messageMenu.messageId}
              onClick={(e) => e.stopPropagation()}
              onMouseMove={handleTiltSurfaceMouseMove}
              onMouseLeave={handleTiltSurfaceMouseLeave}
            >
              {MESSAGE_REACTIONS.map((emoji) => (
                <button key={emoji} className="tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => reactToMessage(messageMenu.messageId, emoji).catch(() => undefined)}><EmojiText text={emoji} /></button>
              ))}
              <button className="reactionMore" aria-label={siteLanguage==='fa'?"ری‌اکشن بیشتر":"More reactions"} onClick={()=>{setReactionPickerTarget(messageMenu.messageId);setEmojiOpen(true);setMobileSide(false);setMessageMenu(null);}}><I p="M12 5v14M5 12h14"/></button>
            </div>
          ) : null}
          {(
            <div
              className={`ctxMenu tiltSurface ${isMobileViewport ? "mobileMessageMenu" : ""}`}
              style={messageMenuStyle ?? undefined}
              onClick={(e) => e.stopPropagation()}
              onMouseMove={handleTiltSurfaceMouseMove}
              onMouseLeave={handleTiltSurfaceMouseLeave}
            >
              <button className="ctxMenuAction tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => openMessageContextAction("reply", messageMenu.messageId)}>
                <MessageActionIcon type="reply" />
                <span className="ctxMenuLabel">{uiLabel("Reply",siteLanguage==="fa")}</span>
              </button>
              {menuMessage?.isMine && menuMessage.kind === "text" ? (
                <button className="ctxMenuAction tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => openMessageContextAction("edit", messageMenu.messageId)}>
                  <MessageActionIcon type="edit" />
                  <span className="ctxMenuLabel">{uiLabel("Edit",siteLanguage==="fa")}</span>
                </button>
              ) : null}
              {menuMessage && getMessageCopyValue(menuMessage).length > 0 ? (
                <button className="ctxMenuAction tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => openMessageContextAction("copy", messageMenu.messageId)}>
                  <MessageActionIcon type="copy" />
                  <span className="ctxMenuLabel">{uiLabel("Copy",siteLanguage==="fa")}</span>
                </button>
              ) : null}
              {menuMessage?.fileUrl && menuMessage.kind!=="voice" ? (
                <button className="ctxMenuAction tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => openMessageContextAction("download", messageMenu.messageId)}>
                  <MessageActionIcon type="download" />
                  <span className="ctxMenuLabel">{uiLabel("Download",siteLanguage==="fa")}</span>
                </button>
              ) : null}
              <button className="ctxMenuAction tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => openMessageContextAction("forward", messageMenu.messageId)}>
                <MessageActionIcon type="forward" />
                <span className="ctxMenuLabel">{uiLabel("Forward",siteLanguage==="fa")}</span>
              </button>
              <button className="ctxMenuAction danger tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => openMessageContextAction("delete", messageMenu.messageId)}>
                <MessageActionIcon type="delete" />
                <span className="ctxMenuLabel">{uiLabel("Delete",siteLanguage==="fa")}</span>
              </button>
            </div>
          )}
        </>
      ) : null}

      {chatCtxMenu ? (
        <div
          className="ctxMenu tiltSurface"
          style={chatMenuStyle ?? undefined}
          onClick={(e) => e.stopPropagation()}
          onMouseMove={handleTiltSurfaceMouseMove}
          onMouseLeave={handleTiltSurfaceMouseLeave}
        >
          <button className="tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => { switchChatWithAnim(chatCtxMenu.chatId); setChatCtxMenu(null); }}><span className="ctxMenuIcon"><UiIcon name="chats"/></span><span>{uiLabel("Open Chat",siteLanguage==="fa")}</span></button>
          {chatCtxMenuItem?.peerUserId&&chatCtxMenuItem.peerUserId!==me.id&&<button className="tiltButton" onClick={()=>{setReportTarget({userId:chatCtxMenuItem.peerUserId!,name:chatCtxMenuItem.title,chatId:chatCtxMenuItem.id});setChatCtxMenu(null);}}><span className="ctxMenuIcon"><UiIcon name="shield"/></span><span>{siteLanguage==='fa'?'گزارش کاربر':'Report user'}</span></button>}
          {chatCtxMenuItem?.kind==='channel'&&<><button className="tiltButton" onClick={()=>{setChannelPanelAction(null);setChannelPanelId(chatCtxMenuItem.id);setChatCtxMenu(null);}}><span className="ctxMenuIcon"><UiIcon name="settings"/></span><span>{siteLanguage==='fa'?'اطلاعات و تنظیمات کانال':'Channel settings'}</span></button>{chatCtxMenuItem.channelOwnerId!==me.id&&<button className="tiltButton" onClick={()=>{setReportTarget({channel:true,userId:'',name:chatCtxMenuItem.title,chatId:chatCtxMenuItem.id});setChatCtxMenu(null);}}><span className="ctxMenuIcon"><UiIcon name="flag"/></span><span>{siteLanguage==='fa'?'گزارش کانال':'Report channel'}</span></button>}<button className="danger tiltButton" onClick={()=>{setChannelPanelAction('leave');setChannelPanelId(chatCtxMenuItem.id);setChatCtxMenu(null);}}><span className="ctxMenuIcon"><UiIcon name="logout"/></span><span>{siteLanguage==='fa'?'خروج از کانال':'Leave channel'}</span></button>{chatCtxMenuItem.canManageChannel&&<button className="danger tiltButton" onClick={()=>{setChannelPanelAction('delete');setChannelPanelId(chatCtxMenuItem.id);setChatCtxMenu(null);}}><span className="ctxMenuIcon"><UiIcon name="trash"/></span><span>{siteLanguage==='fa'?'حذف کانال':'Delete channel'}</span></button>}</>}
          {chatCtxMenuItem?.kind==="group"&&<><button onClick={()=>openRemoveChatModal(chatCtxMenuItem.id,"leave")}><UiIcon name="logout"/>{siteLanguage==="fa"?"خروج از گروه":"Leave group"}</button>{chatCtxMenuItem.canManageGroup&&<button className="danger" onClick={()=>openRemoveChatModal(chatCtxMenuItem.id,"delete")}><UiIcon name="trash"/>{siteLanguage==="fa"?"حذف گروه":"Delete group"}</button>}</>}
          {!chatCtxMenuItem?.isSavedMessages&&chatCtxMenuItem?.kind==='direct' ? (
            <button className="danger tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => { openRemoveChatModal(chatCtxMenu.chatId); }}>
              <span className="ctxMenuIcon"><UiIcon name="trash"/></span><span>{uiLabel("Remove Chat",siteLanguage==="fa")}</span>
            </button>
          ) : null}
          <button className="tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => {
            togglePinChat(chatCtxMenu.chatId);
            setChatCtxMenu(null);
          }}>
            <span className="ctxMenuIcon"><UiIcon name="pin"/></span><span>{uiLabel(pinnedChatIds.includes(chatCtxMenu.chatId) ? "Unpin from Top" : "Pin to Top",siteLanguage==="fa")}</span>
          </button>
          {canBrowseArchive&&!chatCtxMenuItem?.isAdminSupport&&<button className="tiltButton" onClick={async()=>{const id=chatCtxMenu.chatId;setChatCtxMenu(null);try{const res=await fetch(`/api/chats/${id}/archive`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({archived:!chatCtxMenuItem?.archived})});const value=await res.json();if(!res.ok)throw Error(value.error);setChats(old=>old.map(c=>c.id===id?{...c,archived:value.archived===true}:c));await loadChats();if(cid===id){setCid('');setMsgs([]);}}catch(e){setCerr(e instanceof Error?e.message:'Could not archive chat.');}}}><span className="ctxMenuIcon"><UiIcon name="folder"/></span><span>{chatCtxMenuItem?.archived?(siteLanguage==='fa'?'خروج از آرشیو':'Unarchive'):(siteLanguage==='fa'?'آرشیو':'Archive')}</span></button>}
          {!(chatCtxMenuItem?.kind==='direct'&&chatCtxMenuItem.memberCount<=1)&&<ChatMuteMenu key={chatCtxMenu.chatId} muted={isChatMuted(chatCtxMenuItem?.mutedUntil,clockNow)} fa={siteLanguage==='fa'} onChoose={muteChat}/>}
          {!chatCtxMenuItem?.isSavedMessages && (
          <button className="tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => {
            const found = chats.find((x) => x.id === chatCtxMenu.chatId);
            if (found) copyText(found.title);
            setChatCtxMenu(null);
          }}>
            <span className="ctxMenuIcon"><UiIcon name="copy"/></span><span>{uiLabel("Copy Chat Name",siteLanguage==="fa")}</span>
          </button>
          )}
          {chatCtxMenuItem?.kind === "direct" && chatCtxMenuItem.peerUsername ? (
            (() => {
              const action = getFriendActionState(chatCtxMenuItem.peerUsername);
              if (!action) return null;
              return (
                <button
                  className={`tiltButton ${action.kind === "accept" ? "successAction" : action.kind === "remove" ? "danger" : ""} ${action.kind === "pending" ? "disabledAction" : ""}`}
                  disabled={action.disabled}
                  onMouseMove={handleTiltButtonMouseMove}
                  onMouseLeave={handleTiltButtonMouseLeave}
                  onClick={() => {
                    runFriendAction(chatCtxMenuItem.peerUsername!, action, chatCtxMenu.chatId).catch((err) => {
                      setCerr(err instanceof Error ? err.message : "Unable to update friend status.");
                    });
                    setChatCtxMenu(null);
                  }}
                >
                  <span className="ctxMenuIcon"><UiIcon name={action.kind === "remove" ? "ban" : "users"}/></span><span>{action.label}</span>
                </button>
              );
            })()
          ) : null}
        </div>
      ) : null}

      {groupCropFile&&(groupInfoOpen||groupModalOpen)&&<ChannelPhotoCrop file={groupCropFile} group fa={siteLanguage==="fa"} busy={groupInfoAvatarBusy} onCancel={()=>setGroupCropFile(null)} onSave={async file=>{
        if(groupModalOpen&&groupModalMode==="create"){setNewGroupAvatar(file);setGroupCropFile(null);}
        else await uploadGroupAvatar(file);
      }}/>}
      {groupInfoOpen && !groupCropFile ? (
        <div className="groupModalBack" onClick={() => { setGroupInfoOpen(false);   setGroupMemberActionState(null); }}>
          <section className="groupModal groupInfoModal tiltSurface" onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave} onClick={(e) => e.stopPropagation()}>
            <header>
              <h3>{siteLanguage==="fa"?(isGroupOwner?"تنظیمات گروه":"اطلاعات گروه"):(isGroupOwner?"Group Settings":"Group Information")}</h3>
              <div className="groupInfoHeaderActions">
                <button className="iconCircle" onClick={() => { setGroupInfoOpen(false);   setGroupMemberActionState(null); }} aria-label="Close group info">
                  <I p="M6 6l12 12M18 6L6 18" />
                </button>
              </div>
            </header>

            {groupInfoLoading ? (
              <p className="groupHint">{uiLabel("Loading group details...",siteLanguage==="fa")}</p>
            ) : groupInfo ? (
              <>
                <div className="groupInfoHead">
                  <div className="groupPortrait">
                    <AvatarPreview title={groupInfo.title} src={groupAvatarSource(groupInfo.id,groupInfo.avatarUrl)}><AvatarNode title={groupInfo.title} src={groupAvatarSource(groupInfo.id,groupInfo.avatarUrl)} /></AvatarPreview>
                    {isGroupOwner&&<button className="groupGlyph portraitEdit" aria-label={siteLanguage==="fa"?"تغییر عکس گروه":"Change group photo"} disabled={groupInfoAvatarBusy} onClick={()=>groupAvatarFileRef.current?.click()}><UiIcon name="pencil"/></button>}
                  </div>
                  <div className="groupInfoHeadMeta">
                    <div className="groupTitleField">
                      {editingGroupTitle?<input autoFocus aria-label={siteLanguage==="fa"?"نام گروه":"Group name"} value={groupInfoTitle} onChange={e=>setGroupInfoTitle(e.target.value)} onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();setEditingGroupTitle(false);}if(e.key==="Enter"&&groupInfoCanSave&&!groupInfoSaving)void saveGroupInfoTitle();}}/>:<strong dir="auto">{groupInfo.title}</strong>}
                      {isGroupOwner&&<button className="groupGlyph titleEdit" aria-label={editingGroupTitle?(siteLanguage==="fa"?"ذخیره نام":"Save name"):(siteLanguage==="fa"?"ویرایش نام":"Edit name")} disabled={groupInfoSaving} onClick={()=>{if(!editingGroupTitle){setGroupInfoTitle(groupInfo.title);setEditingGroupTitle(true);}else if(groupInfoCanSave)void saveGroupInfoTitle();else setEditingGroupTitle(false);}}><UiIcon name={editingGroupTitle?"check":"pencil"}/></button>}
                    </div>
                    <small>{groupInfo.members.length.toLocaleString(siteLanguage==="fa"?"fa-IR":"en-US")} {siteLanguage==="fa"?"عضو":groupInfo.members.length===1?"member":"members"}</small>
                  </div>
                  <input
                    ref={groupAvatarFileRef}
                    className="hidden"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) setGroupCropFile(f);
                      e.target.value = "";
                    }}
                  />
                </div>

                <div className="groupInfoMembers">
                  <div className="groupInfoMembersHead">
                    <h4>{uiLabel("Members",siteLanguage==="fa")}</h4>
                    
                  </div>
                  <div className="groupSearchList">
                    {groupInfo.members.map((member) => {
                      const owner = member.id === groupInfo.ownerId;
                      const isMe = member.id === me?.id;
                      return (
                        <div key={member.id} className="groupMemberRow">
                          <AvatarNode title={member.displayName} src={member.avatarUrl} small />
                          <div className="groupUserMeta">
                            <strong>{member.displayName}</strong>
                            <span>{member.username}</span>
                          </div>
                          <div className="groupMemberStatus">
                            {isGroupOwner&&!owner&&(["promote-owner","kick","ban"] as const).map(action=>{
                              const label=action==="ban"?(siteLanguage==="fa"?"مسدود کردن":"Ban"):action==="kick"?(siteLanguage==="fa"?"حذف از گروه":"Remove member"):(siteLanguage==="fa"?"انتقال مالکیت":"Transfer ownership");
                              return <button key={action} className="groupGlyph" aria-label={label} title={label} disabled={groupInfoSaving} onClick={()=>openGroupMemberActionState(action,member)}><UiIcon name={action==="ban"?"ban":action==="kick"?"userMinus":"crown"}/></button>;
                            })}
                            {owner ? <em>{uiLabel("Owner",siteLanguage==="fa")}</em> : null}
                            {!owner && isMe ? <em>{uiLabel("You",siteLanguage==="fa")}</em> : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div><footer className="groupLifecycle">{(["leave","delete"] as const).filter(action=>action==="leave"||isGroupOwner).map(action=>{
                  const label=action==="leave"?(siteLanguage==="fa"?"خروج از گروه":"Leave group"):(siteLanguage==="fa"?"حذف گروه":"Delete group");
                  return <button key={action} type="button" className={action==="delete"?"groupDanger":""} data-armed={armedGroupAction===action} aria-label={label} onClick={e=>{
                    if(e.detail&&matchMedia("(hover:none), (pointer:coarse)").matches&&armedGroupAction!==action){setArmedGroupAction(action);return;}
                    setGroupInfoOpen(false);openRemoveChatModal(groupInfo.id,action);
                  }}><UiIcon name={action==="delete"?"trash":"logout"}/><span>{label}</span></button>;
                })}</footer>
              </>
            ) : (
              <p className="groupHint">{uiLabel("Group not found.",siteLanguage==="fa")}</p>
            )}
          </section>
        </div>
      ) : null}

      {groupMemberActionState && groupMemberActionView ? (
        <div className="groupModalBack" onClick={() => { if (!groupInfoSaving) setGroupMemberActionState(null); }}>
          <section className="groupModal actionModal groupMemberActionModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{groupMemberActionView.title}</h3>
              <button className="iconCircle" onClick={() => { if (!groupInfoSaving) setGroupMemberActionState(null); }} aria-label="Close action confirm">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="groupMemberActionPrompt">{groupMemberActionView.prompt}</p>
            <p className="groupHint">{groupMemberActionView.detail}</p>
            <footer>
              <button
                type="button"
                className="ghostBtn"
                disabled={groupInfoSaving}
                onClick={() => setGroupMemberActionState(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={groupMemberActionView.danger ? "primaryBtn dangerBtn" : "primaryBtn"}
                disabled={groupInfoSaving}
                onClick={() => applyGroupMemberAction().catch(() => undefined)}
              >
                {groupInfoSaving ? "Please wait..." : groupMemberActionView.confirmLabel}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {channelCreateOpen ? (
        <div className="groupModalBack" onClick={() => { if (!channelSaving) setChannelCreateOpen(false); }}>
          <section className="groupModal channelCreateModal tiltSurface" onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave} onClick={(e) => e.stopPropagation()}>
            <header>
              <h3><IconLabel icon="channel">{tx("createChannel")}</IconLabel></h3>
              <button className="iconCircle" onClick={() => setChannelCreateOpen(false)} disabled={channelSaving} aria-label="Close channel modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <div className="channelHero">
              <AvatarNode title={channelCreateDraft.title || "Channel"} small />
              <div>
                <strong>{channelCreateDraft.title || tx("newChannel")}</strong>
                <small>{channelCreateDraft.channelId ? `#${channelCreateDraft.channelId.replace(/^#+/, "")}` : "#channel_id"}</small>
              </div>
            </div>
            <label className="groupField">
              <IconLabel icon="channel">{tx("channelName")}</IconLabel>
              <input value={channelCreateDraft.title} onChange={(e) => setChannelCreateDraft((p) => ({ ...p, title: e.target.value }))} placeholder={tx("channelNamePlaceholder")} />
            </label>
            <label className="groupField">
              <IconLabel icon="hash">{tx("channelId")}</IconLabel>
              <input value={channelCreateDraft.channelId} onChange={(e) => setChannelCreateDraft((p) => ({ ...p, channelId: e.target.value.replace(/^#+/, "") }))} placeholder={tx("channelIdPlaceholder")} />
            </label>
            <p className="groupHint">{tx("channelSearchHint")}</p>
            <div className="channelToggleGrid">
              {[
                ["isPrivate", tx("private"), tx("privateHint")],
                ["showAdminNames", tx("showAdminNames"), tx("showAdminNamesHint")],
                ["allowMemberMessages", tx("membersCanChat"), tx("membersCanChatHint")],
                ["allowMemberReactions", tx("membersCanReact"), tx("membersCanReactHint")],
                ["allowMemberLinkCopy", tx("membersCanCopyLink"), tx("membersCanCopyLinkHint")]
              ].map(([key, label, hint]) => {
                const active = Boolean(channelCreateDraft[key as keyof ChannelCreateDraft]);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`channelToggleRow ${active ? "active" : ""}`}
                    role="switch" aria-checked={active}
                    onClick={() => setChannelCreateDraft((p) => ({ ...p, [key]: !active }))}
                  >
                    <span>
                      <strong><IconLabel icon={channelOptionIcon(key)}>{label}</IconLabel></strong>
                      <small>{hint}</small>
                    </span>
                    <em><i /></em>
                  </button>
                );
              })}
            </div>
            <footer>
              <button className="secondaryBtn" onClick={() => setChannelCreateOpen(false)} disabled={channelSaving}><IconLabel icon="close">{tx("cancel")}</IconLabel></button>
              <button className="primaryBtn" onClick={() => submitChannelCreate().catch(() => undefined)} disabled={channelSaving}>
                <IconLabel icon="plus">{channelSaving ? tx("creating") : tx("createChannel")}</IconLabel>
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {channelPanelId&&<ChannelSettings onMedia={kind=>{setSharedMediaView({chatId:channelPanelId,kind});setChannelPanelId(null);setChannelPanelAction(null);}} key={channelPanelId} id={channelPanelId} userId={me.id} fa={siteLanguage==='fa'} theme={colorTheme} initialAction={channelPanelAction} muted={isChatMuted(chats.find(c=>c.id===channelPanelId)?.mutedUntil,clockNow)} inviteTargets={chats.filter(c=>c.kind==='direct'&&!c.isSavedMessages&&c.peerUserId&&!c.blockedByMe&&!c.blockedMe).map(c=>({id:c.id,title:c.title,userId:c.peerUserId!,avatarUrl:c.avatarUrl}))} onClose={()=>{setChannelPanelId(null);setChannelPanelAction(null);}} onChanged={async()=>{await loadChats();}} onRemoved={()=>{const removed=channelPanelId;setChannelPanelId(null);setChannelPanelAction(null);if(cid===removed){setCid(chats.find(c=>c.isSavedMessages)?.id||chats.find(c=>c.id!==removed)?.id||'');setMsgs([]);}setCerr('');}} onReport={channel=>{setChannelPanelId(null);setReportTarget({channel:true,userId:'',name:channel.title,chatId:channel.id});}}/>}

      {channelPreviewOpen && channelPreview ? (
        <div className="groupModalBack" onClick={() => { if (!channelJoinBusy) { setChannelPreviewOpen(false); setChannelPreview(null); } }}>
          <section className="groupModal actionModal channelPreviewModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{uiLabel("Channel Preview",siteLanguage==="fa")}</h3>
              <button className="iconCircle" onClick={() => { if (!channelJoinBusy) setChannelPreviewOpen(false); }} aria-label="Close channel preview">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <div className="channelPreviewHero">
              <AvatarNode title={channelPreview.title} src={channelPreview.avatarUrl} />
              <strong dir="auto">{channelPreview.title}</strong>
              <small className="channelPreviewMetadata">
                {channelPreview.channelId&&<bdi dir="ltr">#{channelPreview.channelId}</bdi>}
                <span>{channelPreview.memberCount.toLocaleString(siteLanguage==="fa"?"fa-IR":"en-US")} {siteLanguage==="fa"?"عضو":channelPreview.memberCount===1?"member":"members"}</span>
              </small>
              <details className="channelAccessBadge" data-access={channelPreview.isPrivate ? "private" : "public"} key={channelPreview.id}>
                <summary aria-label={siteLanguage==="fa"?(channelPreview.isPrivate?"خصوصی":"عمومی"):(channelPreview.isPrivate?"Private":"Public")}>
                  <span>{siteLanguage==="fa"?(channelPreview.isPrivate?"خصوصی":"عمومی"):(channelPreview.isPrivate?"Private":"Public")}</span>
                  <UiIcon name={channelPreview.isPrivate?"lock":"channel"}/>
                </summary>
              </details>
            </div>
            {channelPreview.isBanned ? <p className="privacyInlineError">{uiLabel("You are banned from this channel.",siteLanguage==="fa")}</p> : null}
            <footer>
              <button className="secondaryBtn" onClick={() => setChannelPreviewOpen(false)} disabled={channelJoinBusy}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              {channelPreview.isMember ? (
                <button className="primaryBtn" onClick={() => openChannelFromPreview().catch(() => undefined)} disabled={channelJoinBusy}>{uiLabel("Open Channel",siteLanguage==="fa")}</button>
              ) : (
                <button className="primaryBtn" onClick={() => joinChannelFromPreview().catch(() => undefined)} disabled={channelJoinBusy || channelPreview.isBanned}>
                  {channelJoinBusy ? "Joining..." : "Join Channel"}
                </button>
              )}
            </footer>
          </section>
        </div>
      ) : null}

      {channelMemberActionState ? (
        <div className="groupModalBack" onClick={() => { if (!channelInfoSaving) setChannelMemberActionState(null); }}>
          <section className="groupModal actionModal groupMemberActionModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{channelMemberActionState.action === "kick" ? "Kick member?" : channelMemberActionState.action === "ban" ? "Ban member?" : "Unban member?"}</h3>
              <button className="iconCircle" onClick={() => { if (!channelInfoSaving) setChannelMemberActionState(null); }} aria-label="Close channel member action">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="groupMemberActionPrompt">
              {channelMemberActionState.action === "kick" ? "Remove" : channelMemberActionState.action === "ban" ? "Ban" : "Allow"} <strong>{channelMemberActionState.member.displayName}</strong>?
            </p>
            <p className="groupHint">{channelMemberActionState.action === "ban" ? "Banned users cannot rejoin from search or channel links." : "This action can be changed later from channel settings."}</p>
            <footer>
              <button className="ghostBtn" disabled={channelInfoSaving} onClick={() => setChannelMemberActionState(null)}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className={channelMemberActionState.action === "unban" ? "primaryBtn" : "primaryBtn dangerBtn"} disabled={channelInfoSaving} onClick={() => applyChannelMemberAction().catch(() => undefined)}>
                {channelInfoSaving ? "Please wait..." : channelMemberActionState.action === "kick" ? "Kick" : channelMemberActionState.action === "ban" ? "Ban" : "Unban"}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {channelInviteOpen && channelInfo ? (
        <div className="groupModalBack" onClick={() => { if (!channelInviteSending) setChannelInviteOpen(false); }}>
          <section className="groupModal actionModal channelInviteModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{uiLabel("Invite Members",siteLanguage==="fa")}</h3>
              <button className="iconCircle" onClick={() => { if (!channelInviteSending) setChannelInviteOpen(false); }} aria-label="Close channel invite">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="groupHint">{uiLabel("Send a channel invite to direct chats from your chat list.",siteLanguage==="fa")}</p>
            <div className="groupSearchList channelInviteList">
              {channelInviteTargetOptions.map((target) => {
                const selected = channelInviteSelectedChatIds.includes(target.id);
                return (
                  <button key={target.id} className={selected ? "selected" : ""} onClick={() => toggleChannelInviteTarget(target.id)} disabled={channelInviteSending}>
                    <AvatarNode title={target.title} src={target.avatarUrl} small />
                    <div className="groupUserMeta">
                      <strong><bdi>{target.title}</bdi></strong>
                      <span>{target.peerUsername ?? "Direct chat"}</span>
                    </div>
                    <em>{selected ? "Selected" : "Invite"}</em>
                  </button>
                );
              })}
              {!channelInviteTargetOptions.length ? (
                <p>{uiLabel("No eligible direct chats available.",siteLanguage==="fa")}</p>
              ) : null}
            </div>
            <footer>
              <button className="ghostBtn" disabled={channelInviteSending} onClick={() => setChannelInviteOpen(false)}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn" disabled={channelInviteSending || channelInviteSelectedChatIds.length === 0} onClick={() => sendChannelInvitesFromInfo().catch(() => undefined)}>
                {channelInviteSending ? "Sending..." : `Send Invite${channelInviteSelectedChatIds.length > 1 ? "s" : ""}`}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {groupModalOpen && !groupCropFile ? (
        <div className="groupModalBack" onClick={() => setGroupModalOpen(false)}>
          <section className="groupModal groupCreateModal tiltSurface" onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave} onClick={(e) => e.stopPropagation()}>
            <header>
              <h3>{groupModalMode === "create" ? tx("createNewGroup") : tx("addMembers")}</h3>
              <button className="iconCircle" onClick={() => setGroupModalOpen(false)} aria-label="Close group modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>

            {groupModalMode==="create"&&<div className="groupAvatarActions">
              <AvatarNode title={groupTitleDraft} src={newGroupAvatarPreview||groupAvatarSource("new-group")}/>
              <label className="secondaryBtn">{siteLanguage==="fa"?"انتخاب عکس گروه":"Choose group photo"}
                <input type="file" accept="image/*" onChange={event=>{const file=event.target.files?.[0];if(file)setGroupCropFile(file);event.target.value="";}}/>
              </label>
              {newGroupAvatar&&<button type="button" className="secondaryBtn" onClick={()=>setNewGroupAvatar(null)}>{siteLanguage==="fa"?"حذف عکس":"Remove photo"}</button>}
            </div>}
            {groupModalMode === "create" ? (
              <label className="groupField">
                {tx("groupName")}
                <input
                  value={groupTitleDraft}
                  onChange={(e) => setGroupTitleDraft(e.target.value)}
                  placeholder={tx("groupTitlePlaceholder")}
                />
              </label>
            ) : (
              <p className="groupHint">{siteLanguage === "fa" ? "افزودن عضو به " : "Adding members to "}<strong><bdi>{groupTitleDraft}</bdi></strong></p>
            )}

            <label className="groupField">
              {groupModalMode === "create" ? tx("addPeople") : tx("addMembers")}
              <input
                className="siteSearchField"
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                placeholder={tx("groupSearchPlaceholder")}
              />
            </label>

            <div className="groupSelectedList">
              {groupSelectedMembers.map((u) => (
                <button key={u.id} onClick={() => toggleGroupMember(u)}>
                  <span>{u.displayName}</span>
                </button>
              ))}
              {groupSelectedMembers.length === 0 ? <p>{tx("noMembersSelected")}</p> : null}
            </div>

            <div className="groupSearchList">
              {groupSearching ? <p>{siteLanguage === "fa" ? "در حال جستجو…" : "Searching..."}</p> : null}
              {!groupSearching && groupResults.map((u) => (
                <button
                  key={u.id}
                  className={selectedGroupMemberNames.has(u.username.toLowerCase()) ? "selected" : ""}
                  aria-pressed={selectedGroupMemberNames.has(u.username.toLowerCase())}
                  onClick={() => toggleGroupMember(u)}
                >
                  <AvatarNode title={u.displayName} src={u.avatarUrl} small />
                  <div className="groupUserMeta">
                    <strong>{u.displayName}</strong>
                  </div>
                  <em>{siteLanguage === "fa" ? (selectedGroupMemberNames.has(u.username.toLowerCase()) ? "اضافه شد" : "افزودن") : (selectedGroupMemberNames.has(u.username.toLowerCase()) ? "Added" : "Add")}</em>
                </button>
              ))}
              {!groupSearching && groupResults.length === 0 ? (
                <p>{groupSearch.trim() ? tx("noEligibleUser") : tx("noEligiblePeople")}</p>
              ) : null}
            </div>

            <footer>
              <button className="secondaryBtn" onClick={() => setGroupModalOpen(false)}>{tx("cancel")}</button>
              <button className="primaryBtn" disabled={groupSaving} onClick={() => submitGroupModal().catch(() => undefined)}>
                {groupSaving ? tx("pleaseWait") : groupModalMode === "create" ? tx("createGroup") : tx("addMembers")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {forwardModalOpen ? (
        <div className="groupModalBack" onClick={() => { if (!forwardSending) { setForwardModalOpen(false); setForwardTargetMessageIds([]); setForwardSelectedChatIds([]); } }}>
          <section className="groupModal actionModal forwardModal" dir={siteLanguage==='fa'?'rtl':'ltr'} onClick={(e) => e.stopPropagation()}>
            <header>
              <h3>{siteLanguage === "fa" ? "فوروارد پیام" : "Forward Message"}</h3>
              <button className="iconCircle" onClick={() => { setForwardModalOpen(false); setForwardTargetMessageIds([]); setForwardSelectedChatIds([]); }} disabled={forwardSending} aria-label="Close forward modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="groupHint">{siteLanguage === "fa" ? "یک یا چند مقصد انتخاب کن: گفت‌وگوی شخصی، کانال یا پیام‌های ذخیره‌شده." : "Select one or more chats (direct/channel/saved messages). Group chats are excluded."}</p>
            <div className="forwardList">
              {forwardTargetOptions.map((target) => {
                const selected = forwardSelectedChatIds.includes(target.chatId);
                return (
                  <button
                    key={target.chatId}
                    type="button"
                    className={`forwardFriendRow tiltButton ${selected ? "selected" : ""}`}
                    role="checkbox" aria-checked={selected}
                    onMouseMove={handleTiltButtonMouseMove}
                    onMouseLeave={handleTiltButtonMouseLeave}
                    onClick={() => toggleForwardChatId(target.chatId)}
                  >
                    <AvatarNode title={target.title} src={target.avatarUrl} small />
                    <div className="forwardFriendMeta">
                      <strong><bdi>{target.title}</bdi></strong>
                      <small>{uiLabel(target.subtitle, siteLanguage === "fa")}</small>
                    </div>
                    <span className="forwardFriendCheck" aria-hidden="true">
                      {selected ? <I p="M5 12.5l4 4L19 7.5" /> : null}
                    </span>
                  </button>
                );
              })}
              {forwardTargetOptions.length === 0 ? <p className="groupHint">{siteLanguage === "fa" ? "مقصدی برای فوروارد پیدا نشد." : "No eligible chat destination found."}</p> : null}
            </div>
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => { setForwardModalOpen(false); setForwardTargetMessageIds([]); setForwardSelectedChatIds([]); }} disabled={forwardSending}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => submitForwardModal().catch(() => undefined)} disabled={forwardSending || forwardSelectedChatIds.length === 0}>
                {forwardSending ? (siteLanguage === "fa" ? "در حال فوروارد…" : "Forwarding...") : `${siteLanguage === "fa" ? "فوروارد" : "Forward"}${forwardSelectedChatIds.length ? ` (${forwardSelectedChatIds.length})` : ""}`}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {blockConfirm ? (
        <div className="groupModalBack" onClick={() => { if (!blockSending) setBlockConfirm(null); }}>
          <section className="groupModal actionModal blockConfirmModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{siteLanguage === "fa" ? (blockConfirm.step === 1 ? "این کاربر مسدود بشه؟" : "تأیید نهایی") : (blockConfirm.step === 1 ? "Block this user?" : "Final confirmation")}</h3>
              <button className="iconCircle" onClick={() => { if (!blockSending) setBlockConfirm(null); }} disabled={blockSending} aria-label={siteLanguage === "fa" ? "بستن تأیید مسدودکردن" : "Close block confirmation"}>
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <div className="blockConfirmHero">
              <span className="blockConfirmIcon" aria-hidden="true">
                <I p="M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.5 8.5l7 7M15.5 8.5l-7 7" />
              </span>
              <div>
                <p className="blockConfirmPrompt">
                  {siteLanguage === "fa" ? <>مطمئنی می‌خوای <strong><bdi>{blockConfirm.displayName}</bdi></strong> رو مسدود کنی؟</> : <>Are you sure you want to block <strong><bdi>{blockConfirm.displayName}</bdi></strong>?</>}
                </p>
                <p className="groupHint">
                  {siteLanguage === "fa" ? "تا وقتی رفع مسدودی نکنی، نمی‌تونه بهت پیام بده یا باهات تماس بگیره." : "They will not be able to message or call you until you unblock them."}
                </p>
              </div>
            </div>
            {blockConfirm.step === 2 ? (
              <p className="blockConfirmWarning">
                {siteLanguage === "fa" ? "این مرحلهٔ آخره. گفت‌وگو باقی می‌مونه، ولی دیگه نمی‌تونید به هم پیام بدید." : "This is the final step. The conversation will stay visible, but messaging will be paused for both sides."}
              </p>
            ) : (
              <p className="blockConfirmDetail">
                {siteLanguage === "fa" ? "بعداً می‌تونی از بالای همین چت رفع مسدودیش کنی." : "You can undo this later from the same chat header."}
              </p>
            )}
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => setBlockConfirm(null)} disabled={blockSending}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn dangerBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => submitBlockConfirm().catch(() => undefined)} disabled={blockSending}>
                {siteLanguage === "fa" ? (blockConfirm.step === 1 ? "ادامه" : blockSending ? "در حال مسدودکردن…" : "مسدودکردن کاربر") : (blockConfirm.step === 1 ? "Continue" : blockSending ? "Blocking..." : "Block User")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {deleteAccountConfirm ? (
        <div className="groupModalBack" onClick={() => { if (!deleteAccountBusy) setDeleteAccountConfirm(null); }}>
          <section className="groupModal actionModal blockConfirmModal deleteAccountConfirmModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{siteLanguage === "fa" ? "حساب حذف بشه؟" : "Delete account?"}</h3>
              <button className="iconCircle" onClick={() => { if (!deleteAccountBusy) setDeleteAccountConfirm(null); }} disabled={deleteAccountBusy} aria-label={siteLanguage === "fa" ? "بستن حذف حساب" : "Close account deletion"}>
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <div className="blockConfirmHero">
              <span className="blockConfirmIcon deleteAccountIcon" aria-hidden="true">
                <I p="M12 3.5l7 3v5c0 4.3-2.8 7.3-7 9c-4.2-1.7-7-4.7-7-9v-5l7-3zM8.5 8.5l7 7M15.5 8.5l-7 7" />
              </span>
              <div>
                <p className="blockConfirmPrompt">
                  {siteLanguage === "fa" ? "با ثبت درخواست، ارسال پیام متوقف می‌شه و حسابت ۴۲ ساعت بعد حذف می‌شه." : "Requesting deletion pauses messaging. Your account will be deleted in 42 hours."}
                </p>
              </div>
            </div>
            <p className="blockConfirmDetail">{siteLanguage === "fa" ? "تا قبل از زمان حذف می‌تونی منصرف بشی و درخواست رو لغو کنی. بعد از حذف، حساب و پیام‌هات قابل برگشت نیستن." : "You can cancel before the deadline. Once deleted, your account and messages cannot be restored."}</p>
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => setDeleteAccountConfirm(null)} disabled={deleteAccountBusy}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn dangerBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => scheduleDeleteAccount().catch(() => undefined)} disabled={deleteAccountBusy||!canManageSecurity}>
                {deleteAccountBusy ? (siteLanguage === "fa" ? "در حال ثبت…" : "Scheduling…") : deleteAccountConfirm.step === 1 ? (siteLanguage === "fa" ? "ادامه" : "Continue") : (siteLanguage === "fa" ? "درخواست حذف حساب" : "Request deletion")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {bulkDeleteModal ? (
        <div className="groupModalBack" onClick={() => { if (!bulkDeleteSending) setBulkDeleteModal(null); }}>
          <section className="groupModal actionModal deleteModal deleteModalAnimated tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{siteLanguage === "fa" ? "حذف موارد انتخاب‌شده" : "Delete selected items"}</h3>
              <button className="iconCircle" onClick={() => setBulkDeleteModal(null)} disabled={bulkDeleteSending} aria-label="Close bulk delete modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="deleteModalPrompt">{siteLanguage === "fa" ? "مطمئنی؟" : "Are you sure?"}</p>
            <p className="groupHint">
              {siteLanguage === "fa" ? `${bulkDeleteModal.messageIds.length} مورد انتخاب‌شده حذف می‌شود.` : `Delete ${bulkDeleteModal.messageIds.length} selected items.`}
            </p>
            {bulkDeleteModal.canDeleteForEveryone && <label className="deleteChoiceRow"><input type="checkbox" checked={deleteForEveryoneChecked} onChange={e=>setDeleteForEveryoneChecked(e.target.checked)} disabled={bulkDeleteSending}/><span>{siteLanguage==='fa'?'برای همه هم حذف شود':'Also delete for everyone'}</span></label>}
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => setBulkDeleteModal(null)} disabled={bulkDeleteSending}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn dangerBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => submitBulkDeleteModal().catch(() => undefined)} disabled={bulkDeleteSending}>
                {uiLabel(bulkDeleteSending ? "Deleting..." : (deleteForEveryoneChecked ? "Delete for Everyone" : "Delete for Me"), siteLanguage === "fa")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {deleteModal ? (
        <div className="groupModalBack" onClick={() => { if (!deleteSending) setDeleteModal(null); }}>
          <section className="groupModal actionModal deleteModal deleteModalAnimated tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{siteLanguage==="fa"?"حذف پیام":"Delete Message"}</h3>
              <button className="iconCircle" onClick={() => setDeleteModal(null)} disabled={deleteSending} aria-label="Close delete modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="deleteModalPrompt">{siteLanguage==="fa"?"این پیام حذف شود؟":"Do you want to delete this message?"}</p>
            {deleteModal.canDeleteForEveryone ? (
              <label className="deleteChoiceRow">
                <input
                  type="checkbox"
                  checked={deleteForEveryoneChecked}
                  onChange={(e) => setDeleteForEveryoneChecked(e.target.checked)}
                  disabled={deleteSending}
                />
                <span dir={siteLanguage==="fa"?"rtl":"ltr"}>{chat?.kind === "direct" ? (siteLanguage==="fa"?<>برای <bdi>{deleteModal.peerLabel}</bdi> هم حذف شود</>:<>Also delete for <bdi>{deleteModal.peerLabel}</bdi></>) : (siteLanguage==="fa"?"برای همه هم حذف شود":"Also delete for everyone")}</span>
              </label>
            ) : null}
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => setDeleteModal(null)} disabled={deleteSending}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn dangerBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => submitDeleteModal().catch(() => undefined)} disabled={deleteSending}>
                {uiLabel(deleteSending ? "Deleting..." : (deleteForEveryoneChecked ? "Delete for Everyone" : "Delete for Me"),siteLanguage==="fa")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {pendingUnsavedNavigation && <UnsavedChangesDialog fa={siteLanguage==="fa"} busy={unsavedBusy} error={unsavedError}
        onClose={()=>{if(!unsavedBusy){setPendingUnsavedNavigation(null);setUnsavedError("");}}}
        onDecision={(decision,remember)=>void resolveUnsavedNavigation(decision,remember)} />}
      {removeChatModal ? (
        <div className="groupModalBack" onClick={() => { if (!removeChatSending) setRemoveChatModal(null); }}>
          <section className="groupModal actionModal removeChatModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{removeChatModal.action==="leave"?(siteLanguage==="fa"?"خروج از گروه":"Leave group"):removeChatModal.action==="delete"?(siteLanguage==="fa"?"حذف گروه":"Delete group"):uiLabel("Remove Chat",siteLanguage==="fa")}</h3>
              <button className="iconCircle" onClick={() => setRemoveChatModal(null)} disabled={removeChatSending} aria-label="Close remove chat modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <p className="deleteModalPrompt" dir={siteLanguage==="fa"?"rtl":"ltr"}>{removeChatModal.action?<><strong>{removeChatModal.title}</strong> · {removeChatModal.action==="delete"?(siteLanguage==="fa"?"گروه برای همهٔ اعضا حذف شود؟":"Delete this group for all members?"):(siteLanguage==="fa"?"از گروه خارج شوی؟":"Leave this group?")}</>:siteLanguage==="fa"?<>چت <bdi><strong>{removeChatModal.title}</strong></bdi> حذف شود؟</>:<>Remove <bdi><strong>{removeChatModal.title}</strong></bdi> from your chats?</>}</p>
            {removeChatModal.peerLabel && <label className="deleteChoiceRow"><input type="checkbox" checked={removeForEveryone} disabled={removeChatSending} onChange={event => setRemoveForEveryone(event.target.checked)} /><span dir={siteLanguage==="fa"?"rtl":"ltr"}>{siteLanguage==="fa"?<>برای <bdi>{removeChatModal.peerLabel}</bdi> هم حذف شود</>:<>Also remove for <bdi>{removeChatModal.peerLabel}</bdi></>}</span></label>}
            
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => setRemoveChatModal(null)} disabled={removeChatSending}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn dangerBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => removeChat(removeChatModal.chatId).catch(() => undefined)} disabled={removeChatSending}>
                {removeChatModal.action==="leave"?(siteLanguage==="fa"?"خروج از گروه":"Leave group"):removeChatModal.action==="delete"?(siteLanguage==="fa"?"حذف گروه":"Delete group"):uiLabel(removeChatSending ? "Removing..." : "Remove Chat",siteLanguage==="fa")}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {removeFriendModal ? (
        <div className="groupModalBack" onClick={() => { if (!removeFriendSending) setRemoveFriendModal(null); }}>
          <section className="groupModal actionModal removeFriendModal tiltSurface" onClick={(e) => e.stopPropagation()} onMouseMove={handleTiltSurfaceMouseMove} onMouseLeave={handleTiltSurfaceMouseLeave}>
            <header>
              <h3>{uiLabel("Remove Friend",siteLanguage==="fa")}</h3>
              <button className="iconCircle" onClick={() => setRemoveFriendModal(null)} disabled={removeFriendSending} aria-label="Close remove friend modal">
                <I p="M6 6l12 12M18 6L6 18" />
              </button>
            </header>
            <div className="removeFriendTarget">
              <AvatarNode title={removeFriendModal.displayName} src={removeFriendModal.avatarUrl} small />
              <div>
                <strong>{removeFriendModal.displayName}</strong>
                <small>{removeFriendModal.username}</small>
              </div>
            </div>
            <p className="deleteModalPrompt">{siteLanguage==="fa"?"این کاربر از دوستانت حذف شود؟":"Remove this user from your friends?"}</p>
            <footer>
              <button className="secondaryBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => setRemoveFriendModal(null)} disabled={removeFriendSending}>{uiLabel("Cancel",siteLanguage==="fa")}</button>
              <button className="primaryBtn dangerBtn tiltButton" onMouseMove={handleTiltButtonMouseMove} onMouseLeave={handleTiltButtonMouseLeave} onClick={() => confirmRemoveFriend().catch(() => undefined)} disabled={removeFriendSending}>
                {removeFriendSending ? "Removing..." : "Remove Friend"}
              </button>
            </footer>
          </section>
        </div>
      ) : null}

      {peerProfileOpen ? (
        <div className={`groupModalBack peerProfileBack ${peerProfileClosing ? "closing" : ""}`} onClick={() => closePeerProfilePanel()}>
          <section
            dir={siteLanguage==='fa'?'rtl':'ltr'}
            className={`groupModal peerProfileModal ${peerProfileClosing ? "closing" : ""}`}
            onClick={(e) => e.stopPropagation()}
            onMouseMove={handlePeerProfileMouseMove}
            onMouseLeave={handlePeerProfileMouseLeave}
          >
            <header>
              <h3>{uiLabel("Profile",siteLanguage==="fa")}</h3><button className="iconCircle peerCloseTop" onClick={() => closePeerProfilePanel()} aria-label="Close profile panel"><I p="M6 6l12 12M18 6L6 18" /></button>

            </header>
            <div className="peerProfileHead">
              
              <AvatarPreview src={peerProfile?.avatarUrl ?? chat?.avatarUrl} title={peerProfile?.displayName ?? chat?.title ?? "User"} status={getPresenceRingState(peerProfileUserId ?? chat?.peerUserId)}><AvatarNode title={peerProfile?.displayName ?? chat?.title ?? "User"} src={peerProfile?.avatarUrl ?? chat?.avatarUrl} premium={peerProfile?.premium??chat?.peerPremium} /></AvatarPreview>
              <div>
                <strong>{peerProfile?.displayName ?? chat?.title ?? "User"}</strong>
                <PresenceStatusText fa={siteLanguage==='fa'} text={peerProfilePresenceText} />
              </div>
            </div>
            <div className="peerProfileActions">
              <button
                className="peerActionBtn"
                onMouseMove={handlePeerActionMouseMove}
                onMouseLeave={handlePeerActionMouseLeave}
                onClick={() => closePeerProfilePanel(() => {
                  if (peerProfile?.username) {
                    openUser(peerProfile.username).catch(() => undefined);
                  }
                })}
              >
                Chat
              </button>
              {peerProfileCallEnabled ? (
                <button
                  className="peerActionBtn"
                  onMouseMove={handlePeerActionMouseMove}
                  onMouseLeave={handlePeerActionMouseLeave}
                  onClick={() => closePeerProfilePanel(() => { startVoiceCall().catch(() => undefined); })}
                >
                  Call
                </button>
              ) : null}
              {peerProfileFriendAction && peerProfileFriendUsername ? (
                <button
                  className={`peerActionBtn friendPeerAction ${peerProfileFriendAction.kind === "accept" ? "accept" : ""} ${peerProfileFriendAction.kind === "pending" ? "pending" : ""} ${peerProfileFriendAction.kind === "remove" ? "danger" : ""}`}
                  disabled={peerProfileFriendAction.disabled}
                  onMouseMove={handlePeerActionMouseMove}
                  onMouseLeave={handlePeerActionMouseLeave}
                  onClick={() => {
                    runFriendAction(peerProfileFriendUsername, peerProfileFriendAction).catch((err) => {
                      setCerr(err instanceof Error ? err.message : "Unable to update friend status.");
                    });
                  }}
                >
                  {peerProfileFriendAction.label}
                </button>
              ) : null}
            </div>
            <div className="peerProfileMeta">
              <div><small>{uiLabel("Last seen",siteLanguage==="fa")}</small><PresenceStatusText fa={siteLanguage==='fa'} text={peerProfilePresenceText} /></div>
              <div><small>{uiLabel("Username",siteLanguage==="fa")}</small><span>{peerProfile?.username ?? (chat?.peerUsername ?? "-")}</span></div>
              <div><small>{uiLabel("Bio",siteLanguage==="fa")}</small><span>{peerProfile?.bio?.trim() || uiLabel("No bio",siteLanguage==="fa")}</span></div>
            </div>
            {peerSharedChatId&&<div className="peerSharedList"><h4>{uiLabel("Shared Media",siteLanguage==='fa')}</h4><SharedMediaSummary chatId={peerSharedChatId} fa={siteLanguage==='fa'} onSelect={kind=>setSharedMediaView({chatId:peerSharedChatId,kind})}/></div>}
          </section>
        </div>
      ) : null}

      <button className={`mobileBackdrop ${mobileSide ? "show" : ""}`} onClick={() => { setMobileSide(false); closeFloating(); }} />
      {cerr ? <Toast message={uiLabel(cerr,siteLanguage==="fa")} onClose={()=>setCerr('')} /> : null}
    </main>
  );
}
