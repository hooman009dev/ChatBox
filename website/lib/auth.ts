import {confirmNativeSession} from './native-session-delivery';
import {delegatedSession,validDelegation,delegatedPathAllowed} from './admin-delegation';
import {archiveRequestAllowed} from './conversation-privacy';
import {allowAccountPath} from './identity-store';
import {userFeatures} from './user-features';
import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "crypto";
import { promisify } from "util";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getDbConnection,withDbTransaction } from "@/lib/db";
import { primarySessionId, setPrimarySession } from "@/lib/session-authority";
import { cleanupDueAccountDeletions } from "@/lib/account-deletion-service";
import { requestIp } from "@/lib/request-meta";
import { enforceKnownDeviceCookie,enforceBoundSessionDevice } from "@/lib/device-ban-service";
import type { NewLoginVerificationMode, PrivacySettings, PublicUser, StoredUser } from "@/lib/types";

const scrypt = promisify(scryptCb);
let banColumnReady=false;
export function isUserSuspended(userId:string){
  const db=getDbConnection();
  if(!banColumnReady)banColumnReady=(db.prepare('PRAGMA table_info(users)').all() as {name:string}[]).some(c=>c.name==='banned_at');
  return banColumnReady&&Boolean(db.prepare('SELECT 1 FROM users WHERE id=? AND banned_at IS NOT NULL').get(userId));
}

export const SESSION_COOKIE = "chatbox_session";
export const SESSION_IDLE_TIMEOUT_MS = 1000 * 60 * 60 * 24 * 30;
export const MOBILE_ACCESS_TOKEN_TTL_MS = 1000 * 60 * 10;
export const MOBILE_REFRESH_TOKEN_TTL_MS = SESSION_IDLE_TIMEOUT_MS;
const SESSION_TOUCH_INTERVAL_MS = 8 * 1000;
const USERNAME_RE = /^[a-zA-Z0-9_]{5,32}$/;

export type AuthSessionView = {
  id: string;
  userId: string;
  createdAt: string;
  tokenHash?: string;
};

export type MobileTokenPair = {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: string;
  refreshExpiresAt: string;
  sessionId: string;
};

function shouldUseSecureCookies(req?: NextRequest) {
  const forced = (process.env.SESSION_COOKIE_SECURE ?? "").trim().toLowerCase();
  if (forced === "true" || forced === "1") return true;
  if (forced === "false" || forced === "0") return false;
  if (process.env.NODE_ENV !== "production") return false;
  const proto = req?.headers.get("x-forwarded-proto")?.split(",")[0]?.trim().toLowerCase();
  if (proto) return proto === "https";
  return true;
}

function mapStoredUser(row: Record<string, unknown> | undefined): StoredUser | null {
  if (!row) return null;
  return {
    id: String(row.id),
    username: String(row.username),
    usernameLower: String(row.username_lower),
    displayName: String(row.display_name),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : "",
    phone: row.phone ? String(row.phone) : "",
    bio: row.bio ? String(row.bio) : "",
    discoverableByLinkOnly: Number(row.discoverable_by_link_only ?? 0) === 1,
    presenceMode: row.presence_mode ? String(row.presence_mode) as StoredUser["presenceMode"] : "online",
    manualOfflineAt: row.manual_offline_at ? String(row.manual_offline_at) : undefined,
    lastSeenAt: row.last_seen_at ? String(row.last_seen_at) : undefined,
    profileLinkToken: row.profile_link_token ? String(row.profile_link_token) : "",
    privacySettings: {
      groupInvites: (row.group_invites ? String(row.group_invites) : "friends") as PrivacySettings["groupInvites"],
      messageForwarding: (row.message_forwarding ? String(row.message_forwarding) : "everyone") as PrivacySettings["messageForwarding"],
      onlineStatusVisibility: (row.online_status_visibility ? String(row.online_status_visibility) : "everyone") as PrivacySettings["onlineStatusVisibility"],
      profileVisibility: (row.profile_visibility ? String(row.profile_visibility) : "everyone") as PrivacySettings["profileVisibility"],
      onlineStatusSelectedUserIds: row.online_status_selected_user_ids ? JSON.parse(String(row.online_status_selected_user_ids)) as string[] : [],
      profileVisibilitySelectedUserIds: row.profile_visibility_selected_user_ids ? JSON.parse(String(row.profile_visibility_selected_user_ids)) as string[] : [],
      newLoginVerificationMode: (row.new_login_verification_mode ? String(row.new_login_verification_mode) : "allow_ask_trusted") as NewLoginVerificationMode,
      screenProtectionEnabled: Number(row.screen_protection_enabled ?? 0) === 1
    },
    accountDeletionRequestedAt: row.account_deletion_requested_at ? String(row.account_deletion_requested_at) : undefined,
    accountDeletionDeletesAt: row.account_deletion_deletes_at ? String(row.account_deletion_deletes_at) : undefined,
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at)
  };
}

export function normalizeUsername(input: string): string {
  return input.trim().replace(/^@+/, "").toLowerCase();
}

export function assertUsernameOrThrow(input: string): string {
  const normalized = normalizeUsername(input);
  if (!USERNAME_RE.test(normalized)) {
    throw new Error("Username must be 5-32 chars: a-z, 0-9, underscore.");
  }
  return normalized;
}

export function assertPasswordOrThrow(password: string) {
  if (password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
}

export function publicUser(user: StoredUser): PublicUser {
  const avatarUrl = user.avatarUrl?.startsWith("/uploads/avatars/")
    ? `/api/users/${user.id}/avatar?v=${encodeURIComponent(path.basename(user.avatarUrl))}`
    : user.avatarUrl;
  return {
    ...userFeatures(user.id),
    id: user.id,
    username: `@${user.username}`,
    displayName: user.displayName,
    bio: user.bio ?? "",
    avatarUrl:userFeatures(user.id).profileLocked?'':avatarUrl,
    discoverableByLinkOnly: Boolean(user.discoverableByLinkOnly),
    presenceMode: user.presenceMode ?? "online",
    manualOfflineAt: user.manualOfflineAt,
    lastSeenAt: user.lastSeenAt,
    profileLinkToken: user.profileLinkToken ?? "",
    profileLink: user.profileLinkToken ? `/u/${user.profileLinkToken}` : "",
    privacySettings: userFeatures(user.id).profileLocked?{...user.privacySettings!,profileVisibility:'nobody',profileVisibilitySelectedUserIds:[]}:user.privacySettings,
    accountDeletionRequestedAt: user.accountDeletionRequestedAt,
    accountDeletionDeletesAt: user.accountDeletionDeletesAt,
    createdAt: user.createdAt
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const buf = (await scrypt(password, salt, 64)) as Buffer;
  return `${salt}:${buf.toString("hex")}`;
}

export async function verifyPassword(password: string, hashed: string): Promise<boolean> {
  const [salt, keyHex] = hashed.split(":");
  if (!salt || !keyHex) return false;
  const calculated = (await scrypt(password, salt, 64)) as Buffer;
  const stored = Buffer.from(keyHex, "hex");
  if (calculated.length !== stored.length) return false;
  return timingSafeEqual(calculated, stored);
}

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function makeOpaqueToken(prefix: "cba" | "cbr") {
  return `${prefix}_${randomBytes(32).toString("base64url")}`;
}

function idleCutoffIso(now: number) {
  return new Date(now - SESSION_IDLE_TIMEOUT_MS).toISOString();
}

function sessionExpiresAtIso(now: number, createdAt = now) {
  return new Date(now + SESSION_IDLE_TIMEOUT_MS).toISOString();
}

function mobileAccessExpiresAtIso(now: number) {
  return new Date(now + MOBILE_ACCESS_TOKEN_TTL_MS).toISOString();
}

function mobileRefreshExpiresAtIso(now: number) {
  return new Date(now + MOBILE_REFRESH_TOKEN_TTL_MS).toISOString();
}

function mobileRefreshExpiresAtForSessionIso(now: number, createdAt: number) {
  return new Date(now + MOBILE_REFRESH_TOKEN_TTL_MS).toISOString();
}

function touchUserLastSeen(userId: string, iso: string) {
  if (!userId) return;
  const db=getDbConnection();
  if((db.prepare("SELECT presence_mode FROM users WHERE id=?").get(userId) as {presence_mode:string}|undefined)?.presence_mode==='offline')return;
  db.transaction(()=>{
    db.prepare("UPDATE users SET last_seen_at = ? WHERE id = ?").run(iso,userId);
    const previous=db.prepare('SELECT last_at FROM message_delivery_cursor WHERE user_id=?').get(userId) as {last_at:string}|undefined;
    db.prepare(`INSERT OR IGNORE INTO message_delivery_state(message_id,delivered_at)
      SELECT m.id,? FROM messages m JOIN chat_members cm ON cm.chat_id=m.chat_id
      WHERE cm.user_id=? AND m.sender_id<>? AND m.created_at>=? AND m.created_at<=?`).run(iso,userId,userId,previous?.last_at||'',iso);
    db.prepare('INSERT INTO message_delivery_cursor(user_id,last_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET last_at=MAX(last_at,excluded.last_at)').run(userId,iso);
  })();
}

function getBearerToken(req: NextRequest) {
  const header = req.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || "";
}

export function pruneExpiredSessions(now = Date.now()) {
  const db = getDbConnection();
  cleanupDueAccountDeletions(now);
  db.exec("CREATE TABLE IF NOT EXISTS session_authority (user_id TEXT PRIMARY KEY,session_id TEXT NOT NULL);CREATE TABLE IF NOT EXISTS session_policy_versions(version TEXT PRIMARY KEY)");
  db.prepare("UPDATE sessions SET trusted=1,expires_at='9999-12-31T23:59:59.999Z' WHERE id IN (SELECT session_id FROM admin_delegations) AND (trusted<>1 OR expires_at<>'9999-12-31T23:59:59.999Z')").run();
  if(!db.prepare("SELECT 1 FROM session_policy_versions WHERE version='idle-30d-v1'").get()) {
    db.transaction(()=>{
      const users=db.prepare("SELECT DISTINCT user_id FROM sessions WHERE trusted=1 AND verified_state='approved' AND expires_at>?").all(new Date(now).toISOString()) as {user_id:string}[];
      users.forEach(u=>primarySessionId(db,u.user_id));
      db.prepare("UPDATE sessions SET expires_at=strftime('%Y-%m-%dT%H:%M:%fZ',COALESCE(last_seen_at,created_at),'+30 days') WHERE expires_at>?").run(new Date(now).toISOString());
      db.prepare("INSERT OR IGNORE INTO session_policy_versions VALUES('idle-30d-v1')").run();
    })();
  }
  db.prepare("UPDATE sessions SET expires_at='9999-12-31T23:59:59.999Z',mobile_refresh_expires_at=CASE WHEN mobile_refresh_token_hash IS NOT NULL THEN '9999-12-31T23:59:59.999Z' ELSE mobile_refresh_expires_at END WHERE verified_state='approved' AND EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id)").run();
  db.prepare(`DELETE FROM sessions WHERE NOT EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id AND sessions.verified_state='approved')
    AND id NOT IN (SELECT session_id FROM admin_delegations) AND (expires_at<=? OR COALESCE(last_seen_at,created_at)<=?)`).run(new Date(now).toISOString(),idleCutoffIso(now));
}

export function hashSessionTokenForLookup(token: string) {
  return hashSessionToken(token);
}

/** Only an already approved, trusted session may receive another device's code.
 * Prefer the device actually in use; session age is not an approval requirement. */
export function getApprovalRecipientSessionId(userId: string, now = Date.now()): string | undefined {
  const row = getDbConnection().prepare(`
    SELECT id FROM sessions
    WHERE user_id = ? AND trusted = 1 AND verified_state = 'approved' AND id NOT IN (SELECT session_id FROM admin_delegations)
      AND expires_at > ? AND (EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id) OR COALESCE(last_seen_at, created_at) > ?)
    ORDER BY COALESCE(last_seen_at, created_at) DESC, created_at ASC, id ASC
    LIMIT 1
  `).get(userId, new Date(now).toISOString(), idleCutoffIso(now)) as {id:string} | undefined;
  return row?.id;
}

export async function createSession(userId: string, meta?: {
  authMethod?:"password"|"email_code"|"google";
  deviceName?: string;
  browser?: string;
  ipAddress?: string;
  approxLocation?: string;
  trusted?: boolean;
  expectedPasswordHash?: string;
  delegated?: boolean;
  verifiedState?: "pending" | "approved" | "denied";
}): Promise<{ token: string; sessionId: string }> {
  return withDbTransaction(db=>{
  if(meta?.expectedPasswordHash&&!(db.prepare('SELECT 1 FROM users WHERE id=? AND password_hash=?').get(userId,meta.expectedPasswordHash)))throw Error('Credentials changed. Sign in again.');
  const token = randomBytes(32).toString("base64url");
  if(isUserSuspended(userId))throw new Error("This account has been suspended.");
  const sessionId = randomBytes(12).toString("hex");
  const now = Date.now();
  pruneExpiredSessions(now);
  primarySessionId(db, userId);
  const hadSessions = Boolean(db.prepare("SELECT 1 FROM sessions WHERE user_id = ? LIMIT 1").get(userId));
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, created_at, last_seen_at, expires_at, device_name, browser, ip_address, approx_location, trusted, verified_state)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sessionId,
    userId,
    hashSessionToken(token),
    new Date(now).toISOString(),
    new Date(now).toISOString(),
    sessionExpiresAtIso(now),
    meta?.deviceName ?? null,
    meta?.browser ?? null,
    meta?.ipAddress ?? null,
    meta?.approxLocation ?? null,
    meta?.trusted ? 1 : 0,
    meta?.verifiedState ?? "approved"
  );
  db.exec('CREATE TABLE IF NOT EXISTS session_login_methods(session_id TEXT PRIMARY KEY,method TEXT NOT NULL)');
  if(meta?.authMethod)db.prepare('INSERT INTO session_login_methods VALUES(?,?)').run(sessionId,meta.authMethod);
  if (!meta?.delegated && !hadSessions && (meta?.verifiedState ?? "approved") === "approved") setPrimarySession(db, userId, sessionId);
  touchUserLastSeen(userId, new Date(now).toISOString());
  return { token, sessionId };
  });
}

export function rotateMobileTokensForSession(sessionId: string, now = Date.now()): MobileTokenPair {
  const db = getDbConnection();
  pruneExpiredSessions(now);
  const ownerRow = db.prepare("SELECT user_id, created_at FROM sessions WHERE id = ?").get(sessionId) as { user_id?: string; created_at?: string } | undefined;
  const createdAt = ownerRow?.created_at ? new Date(ownerRow.created_at).getTime() : now;
  if (!ownerRow?.user_id || isUserSuspended(ownerRow.user_id) || !Number.isFinite(createdAt)) {
    throw new Error("This session is not approved or has expired.");
  }
  const accessToken = makeOpaqueToken("cba");
  const refreshToken = makeOpaqueToken("cbr");
  const accessExpiresAt = mobileAccessExpiresAtIso(now);
  const refreshExpiresAt = primarySessionId(db,String(ownerRow?.user_id))===sessionId ? "9999-12-31T23:59:59.999Z" : mobileRefreshExpiresAtForSessionIso(now, createdAt);
  const result = db.prepare(`
    UPDATE sessions
    SET mobile_access_token_hash = ?,
        mobile_access_expires_at = ?,
        mobile_refresh_token_hash = ?,
        mobile_refresh_expires_at = ?,
        last_seen_at = ?,
        expires_at = CASE WHEN EXISTS(SELECT 1 FROM admin_delegations d WHERE d.session_id=sessions.id) OR EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id) THEN '9999-12-31T23:59:59.999Z' ELSE ? END
    WHERE id = ? AND verified_state <> 'denied'
  `).run(
    hashSessionToken(accessToken),
    accessExpiresAt,
    hashSessionToken(refreshToken),
    refreshExpiresAt,
    new Date(now).toISOString(),
    sessionExpiresAtIso(now, createdAt),
    sessionId
  );
  if (result.changes < 1) {
    throw new Error("This session is not approved or has expired.");
  }
  touchUserLastSeen(ownerRow.user_id, new Date(now).toISOString());
  return { accessToken, refreshToken, accessExpiresAt, refreshExpiresAt, sessionId };
}

export async function createMobileTokensFromSessionToken(sessionToken: string): Promise<MobileTokenPair> {
  const db = getDbConnection();
  const tokenHash = hashSessionToken(sessionToken);
  pruneExpiredSessions();
  const row = db.prepare(`
    SELECT id, user_id
    FROM sessions
    WHERE token_hash = ?
      AND verified_state <> 'denied'
      AND NOT EXISTS (
        SELECT 1
        FROM login_alerts la
        WHERE la.new_session_id = sessions.id
          AND la.status = 'pending'
          AND la.code_hash IS NOT NULL
      )
    LIMIT 1
  `).get(tokenHash) as { id: string; user_id: string } | undefined;
  if (!row) {
    throw new Error("This session is not approved or has expired.");
  }
  touchUserLastSeen(row.user_id, new Date(Date.now()).toISOString());
  return rotateMobileTokensForSession(row.id);
}

export async function refreshMobileTokens(refreshToken: string): Promise<MobileTokenPair> {
  const db = getDbConnection();
  const token = refreshToken.trim();
  if (!token) throw new Error("Missing refresh token.");
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  pruneExpiredSessions(now);
  const row = db.prepare(`
    SELECT id, mobile_refresh_expires_at
    FROM sessions
    WHERE mobile_refresh_token_hash = ?
      AND verified_state <> 'denied'
    LIMIT 1
  `).get(tokenHash) as { id: string; mobile_refresh_expires_at: string | null } | undefined;
  if (!row?.mobile_refresh_expires_at) {
    throw new Error("Refresh token is no longer valid.");
  }
  if (new Date(row.mobile_refresh_expires_at).getTime() <= now) {
    db.prepare(`
      UPDATE sessions
      SET mobile_access_token_hash = NULL,
          mobile_access_expires_at = NULL,
          mobile_refresh_token_hash = NULL,
          mobile_refresh_expires_at = NULL
      WHERE id = ?
    `).run(row.id);
    throw new Error("Refresh token has expired.");
  }
  return rotateMobileTokensForSession(row.id, now);
}

export async function revokeMobileRefreshToken(refreshToken: string) {
  const token = refreshToken.trim();
  if (!token) return;
  const db = getDbConnection();
  db.prepare("DELETE FROM sessions WHERE mobile_refresh_token_hash = ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(hashSessionToken(token));
}

export async function revokeMobileAccessToken(accessToken: string) {
  const token = accessToken.trim();
  if (!token) return;
  const db = getDbConnection();
  db.prepare("DELETE FROM sessions WHERE mobile_access_token_hash = ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(hashSessionToken(token));
}

export async function revokeSession(token: string) {
  const db = getDbConnection();
  const session=db.prepare('SELECT id FROM sessions WHERE token_hash=?').get(hashSessionToken(token)) as {id:string}|undefined;
  if(session&&delegatedSession(session.id,db))throw Error('Use End and return to admin to end admin account access.');
  db.prepare("DELETE FROM sessions WHERE token_hash = ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(hashSessionToken(token));
}

export async function getUserBySessionToken(token: string): Promise<StoredUser | null> {
  const db = getDbConnection();
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  cleanupDueAccountDeletions(now);
  pruneExpiredSessions(now);
  const row = db.prepare(`
    SELECT s.last_seen_at, s.created_at AS session_created_at, u.*
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
      AND NOT EXISTS (
        SELECT 1
        FROM login_alerts la
        WHERE la.new_session_id = s.id
          AND la.status = 'pending'
          AND la.code_hash IS NOT NULL
      )
    LIMIT 1
  `).get(tokenHash) as (Record<string, unknown> & { last_seen_at?: string; session_created_at?: string }) | undefined;
  if (!row||row.banned_at) return null;
  const boundSession=db.prepare('SELECT id FROM sessions WHERE token_hash=?').get(tokenHash) as {id:string};
  if(!validDelegation(boundSession.id,db))return null;
  const lastSeenMs = row.last_seen_at
    ? new Date(String(row.last_seen_at)).getTime()
    : new Date(String(row.session_created_at)).getTime();
  if (now - lastSeenMs >= SESSION_TOUCH_INTERVAL_MS) {
    const seenAt = new Date(now).toISOString();
    db.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = CASE WHEN EXISTS(SELECT 1 FROM admin_delegations d WHERE d.session_id=sessions.id) OR EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id) THEN '9999-12-31T23:59:59.999Z' ELSE ? END WHERE token_hash = ?").run(
      seenAt,
      sessionExpiresAtIso(now, new Date(String(row.session_created_at)).getTime()),
      tokenHash
    );
    touchUserLastSeen(String(row.id), seenAt);
  }
  return mapStoredUser(row);
}

export async function getSessionByMobileAccessToken(token: string): Promise<AuthSessionView | null> {
  const db = getDbConnection();
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  cleanupDueAccountDeletions(now);
  pruneExpiredSessions(now);
  const row = db.prepare(`
    SELECT id, user_id, created_at, mobile_access_expires_at
    FROM sessions
    WHERE mobile_access_token_hash = ?
      AND verified_state <> 'denied'
      AND NOT EXISTS (
        SELECT 1
        FROM login_alerts la
        WHERE la.new_session_id = sessions.id
          AND la.status = 'pending'
          AND la.code_hash IS NOT NULL
      )
    LIMIT 1
  `).get(tokenHash) as {
    id: string;
    user_id: string;
    created_at: string;
    mobile_access_expires_at: string | null;
  } | undefined;
  if (!row?.mobile_access_expires_at||isUserSuspended(row.user_id)) return null;
  if (new Date(row.mobile_access_expires_at).getTime() <= now) return null;
  try{enforceBoundSessionDevice(row.id,row.user_id);}catch{return null;}
  const seenAt = new Date(now).toISOString();
  db.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = CASE WHEN EXISTS(SELECT 1 FROM admin_delegations d WHERE d.session_id=sessions.id) OR EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id) THEN '9999-12-31T23:59:59.999Z' ELSE ? END WHERE id = ?").run(
    seenAt,
    sessionExpiresAtIso(now, new Date(row.created_at).getTime()),
    row.id
  );
  touchUserLastSeen(row.user_id, seenAt);
  return {
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at
  };
}

export async function getUserByMobileAccessToken(token: string): Promise<StoredUser | null> {
  const db = getDbConnection();
  const tokenHash = hashSessionToken(token);
  const now = Date.now();
  cleanupDueAccountDeletions(now);
  pruneExpiredSessions(now);
  const row = db.prepare(`
    SELECT s.id AS session_id, s.created_at AS session_created_at, s.mobile_access_expires_at, u.*
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.mobile_access_token_hash = ?
      AND s.verified_state <> 'denied'
      AND NOT EXISTS (
        SELECT 1
        FROM login_alerts la
        WHERE la.new_session_id = s.id
          AND la.status = 'pending'
          AND la.code_hash IS NOT NULL
      )
    LIMIT 1
  `).get(tokenHash) as (Record<string, unknown> & {
    session_id?: string;
    session_created_at?: string;
    mobile_access_expires_at?: string | null;
  }) | undefined;
  if (!row?.mobile_access_expires_at || !row.session_id || row.banned_at) return null;
  if (new Date(String(row.mobile_access_expires_at)).getTime() <= now) return null;
  try{enforceBoundSessionDevice(String(row.session_id),String(row.id));}catch{return null;}
  const seenAt = new Date(now).toISOString();
  db.prepare("UPDATE sessions SET last_seen_at = ?, expires_at = CASE WHEN EXISTS(SELECT 1 FROM admin_delegations d WHERE d.session_id=sessions.id) OR EXISTS(SELECT 1 FROM session_authority a WHERE a.session_id=sessions.id AND a.user_id=sessions.user_id) THEN '9999-12-31T23:59:59.999Z' ELSE ? END WHERE id = ?").run(
    seenAt,
    sessionExpiresAtIso(now, new Date(String(row.session_created_at ?? now)).getTime()),
    String(row.session_id)
  );
  touchUserLastSeen(String(row.id), seenAt);
  return mapStoredUser(row);
}

export async function getSessionByToken(token: string): Promise<{
  id: string;
  userId: string;
  createdAt: string;
  tokenHash: string;
} | null> {
  const db = getDbConnection();
  const tokenHash = hashSessionToken(token);
  pruneExpiredSessions();
  const row = db.prepare(`
    SELECT id, user_id, created_at, token_hash
    FROM sessions
    WHERE token_hash = ?
    LIMIT 1
  `).get(tokenHash) as { id: string; user_id: string; created_at: string; token_hash: string } | undefined;
  if (!row||isUserSuspended(row.user_id)||!validDelegation(row.id,db)) return null;
  return {
    id: row.id,
    userId: row.user_id,
    createdAt: row.created_at,
    tokenHash: row.token_hash
  };
}

export async function getAuthSessionFromRequest(req: NextRequest): Promise<AuthSessionView | null> {
  const cookieToken = req.cookies.get(SESSION_COOKIE)?.value;
  if (cookieToken) {
    const session = await getSessionByToken(cookieToken);
    if (session) {
      if(delegatedSession(session.id)?!delegatedPathAllowed(req.nextUrl.pathname,req.method):!allowAccountPath(session.userId,req.nextUrl.pathname,req.method))return null;
      if(!archiveRequestAllowed(session.userId,session.id,req.nextUrl.pathname))return null;
      return {
        id: session.id,
        userId: session.userId,
        createdAt: session.createdAt,
        tokenHash: session.tokenHash
      };
    }
  }
  const bearerToken = getBearerToken(req);
  if (!bearerToken) return null;
  const session=await getSessionByMobileAccessToken(bearerToken);
  return session&&allowAccountPath(session.userId,req.nextUrl.pathname,req.method)&&archiveRequestAllowed(session.userId,session.id,req.nextUrl.pathname)?session:null;
}

export async function getAuthUserFromRequest(req: NextRequest): Promise<StoredUser | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const user = await getUserBySessionToken(token);
    if (user) {
      try { const bound=await getSessionByToken(token);if(!bound)return null;if(!delegatedSession(bound.id)){enforceBoundSessionDevice(bound.id,user.id);enforceKnownDeviceCookie(req,user.id,user.username);} }
      catch { return null; }
      const ip=requestIp(req);if(ip&&ip!=="Unknown IP")getDbConnection().prepare("UPDATE sessions SET ip_address=? WHERE token_hash=? AND user_id=?").run(ip,hashSessionToken(token),user.id);
      const session=await getSessionByToken(token);
      if(!session||!archiveRequestAllowed(user.id,session.id,req.nextUrl.pathname))return null;
      if(req.nextUrl.pathname==='/api/me')confirmNativeSession(session.id);
      return (session&&delegatedSession(session.id)?delegatedPathAllowed(req.nextUrl.pathname,req.method):allowAccountPath(user.id,req.nextUrl.pathname,req.method))?user:null;
    }
  }
  const bearerToken = getBearerToken(req);
  if (!bearerToken) return null;
  const user=await getUserByMobileAccessToken(bearerToken);
  if(user){const ip=requestIp(req);if(ip&&ip!=="Unknown IP")getDbConnection().prepare("UPDATE sessions SET ip_address=? WHERE mobile_access_token_hash=? AND user_id=?").run(ip,hashSessionToken(bearerToken),user.id);}
  const session=user?await getSessionByMobileAccessToken(bearerToken):null;
  return user&&session&&allowAccountPath(user.id,req.nextUrl.pathname,req.method)&&archiveRequestAllowed(user.id,session.id,req.nextUrl.pathname)?user:null;
}

export function setSessionCookie(res: NextResponse, token: string, req?: NextRequest) {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: shouldUseSecureCookies(req),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 400 // Server enforces 30-day inactivity for secondary sessions.
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest) {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: shouldUseSecureCookies(req),
    sameSite: "lax",
    path: "/",
    maxAge: 0
  });
}
