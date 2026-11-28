import { getDbConnection } from "@/lib/db";
import fs from "fs";
import {recordModerationDeletion} from "./moderation-service";
import path from "path";

export const ACCOUNT_DELETION_DELAY_MS = 42 * 60 * 60 * 1000;
const PUBLIC_ROOT = path.join(process.cwd(), "public");
const UPLOAD_ROOT = path.join(PUBLIC_ROOT, "uploads");

export type AccountDeletionState = {
  requestedAt: string;
  deletesAt: string;
};

function deletionStateFromRow(row?: { account_deletion_requested_at: string | null; account_deletion_deletes_at: string | null } | null): AccountDeletionState | null {
  if (!row?.account_deletion_requested_at || !row.account_deletion_deletes_at) return null;
  return {
    requestedAt: row.account_deletion_requested_at,
    deletesAt: row.account_deletion_deletes_at
  };
}

function safeUploadPath(...parts: string[]) {
  const out = path.join(UPLOAD_ROOT, ...parts.map((part) => path.basename(part)));
  const relative = path.relative(UPLOAD_ROOT, out);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return out;
}

function uploadPathFromPublicUrl(url?: string | null) {
  if (!url || !url.startsWith("/uploads/")) return null;
  const parts = url.split("/").filter(Boolean).slice(1).map((part) => path.basename(part));
  const out = path.join(UPLOAD_ROOT, ...parts);
  const relative = path.relative(UPLOAD_ROOT, out);
  if (relative.startsWith("..") || path.isAbsolute(relative)) return null;
  return out;
}

function collectAccountUploadPaths(db: ReturnType<typeof getDbConnection>, userId: string) {
  const paths = new Set<string>();
  const add = (value?: string | null) => {
    const filePath = uploadPathFromPublicUrl(value);
    if (filePath) paths.add(filePath);
  };

  const user = db.prepare("SELECT avatar_url FROM users WHERE id = ? LIMIT 1").get(userId) as { avatar_url: string | null } | undefined;
  add(user?.avatar_url);

  const deletedChatRows = db.prepare(`
    SELECT DISTINCT c.id, c.avatar_url
    FROM chats c
    LEFT JOIN chat_members cm ON cm.chat_id = c.id
    WHERE c.owner_id = ?
       OR (c.kind = 'direct' AND cm.user_id = ?)
  `).all(userId, userId) as Array<{ id: string; avatar_url: string | null }>;
  for (const chat of deletedChatRows) add(chat.avatar_url);

  const deletedChatIds = deletedChatRows.map((row) => row.id);
  const messageArgs = [...deletedChatIds, userId];
  const chatClause = deletedChatIds.length ? `m.chat_id IN (${deletedChatIds.map(() => "?").join(", ")}) OR` : "";
  const messageRows = db.prepare(`
    SELECT m.chat_id, m.storage_file_name, m.preview_storage_file_name
    FROM messages m
    WHERE ${chatClause} m.sender_id = ?
  `).all(...messageArgs) as Array<{ chat_id: string; storage_file_name: string | null; preview_storage_file_name: string | null }>;

  for (const message of messageRows) {
    const storagePath = message.storage_file_name ? safeUploadPath(message.chat_id, message.storage_file_name) : null;
    const previewPath = message.preview_storage_file_name ? safeUploadPath(message.chat_id, message.preview_storage_file_name) : null;
    if (storagePath) paths.add(storagePath);
    if (previewPath) paths.add(previewPath);
  }

  return Array.from(paths);
}

function removeFilesBestEffort(paths: string[]) {
  for (const filePath of paths) {
    try {
      fs.rmSync(filePath, { force: true });
    } catch {
      // Database cleanup is authoritative; missing files should not block deletion.
    }
  }
}

export function cleanupDueAccountDeletions(now = Date.now()) {
  const db = getDbConnection();
  const nowIso = new Date(now).toISOString();
  const dueUsers = db.prepare(`
    SELECT id
    FROM users
    WHERE account_deletion_deletes_at IS NOT NULL
      AND account_deletion_deletes_at <= ?
  `).all(nowIso) as Array<{ id: string }>;
  if (!dueUsers.length) return 0;
  const filePaths = dueUsers.flatMap((user) => collectAccountUploadPaths(db, user.id));

  db.transaction(() => {
    for (const user of dueUsers) {
      const affected=db.prepare("SELECT id,chat_id FROM messages WHERE sender_id=? OR chat_id IN (SELECT c.id FROM chats c JOIN chat_members m ON m.chat_id=c.id WHERE c.kind='direct' AND m.user_id=?)").all(user.id,user.id) as Array<{id:string;chat_id:string}>;
      for(const message of affected)recordModerationDeletion(db,message.chat_id,message.id,user.id,'everyone');
      db.prepare(`
        DELETE FROM chats
        WHERE kind = 'direct'
          AND id IN (
            SELECT chat_id
            FROM chat_members
            WHERE user_id = ?
          )
      `).run(user.id);
      for(const table of ['user_wallpapers','account_device_blocks','session_authority','device_session_bindings','device_observations','private_message_reads','conversation_views','account_chat_archives','account_terms_acceptance','account_emails','account_email_policies','account_google','email_devices','identity_challenges']){
        if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(user.id);
      }
      db.prepare("DELETE FROM users WHERE id = ?").run(user.id);
    }
  })();
  removeFilesBestEffort(filePaths);

  return dueUsers.length;
}

export function getAccountDeletionState(userId: string, now = Date.now()): AccountDeletionState | null {
  cleanupDueAccountDeletions(now);
  const row = getDbConnection()
    .prepare("SELECT account_deletion_requested_at, account_deletion_deletes_at FROM users WHERE id = ? LIMIT 1")
    .get(userId) as { account_deletion_requested_at: string | null; account_deletion_deletes_at: string | null } | undefined;
  const state = deletionStateFromRow(row);
  if (!state) return null;
  if (new Date(state.deletesAt).getTime() <= now) {
    cleanupDueAccountDeletions(now);
    return null;
  }
  return state;
}

export function isAccountDeletionPending(userId: string, now = Date.now()) {
  return Boolean(getAccountDeletionState(userId, now));
}

export function scheduleAccountDeletion(userId: string, now = Date.now()): AccountDeletionState {
  cleanupDueAccountDeletions(now);
  const db = getDbConnection();
  const existing = db.prepare(`
    SELECT account_deletion_requested_at, account_deletion_deletes_at
    FROM users
    WHERE id = ?
    LIMIT 1
  `).get(userId) as { account_deletion_requested_at: string | null; account_deletion_deletes_at: string | null } | undefined;
  if (!existing) throw new Error("User not found.");
  const existingState = deletionStateFromRow(existing);
  if (existingState && new Date(existingState.deletesAt).getTime() > now) return existingState;

  const requestedAt = new Date(now).toISOString();
  const deletesAt = new Date(now + ACCOUNT_DELETION_DELAY_MS).toISOString();
  db.prepare(`
    UPDATE users
    SET account_deletion_requested_at = ?,
        account_deletion_deletes_at = ?
    WHERE id = ?
  `).run(requestedAt, deletesAt, userId);
  return { requestedAt, deletesAt };
}

export function cancelAccountDeletion(userId: string) {
  const db = getDbConnection();
  const result = db.prepare(`
    UPDATE users
    SET account_deletion_requested_at = NULL,
        account_deletion_deletes_at = NULL
    WHERE id = ?
  `).run(userId);
  if (result.changes === 0) throw new Error("User not found.");
}
