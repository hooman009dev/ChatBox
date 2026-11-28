import { createHash, randomInt, randomUUID, timingSafeEqual } from "crypto";
import { getDbConnection, withDbTransaction } from "@/lib/db";
import { hashSessionTokenForLookup, getApprovalRecipientSessionId } from "@/lib/auth";
import { pruneOldLoginAlerts } from "@/lib/login-alert-maintenance";

export const LOGIN_CODE_TTL_MS = 60 * 1000;
export const LOGIN_CODE_RESEND_MS = 50 * 1000;
export const LOGIN_CODE_RATE_LIMIT_WINDOW_MS = 20 * 60 * 1000;
export const LOGIN_CODE_RATE_LIMIT_MAX = 3;
export const LOGIN_CODE_RATE_LIMIT_MESSAGE = "Too many approval codes. Please wait before trying again.";

export class LoginApprovalRateLimitError extends Error {
  statusCode = 429;

  constructor() {
    super(LOGIN_CODE_RATE_LIMIT_MESSAGE);
    this.name = "LoginApprovalRateLimitError";
  }
}

type VisibleLoginCode = {
  code: string;
  expiresAt: string;
};

function saveVisibleLoginCode(alertId: string, value: VisibleLoginCode) {
  const db = getDbConnection();
  db.prepare(`
    INSERT INTO login_alert_code_cache (alert_id, code_plain, expires_at)
    VALUES (?, ?, ?)
    ON CONFLICT(alert_id) DO UPDATE SET code_plain = excluded.code_plain, expires_at = excluded.expires_at
  `).run(alertId, value.code, value.expiresAt);
}

export function persistVisibleLoginApprovalCode(alertId: string, code: string, expiresAt: string) {
  saveVisibleLoginCode(alertId, { code, expiresAt });
}

function readVisibleLoginCode(alertId: string) {
  const db = getDbConnection();
  const row = db.prepare(`
    SELECT code_plain, expires_at
    FROM login_alert_code_cache
    WHERE alert_id = ?
    LIMIT 1
  `).get(alertId) as { code_plain: string; expires_at: string } | undefined;
  if (!row) return undefined;
  return { code: row.code_plain, expiresAt: row.expires_at };
}

function makeNumericLoginCode() {
  return randomInt(0, 1000000).toString().padStart(6, "0");
}

function hashLoginCode(sessionTokenHash: string, code: string) {
  return createHash("sha256").update(`${sessionTokenHash}:${code}`).digest("hex");
}

function safeHashEquals(left: string, right: string) {
  const a = Buffer.from(left, "hex");
  const b = Buffer.from(right, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

function normalizeCode(input: string) {
  const code = input.trim();
  if (!/^\d{6}$/.test(code)) {
    throw new Error("Enter the 6-digit approval code.");
  }
  return code;
}

function codeTimes(now = Date.now()) {
  const codeIssuedAt = new Date(now).toISOString();
  const codeExpiresAt = new Date(now + LOGIN_CODE_TTL_MS).toISOString();
  const resendAvailableAt = new Date(now + LOGIN_CODE_RESEND_MS).toISOString();
  return { codeIssuedAt, codeExpiresAt, resendAvailableAt };
}

export function assertLoginApprovalCodeRateLimit(userId: string, now = Date.now()) {
  const db = getDbConnection();
  const windowStart = new Date(now - LOGIN_CODE_RATE_LIMIT_WINDOW_MS).toISOString();
  db.prepare("DELETE FROM login_approval_code_events WHERE issued_at < ?").run(windowStart);
  const row = db.prepare(`
    SELECT COUNT(*) AS count
    FROM login_approval_code_events
    WHERE user_id = ? AND issued_at >= ?
  `).get(userId, windowStart) as { count: number } | undefined;
  if ((row?.count ?? 0) >= LOGIN_CODE_RATE_LIMIT_MAX) {
    throw new LoginApprovalRateLimitError();
  }
}

export function recordLoginApprovalCodeIssue(userId: string, alertId: string, issuedAt: string) {
  const db = getDbConnection();
  db.prepare(`
    INSERT INTO login_approval_code_events (id, user_id, alert_id, issued_at)
    VALUES (?, ?, ?, ?)
  `).run(randomUUID(), userId, alertId, issuedAt);
}

export function createLoginApprovalCode(alertId: string, sessionTokenHash: string) {
  const code = makeNumericLoginCode();
  const { codeIssuedAt, codeExpiresAt, resendAvailableAt } = codeTimes();
  return {
    code,
    codeHash: hashLoginCode(sessionTokenHash, code),
    codeIssuedAt,
    codeExpiresAt,
    resendAvailableAt
  };
}

export function getVisibleLoginApprovalCode(alertId: string, codeExpiresAt?: string | null) {
  const visible = readVisibleLoginCode(alertId);
  if (!visible) return undefined;
  const expiresAt = codeExpiresAt ?? visible.expiresAt;
  if (new Date(expiresAt).getTime() <= Date.now()) {
    clearLoginApprovalCode(alertId);
    return undefined;
  }
  return visible.code;
}

export function clearLoginApprovalCode(alertId: string) {
  const db = getDbConnection();
  db.prepare("DELETE FROM login_alert_code_cache WHERE alert_id = ?").run(alertId);
}

function getPendingChallenge(challengeToken: string) {
  const db = getDbConnection();
  const tokenHash = hashSessionTokenForLookup(challengeToken);
  const session = db.prepare(`
    SELECT id, user_id, verified_state, token_hash
    FROM sessions
    WHERE token_hash = ?
    LIMIT 1
  `).get(tokenHash) as {
    id: string;
    user_id: string;
    verified_state: "pending" | "approved" | "denied";
    token_hash: string;
  } | undefined;
  if (!session) {
    throw new Error("This verification request is no longer valid. Please sign in again.");
  }
  if (session.verified_state !== "pending") {
    throw new Error("This login request has already been handled.");
  }
  const alert = db.prepare(`
    SELECT id, user_id, new_session_id, status, code_hash, code_issued_at, code_expires_at
    FROM login_alerts
    WHERE new_session_id = ? AND status = 'pending' AND code_hash IS NOT NULL
    ORDER BY created_at DESC
    LIMIT 1
  `).get(session.id) as {
    id: string;
    user_id: string;
    new_session_id: string;
    status: "pending" | "approved" | "denied" | "expired";
    code_hash: string | null;
    code_issued_at: string | null;
    code_expires_at: string | null;
  } | undefined;
  if (!alert?.code_hash || !alert.code_expires_at || !alert.code_issued_at) {
    throw new Error("This verification request is no longer valid. Please sign in again.");
  }
  return { db, tokenHash, session, alert };
}

export async function verifyLoginApprovalCode(input: {
  challengeToken: string;
  code: string;
}) {
  const code = normalizeCode(input.code);
  const verified = await withDbTransaction(() => {
    const { db, tokenHash, session, alert } = getPendingChallenge(input.challengeToken);
    if (new Date(alert.code_expires_at!).getTime() <= Date.now()) {
      throw new Error("This code has expired. Please request a new code.");
    }
    const candidateHash = hashLoginCode(tokenHash, code);
    if (!safeHashEquals(alert.code_hash!, candidateHash)) {
      throw new Error("That code is not correct. Please check the trusted session and try again.");
    }
    db.transaction(() => {
      db.prepare("UPDATE sessions SET trusted = 1, verified_state = 'approved' WHERE id = ?").run(session.id);
      db.prepare(`
        UPDATE login_alerts
        SET status = 'approved', resolved_at = ?, code_hash = NULL, code_issued_at = NULL, code_expires_at = NULL
        WHERE id = ?
      `).run(new Date().toISOString(), alert.id);
    })();
    return {alertId:alert.id, userId:session.user_id};
  });
  clearLoginApprovalCode(verified.alertId);
  pruneOldLoginAlerts(verified.userId);
  return { token: input.challengeToken, userId: verified.userId };
}

export async function resendLoginApprovalCode(input: {
  challengeToken: string;
}) {
  return withDbTransaction(() => {
    const { db, tokenHash, alert } = getPendingChallenge(input.challengeToken);
    const issuedAtMs = new Date(alert.code_issued_at!).getTime();
    const resendAtMs = issuedAtMs + LOGIN_CODE_RESEND_MS;
    if (Date.now() < resendAtMs) {
      throw new Error("Resend Code will be available shortly.");
    }
    assertLoginApprovalCodeRateLimit(alert.user_id);
    const recipient = getApprovalRecipientSessionId(alert.user_id);
    if (!recipient) throw new Error("No trusted device is available to receive this code. Please sign in again.");
    const next = createLoginApprovalCode(alert.id, tokenHash);
    db.prepare(`
      UPDATE login_alerts
      SET code_hash = ?, code_issued_at = ?, code_expires_at = ?, trusted_session_id = ?
      WHERE id = ?
    `).run(next.codeHash, next.codeIssuedAt, next.codeExpiresAt, recipient, alert.id);
    recordLoginApprovalCodeIssue(alert.user_id, alert.id, next.codeIssuedAt);
    persistVisibleLoginApprovalCode(alert.id, next.code, next.codeExpiresAt);
    return {
      expiresAt: next.codeExpiresAt,
      resendAvailableAt: next.resendAvailableAt
    };
  });

}
