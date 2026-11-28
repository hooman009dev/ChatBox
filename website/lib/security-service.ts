import {undeliveredNativeSessions} from './native-session-delivery';
import { randomUUID } from "crypto";
import { sessionCapabilities, primarySessionId } from "@/lib/session-authority";
import { getDbConnection, readDb, withDbTransaction } from "@/lib/db";
import { assertPasswordOrThrow, hashPassword, pruneExpiredSessions, verifyPassword } from "@/lib/auth";
import { clearLoginApprovalCode, getVisibleLoginApprovalCode } from "@/lib/login-code-service";
import { pruneOldLoginAlerts } from "@/lib/login-alert-maintenance";
import { normalizeIpAddress } from "@/lib/request-meta";
import { sessionDeviceRelation } from "@/lib/session-device-policy";
import {delegatedSession} from './admin-delegation';
import type { PublicUser } from "@/lib/types";

export const SENSITIVE_SESSION_LOCK_MESSAGE = "For security reasons, this action is unavailable until this session is at least 48 hours old.";

export function assertSensitiveSessionUnlocked(input: {
  userId: string;
  currentSessionId: string;
}) {
  const db = getDbConnection();
  pruneExpiredSessions();
  const current = db.prepare("SELECT created_at, verified_state FROM sessions WHERE id = ? AND user_id = ? LIMIT 1").get(input.currentSessionId, input.userId) as { created_at: string; verified_state: string } | undefined;
  if (!current) throw new Error("Current session was not found.");
  if (current.verified_state !== "approved") throw new Error("Verify this session before changing security settings.");
  if (!sessionCapabilities(db,input.userId,input.currentSessionId).canManageSecurity) {
    throw new Error(SENSITIVE_SESSION_LOCK_MESSAGE);
  }
  return current;
}

export async function getSecuritySessions(userId: string, currentSessionId?: string, currentRequestIp?: string) {
  const awaitingDelivery=undeliveredNativeSessions();
  pruneExpiredSessions();
  const db = getDbConnection();
  db.exec(`CREATE TABLE IF NOT EXISTS device_session_bindings(session_id TEXT PRIMARY KEY,user_id TEXT NOT NULL,device_id TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS device_observations(user_id TEXT NOT NULL,device_id TEXT NOT NULL,username TEXT NOT NULL,signals_json TEXT NOT NULL,observed_at TEXT NOT NULL,PRIMARY KEY(user_id,device_id));`);
  const cleanRequestIp = normalizeIpAddress(currentRequestIp);
  if (currentSessionId && cleanRequestIp && cleanRequestIp !== "Unknown IP") {
    db.prepare(`
      UPDATE sessions
      SET ip_address = ?
      WHERE id = ? AND user_id = ? AND (ip_address IS NULL OR ip_address = '' OR ip_address = 'Unknown IP' OR ip_address <> ?)
    `).run(cleanRequestIp, currentSessionId, userId, cleanRequestIp);
  }
  const rows = db.prepare(`
    SELECT id, user_id, created_at, last_seen_at, device_name, browser, ip_address, approx_location, trusted, verified_state
    FROM sessions
    WHERE user_id = ?
    ORDER BY created_at DESC
  `).all(userId) as Array<{
    id: string;
    user_id: string;
    created_at: string;
    last_seen_at: string | null;
    device_name: string | null;
    browser: string | null;
    ip_address: string | null;
    approx_location: string | null;
    trusted: number;
    verified_state: "pending" | "approved" | "denied";
  }>;
  const currentIpSet = new Set<string>();
  const access=currentSessionId?sessionCapabilities(db,userId,currentSessionId):null;
  const primary=primarySessionId(db,userId);
  const storedCurrentIp = normalizeIpAddress(rows.find((s) => s.id === currentSessionId)?.ip_address);
  if (storedCurrentIp && storedCurrentIp !== "Unknown IP") currentIpSet.add(storedCurrentIp);
  if (cleanRequestIp && cleanRequestIp !== "Unknown IP") currentIpSet.add(cleanRequestIp);
  const sessions = rows.filter(s=>s.id===currentSessionId||!awaitingDelivery.has(s.id)).map((s) => {
    const ipAddress = normalizeIpAddress(s.ip_address);
    const sameIpAsCurrent = Boolean(
      ipAddress &&
      ipAddress !== "Unknown IP" &&
      currentIpSet.has(ipAddress)
    );
    const relation=sessionDeviceRelation(db,userId,currentSessionId||'',s.id);
    const {sameDeviceAsCurrent,highDeviceSimilarity}=relation;
    const isPrimary=s.id===primary;
    const adminDelegated=Boolean(delegatedSession(s.id,db));
    const identified=Boolean(db.prepare('SELECT 1 FROM device_session_bindings WHERE session_id=? AND user_id=?').get(s.id,userId));
    const reportBlockedReason=adminDelegated?'admin_session':s.id===currentSessionId||sameDeviceAsCurrent||highDeviceSimilarity?'same_device':isPrimary||s.trusted===1?'trusted':!access?.canReportDevices?'permission':!identified?'unknown_device':null;
    return {
    id: s.id,
    userId: s.user_id,
    loginTime: s.created_at,
    lastSeenAt: s.last_seen_at ?? s.created_at,
    deviceName: s.device_name || "Unknown Device",
    browser: /^ChatBox (?:Windows|Desktop) App$/.test(s.device_name||"")?"Desktop App":s.browser || "Unknown Browser",
    ipAddress: ipAddress || "Unknown IP",
    approxLocation: s.approx_location || "Unknown",
    trusted: adminDelegated||s.trusted === 1,
    adminDelegated,
    verifiedState: s.verified_state || "approved",
    isCurrent: currentSessionId ? s.id === currentSessionId : false,
    sameIpAsCurrent,
    sameDeviceAsCurrent,
    highDeviceSimilarity,
    isPrimary,
    canSignOut:Boolean(access?.canManageSecurity&&s.id!==currentSessionId&&!isPrimary&&!adminDelegated),
    canReport:reportBlockedReason===null,
    reportBlockedReason,
    canApprove: Boolean(s.verified_state==='pending'&&s.id!==currentSessionId&&db.prepare("SELECT 1 FROM login_alerts la JOIN sessions actor ON actor.id=la.trusted_session_id WHERE la.user_id=? AND la.new_session_id=? AND la.status='pending' AND la.trusted_session_id=? AND actor.trusted=1 AND actor.verified_state='approved' AND la.code_hash IS NULL").get(userId,s.id,currentSessionId||'')),
    canDeny: Boolean(s.verified_state==='pending'&&s.id!==currentSessionId&&db.prepare("SELECT 1 FROM login_alerts la JOIN sessions actor ON actor.id=la.trusted_session_id WHERE la.user_id=? AND la.new_session_id=? AND la.status='pending' AND la.trusted_session_id=? AND actor.trusted=1 AND actor.verified_state='approved'").get(userId,s.id,currentSessionId||'')),
    canTrust:Boolean(access?.canGrantTrust&&!isPrimary&&!adminDelegated&&s.verified_state==='approved')
  };
  });
  sessions.sort((a, b) => {
    if (a.isCurrent && !b.isCurrent) return -1;
    if (!a.isCurrent && b.isCurrent) return 1;
    return new Date(b.loginTime).getTime() - new Date(a.loginTime).getTime();
  });
  return sessions;
}

export async function revokeSessionById(input: {
  userId: string;
  currentSessionId: string;
  targetSessionId: string;
}) {
  if (input.targetSessionId === input.currentSessionId) {
    throw new Error("Current session cannot be signed out from this page.");
  }
  const db = getDbConnection();
  assertSensitiveSessionUnlocked({
    userId: input.userId,
    currentSessionId: input.currentSessionId,
  });
  if(delegatedSession(input.targetSessionId,db))throw new Error('Only the managing administrator can end admin account access.');
  if(primarySessionId(db,input.userId)===input.targetSessionId)throw new Error("Only an administrator can revoke the primary session.");
  const result=db.prepare("DELETE FROM sessions WHERE id = ? AND user_id = ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(input.targetSessionId, input.userId);
  if(!result.changes)throw new Error("Session not found.");
}

export async function revokeOtherSessions(input: {
  userId: string;
  currentSessionId: string;
}) {
  const db = getDbConnection();
  assertSensitiveSessionUnlocked({
    userId: input.userId,
    currentSessionId: input.currentSessionId,
  });
  db.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ? AND id <> ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(input.userId, input.currentSessionId,primarySessionId(db,input.userId)||"");
}

export async function changePasswordSecure(input: {
  userId: string;
  currentSessionId: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}) {
  if (typeof input.currentPassword !== "string" || typeof input.newPassword !== "string" || typeof input.confirmPassword !== "string") {
    throw new Error("Enter your current password and new password.");
  }
  if (input.newPassword !== input.confirmPassword) {
    throw new Error("New password and confirmation do not match.");
  }
  assertPasswordOrThrow(input.newPassword);
  const db = getDbConnection();
  pruneExpiredSessions();
  const currentSession = db.prepare("SELECT verified_state FROM sessions WHERE id = ? AND user_id = ? AND expires_at > ? LIMIT 1").get(input.currentSessionId, input.userId, new Date().toISOString()) as { verified_state: string } | undefined;
  if (!currentSession) throw new Error("Current session was not found.");
  if (currentSession.verified_state !== "approved") throw new Error("Verify this session before changing your password.");
  const user = db.prepare("SELECT password_hash FROM users WHERE id = ? LIMIT 1").get(input.userId) as { password_hash: string } | undefined;
  if (!user) throw new Error("User not found.");
  const ok = await verifyPassword(input.currentPassword, user.password_hash);
  if (!ok) throw new Error("Current password is incorrect.");
  assertSensitiveSessionUnlocked(input);
  const nextHash = await hashPassword(input.newPassword);
  db.transaction(() => {
    assertSensitiveSessionUnlocked(input);
    // Recheck after hashing: a concurrent reset or revocation must not be bypassed.
    const live = db.prepare("SELECT id FROM sessions WHERE id = ? AND user_id = ? AND verified_state = 'approved' AND expires_at > ?").get(input.currentSessionId, input.userId, new Date().toISOString());
    if (!live) throw new Error("Current session was not found.");
    const updated = db.prepare("UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?").run(nextHash, input.userId, user.password_hash);
    if (updated.changes !== 1) throw new Error("Your password changed. Enter your current password and try again.");
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND id <> ? AND id <> ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(input.userId, input.currentSessionId,primarySessionId(db,input.userId)||"");
  })();
}

export async function getLoginAlerts(userId: string, currentSessionId?: string) {
  const awaitingDelivery=undeliveredNativeSessions();
  const db = getDbConnection();
  pruneOldLoginAlerts(userId);
  const currentSession = currentSessionId
    ? db.prepare("SELECT trusted, verified_state FROM sessions WHERE id = ? AND user_id = ? AND expires_at > ? LIMIT 1").get(currentSessionId, userId, new Date().toISOString()) as {
      trusted: number;
      verified_state: "pending" | "approved" | "denied";
    } | undefined
    : undefined;
  const canViewApprovalCodes = Boolean(currentSession && currentSession.trusted === 1 && currentSession.verified_state === "approved");
  if (!canViewApprovalCodes || !currentSessionId) return [];
  const rows = db.prepare(`
    SELECT la.id, la.status, la.created_at, la.resolved_at, la.new_session_id, la.trusted_session_id,
           la.code_issued_at, la.code_expires_at,
           la.device_name AS alert_device_name,
           la.browser AS alert_browser,
           la.ip_address AS alert_ip_address,
           la.approx_location AS alert_approx_location,
           la.login_time AS alert_login_time,
           s.device_name AS session_device_name,
           s.browser AS session_browser,
           s.ip_address AS session_ip_address,
           s.approx_location AS session_approx_location,
           s.created_at AS session_login_time
    FROM login_alerts la
    LEFT JOIN sessions s ON s.id = la.new_session_id
    WHERE la.user_id = ? AND la.trusted_session_id = ? AND la.new_session_id <> ?
      AND (
        la.status = 'pending'
        OR la.id IN (
          SELECT id
          FROM login_alerts
          WHERE user_id = ? AND status <> 'pending'
          ORDER BY COALESCE(resolved_at, created_at) DESC, created_at DESC
          LIMIT 3
        )
      )
    ORDER BY la.created_at DESC
  `).all(userId, currentSessionId, currentSessionId, userId) as Array<{
    id: string;
    status: "pending" | "approved" | "denied" | "expired";
    created_at: string;
    resolved_at: string | null;
    new_session_id: string;
    trusted_session_id: string;
    code_issued_at: string | null;
    code_expires_at: string | null;
    alert_device_name: string | null;
    alert_browser: string | null;
    alert_ip_address: string | null;
    alert_approx_location: string | null;
    alert_login_time: string | null;
    session_device_name: string | null;
    session_browser: string | null;
    session_ip_address: string | null;
    session_approx_location: string | null;
    session_login_time: string | null;
  }>;
  return rows.filter(row=>!awaitingDelivery.has(row.new_session_id)).map((row) => {
    const code = row.status === "pending" && canViewApprovalCodes
      ? getVisibleLoginApprovalCode(row.id, row.code_expires_at)
      : undefined;
    return {
      id: row.id,
      status: row.status,
      informationOnly: row.status === "approved" && row.resolved_at === null,
      created_at: row.created_at,
      resolved_at: row.resolved_at,
      new_session_id: row.new_session_id,
      device_name: row.alert_device_name || row.session_device_name || "Unknown Device",
      browser: row.alert_browser || row.session_browser || "Unknown Browser",
      ip_address: normalizeIpAddress(row.alert_ip_address || row.session_ip_address) || "Unknown IP",
      approx_location: row.alert_approx_location || row.session_approx_location || "Unknown",
      login_time: row.alert_login_time || row.session_login_time || row.created_at,
      code,
      codeIssuedAt: row.code_issued_at,
      codeExpiresAt: row.code_expires_at
    };
  });
}

export async function respondToLoginAlert(input: {
  userId: string;
  alertId: string;
  action: "approve" | "deny";
  secureCurrentPassword?: string;
  secureNewPassword?: string;
  secureConfirmPassword?: string;
  currentSessionId?: string;
}) {
  const alert = await withDbTransaction(db => {
    const alert = db.prepare("SELECT * FROM login_alerts WHERE id = ? AND user_id = ? LIMIT 1").get(input.alertId, input.userId) as {
      id: string;
      status: "pending" | "approved" | "denied" | "expired";
      new_session_id: string;
      trusted_session_id: string;
      code_hash: string | null;
    } | undefined;
    if (!alert) throw new Error("Security alert not found.");
    if(delegatedSession(alert.new_session_id,db))throw new Error('Admin account access cannot be denied by the account owner.');
    const recipient = db.prepare("SELECT trusted, verified_state FROM sessions WHERE id = ? AND user_id = ? AND expires_at > ?").get(input.currentSessionId ?? "", input.userId, new Date().toISOString()) as { trusted: number; verified_state: string } | undefined;
    if (!recipient || recipient.trusted !== 1 || recipient.verified_state !== "approved" || alert.trusted_session_id !== input.currentSessionId || alert.new_session_id === input.currentSessionId) throw new Error("Only the selected trusted device can respond to this alert.");
    if (alert.status !== "pending") throw new Error("This security alert has already been handled.");
    if (input.action === "approve") {
      if (alert.code_hash) throw new Error("Enter the approval code on the new device to finish signing in.");
      db.prepare("UPDATE sessions SET trusted = 1, verified_state = 'approved' WHERE id = ?").run(alert.new_session_id);
      db.prepare("UPDATE login_alerts SET status = 'approved', resolved_at = ?, code_hash = NULL, code_issued_at = NULL, code_expires_at = NULL WHERE id = ?").run(new Date().toISOString(), alert.id);
    } else {
      db.prepare("DELETE FROM sessions WHERE id = ? AND id NOT IN (SELECT session_id FROM admin_delegations)").run(alert.new_session_id);
      db.prepare("UPDATE login_alerts SET status = 'denied', resolved_at = ?, code_hash = NULL, code_issued_at = NULL, code_expires_at = NULL WHERE id = ?").run(new Date().toISOString(), alert.id);
    }
    return alert;
  });
  clearLoginApprovalCode(alert.id);
  pruneOldLoginAlerts(input.userId);
  if(input.action === 'approve') return { message: "New device verified successfully." };
  if (!input.currentSessionId || !input.secureCurrentPassword || !input.secureNewPassword || !input.secureConfirmPassword) {
    return { message: "Security response recorded. Please complete password reset." };
  }
  await changePasswordSecure({
    userId: input.userId,
    currentSessionId: input.currentSessionId,
    currentPassword: input.secureCurrentPassword,
    newPassword: input.secureNewPassword,
    confirmPassword: input.secureConfirmPassword
  });
  return { message: "Your account has been secured and your password has been updated." };
}

export async function isFriend(userId: string, otherUserId: string): Promise<boolean> {
  const db = await readDb();
  return db.friendRequests.some((rel) =>
    rel.status === "accepted" &&
    ((rel.fromUserId === userId && rel.toUserId === otherUserId) || (rel.toUserId === userId && rel.fromUserId === otherUserId))
  );
}

export function randomSecurityId() {
  return randomUUID();
}

export function setSessionTrust(userId:string,currentSessionId:string,targetSessionId:string,trusted:boolean){
 const db=getDbConnection();pruneExpiredSessions();
 db.transaction(()=>{
  if(!sessionCapabilities(db,userId,currentSessionId).canGrantTrust)throw Error('Use an approved trusted session to change device trust.');
  if(currentSessionId===targetSessionId)throw Error('Manage this device from another trusted session.');
  if(delegatedSession(targetSessionId,db))throw Error('Admin account access is already trusted and cannot be changed.');
  if(primarySessionId(db,userId)===targetSessionId)throw Error('The primary session is always trusted.');
  const target=db.prepare("SELECT 1 FROM sessions WHERE id=? AND user_id=? AND verified_state='approved' AND expires_at>?").get(targetSessionId,userId,new Date().toISOString());
  if(!target)throw Error('Approve this sign-in before trusting the session.');
  db.prepare('UPDATE sessions SET trusted=? WHERE id=? AND user_id=?').run(trusted?1:0,targetSessionId,userId);
 })();
}
