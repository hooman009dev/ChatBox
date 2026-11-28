import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "crypto";
import type {
  DatabaseShape,
  StoredBlockRelation,
  StoredCallIceCandidate,
  StoredCallSession,
  StoredCallSignal,
  StoredChannelAdmin,
  StoredChannelBan,
  StoredChat,
  StoredFriendRequest,
  StoredLoginAlert,
  StoredMessage,
  StoredMessageReaction,
  StoredSession,
  StoredUser,
  PrivacySettings
} from "@/lib/types";

const DB_DIR = path.join(process.cwd(), "data");
const SQLITE_FILE = path.join(DB_DIR, "chatbox.db");
const LEGACY_SQLITE_FILE = path.join(DB_DIR, "db.sqlite");
const LEGACY_JSON_FILE = path.join(DB_DIR, "db.json");
const ENCRYPTION_KEY_FILE = path.join(DB_DIR, "db.encryption.key");
const SCHEMA_VERSION = "10";

type SqliteDb = InstanceType<typeof Database>;
type EncryptedField = { ciphertext: Buffer; iv: Buffer; tag: Buffer; keyVersion: string } | null;
type MessageRow = {
  edited_at: string | null;
  id: string;
  chat_id: string;
  sender_id: string;
  kind: StoredMessage["kind"];
  text_ciphertext: Buffer | null;
  text_iv: Buffer | null;
  text_tag: Buffer | null;
  text_key_version: string | null;
  file_url: string | null;
  file_name_ciphertext: Buffer | null;
  file_name_iv: Buffer | null;
  file_name_tag: Buffer | null;
  file_name_key_version: string | null;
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

type EncryptionConfig = {
  key: Buffer;
  keyVersion: string;
};

const initialDb: DatabaseShape = {
  users: [],
  sessions: [],
  loginAlerts: [],
  blockedUsers: [],
  friendRequests: [],
  chats: [],
  channelAdmins: [],
  channelBans: [],
  messages: [],
  calls: []
};

let conn: SqliteDb | null = null;
let encryptionConfig: EncryptionConfig | null = null;
let writeLock: Promise<void> = Promise.resolve();

function normalizeDb(parsed: Partial<DatabaseShape> | null | undefined): DatabaseShape {
  return {
    users: parsed?.users ?? [],
    sessions: parsed?.sessions ?? [],
    loginAlerts: parsed?.loginAlerts ?? [],
    blockedUsers: parsed?.blockedUsers ?? [],
    friendRequests: parsed?.friendRequests ?? [],
    chats: parsed?.chats ?? [],
    channelAdmins: parsed?.channelAdmins ?? [],
    channelBans: parsed?.channelBans ?? [],
    messages: parsed?.messages ?? [],
    calls: parsed?.calls ?? []
  };
}

function parseMaybeJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function loadLegacyJsonIfExists(): DatabaseShape {
  try {
    if (!fs.existsSync(LEGACY_JSON_FILE)) return initialDb;
    const raw = fs.readFileSync(LEGACY_JSON_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<DatabaseShape>;
    return normalizeDb(parsed);
  } catch {
    return initialDb;
  }
}

function migrateLegacySqliteIfNeeded() {
  if (fs.existsSync(SQLITE_FILE)) return;
  if (!fs.existsSync(LEGACY_SQLITE_FILE)) return;
  fs.renameSync(LEGACY_SQLITE_FILE, SQLITE_FILE);
}

function normalizeKeyMaterial(raw: string): Buffer {
  const trimmed = raw.trim();
  if (/^[a-fA-F0-9]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, "hex");
  }
  if (/^[A-Za-z0-9+/=]+$/.test(trimmed) && trimmed.length >= 43) {
    try {
      const out = Buffer.from(trimmed, "base64");
      if (out.length >= 32) return out.subarray(0, 32);
    } catch {
      // fall through
    }
  }
  return createHash("sha256").update(trimmed).digest();
}

function ensureEncryptionConfig(): EncryptionConfig {
  if (encryptionConfig) return encryptionConfig;
  fs.mkdirSync(DB_DIR, { recursive: true });
  const raw = (process.env.DB_ENCRYPTION_KEY ?? "").trim();
  let key: Buffer;
  if (raw) {
    key = normalizeKeyMaterial(raw);
  } else if (fs.existsSync(ENCRYPTION_KEY_FILE)) {
    key = normalizeKeyMaterial(fs.readFileSync(ENCRYPTION_KEY_FILE, "utf8"));
  } else {
    key = randomBytes(32);
    fs.writeFileSync(ENCRYPTION_KEY_FILE, key.toString("hex"), "utf8");
  }
  if (key.length !== 32) {
    key = createHash("sha256").update(key).digest();
  }
  encryptionConfig = {
    key,
    keyVersion: (process.env.DB_ENCRYPTION_KEY_VERSION ?? "v1").trim() || "v1"
  };
  return encryptionConfig;
}

function encryptField(value?: string | null): EncryptedField {
  if (value == null) return null;
  const input = String(value);
  const { key, keyVersion } = ensureEncryptionConfig();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(input, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return { ciphertext, iv, tag, keyVersion };
}

function decryptField(ciphertext?: Buffer | null, iv?: Buffer | null, tag?: Buffer | null): string | undefined {
  if (!ciphertext || !iv || !tag) return undefined;
  const { key } = ensureEncryptionConfig();
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plain.toString("utf8");
}

function setMeta(db: SqliteDb, key: string, value: string) {
  db.prepare(`
    INSERT INTO app_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `).run(key, value);
}

function getMeta(db: SqliteDb, key: string): string {
  const row = db.prepare("SELECT value FROM app_meta WHERE key = ?").get(key) as { value: string } | undefined;
  return row?.value ?? "";
}

function normalizeWaveform(value: unknown): number[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => Number(item))
    .filter((item) => Number.isFinite(item))
    .map((item) => Math.max(0.04, Math.min(1, item)))
    .slice(0, 96);
}

function makeChannelLinkToken() {
  return `cc_${randomBytes(9).toString("hex")}`;
}

function normalizeChannelIdForBackfill(input: string) {
  const cleaned = input
    .trim()
    .replace(/^#+/, "")
    .replace(/[^a-zA-Z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 32);
  return cleaned || `channel_${randomBytes(2).toString("hex")}`;
}

function uniqueChannelIdForBackfill(db: SqliteDb, input: string, chatId: string) {
  const base = normalizeChannelIdForBackfill(input);
  let candidate = base;
  let suffix = 1;
  while (true) {
    const row = db.prepare(`
      SELECT id
      FROM chats
      WHERE channel_id_lower = ? AND id <> ?
      LIMIT 1
    `).get(candidate.toLowerCase(), chatId) as { id: string } | undefined;
    if (!row) return candidate;
    suffix += 1;
    const tail = `_${suffix}`;
    candidate = `${base.slice(0, Math.max(1, 32 - tail.length))}${tail}`;
  }
}

function ensureSchema(db: SqliteDb) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      username_lower TEXT NOT NULL UNIQUE,
      display_name TEXT NOT NULL,
      avatar_url TEXT,
      phone TEXT,
      bio TEXT,
      discoverable_by_link_only INTEGER NOT NULL DEFAULT 0,
      presence_mode TEXT NOT NULL DEFAULT 'online',
      manual_offline_at TEXT,
      last_seen_at TEXT,
      profile_link_token TEXT,
      group_invites TEXT NOT NULL DEFAULT 'friends',
      message_forwarding TEXT NOT NULL DEFAULT 'everyone',
      online_status_visibility TEXT NOT NULL DEFAULT 'everyone',
      profile_visibility TEXT NOT NULL DEFAULT 'everyone',
      online_status_selected_user_ids TEXT,
      profile_visibility_selected_user_ids TEXT,
      new_login_verification_mode TEXT NOT NULL DEFAULT 'allow_ask_trusted',
      screen_protection_enabled INTEGER NOT NULL DEFAULT 0,
      account_deletion_requested_at TEXT,
      account_deletion_deletes_at TEXT,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_username_lower ON users(username_lower);

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      mobile_access_token_hash TEXT UNIQUE,
      mobile_access_expires_at TEXT,
      mobile_refresh_token_hash TEXT UNIQUE,
      mobile_refresh_expires_at TEXT,
      created_at TEXT NOT NULL,
      last_seen_at TEXT,
      expires_at TEXT NOT NULL,
      device_name TEXT,
      browser TEXT,
      ip_address TEXT,
      approx_location TEXT,
      trusted INTEGER NOT NULL DEFAULT 0,
      verified_state TEXT NOT NULL DEFAULT 'approved',
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id_expires_at ON sessions(user_id, expires_at);
    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE TABLE IF NOT EXISTS admin_delegations(session_id TEXT PRIMARY KEY,admin_id TEXT NOT NULL,panel_session_id TEXT NOT NULL);

    CREATE TABLE IF NOT EXISTS login_alerts (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      trusted_session_id TEXT NOT NULL,
      new_session_id TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      resolved_at TEXT,
      code_hash TEXT,
      code_issued_at TEXT,
      code_expires_at TEXT,
      device_name TEXT,
      browser TEXT,
      ip_address TEXT,
      approx_location TEXT,
      login_time TEXT,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_login_alerts_user_status_created ON login_alerts(user_id, status, created_at);
    CREATE INDEX IF NOT EXISTS idx_login_alerts_new_session ON login_alerts(new_session_id);
    CREATE TABLE IF NOT EXISTS login_alert_code_cache (
      alert_id TEXT PRIMARY KEY,
      code_plain TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      FOREIGN KEY(alert_id) REFERENCES login_alerts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_login_alert_code_cache_expires ON login_alert_code_cache(expires_at);
    CREATE TABLE IF NOT EXISTS login_approval_code_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      alert_id TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(alert_id) REFERENCES login_alerts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_login_approval_code_events_user_issued ON login_approval_code_events(user_id, issued_at);

    CREATE TABLE IF NOT EXISTS block_relations (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      blocked_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(blocked_user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_block_relations_pair ON block_relations(user_id, blocked_user_id);

    CREATE TABLE IF NOT EXISTS friend_requests (
      id TEXT PRIMARY KEY,
      from_user_id TEXT NOT NULL,
      to_user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(from_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(to_user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_friend_requests_pair_status ON friend_requests(from_user_id, to_user_id, status);
    CREATE INDEX IF NOT EXISTS idx_friend_requests_to_status ON friend_requests(to_user_id, status);

    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      kind TEXT NOT NULL,
      title TEXT NOT NULL,
      avatar_url TEXT,
      owner_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      direct_pair_key TEXT,
      channel_id TEXT,
      channel_id_lower TEXT,
      channel_link_token TEXT,
      channel_private INTEGER NOT NULL DEFAULT 0,
      channel_show_admin_names INTEGER NOT NULL DEFAULT 1,
      channel_allow_member_messages INTEGER NOT NULL DEFAULT 0,
      channel_allow_member_reactions INTEGER NOT NULL DEFAULT 1,
      channel_allow_member_link_copy INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY(owner_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_direct_pair_key ON chats(direct_pair_key);

    CREATE TABLE IF NOT EXISTS chat_members (
      chat_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY(chat_id, user_id),
      FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_chat_members_user_chat ON chat_members(user_id, chat_id);

    CREATE TABLE IF NOT EXISTS channel_admins (
      chat_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      can_post INTEGER NOT NULL DEFAULT 0,
      can_invite INTEGER NOT NULL DEFAULT 0,
      can_kick INTEGER NOT NULL DEFAULT 0,
      can_ban INTEGER NOT NULL DEFAULT 0,
      can_delete_messages INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      PRIMARY KEY(chat_id, user_id),
      FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_channel_admins_user_chat ON channel_admins(user_id, chat_id);

    CREATE TABLE IF NOT EXISTS channel_bans (
      chat_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      banned_by_user_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY(chat_id, user_id),
      FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(banned_by_user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_channel_bans_user_chat ON channel_bans(user_id, chat_id);

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      sender_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      text_ciphertext BLOB,
      text_iv BLOB,
      text_tag BLOB,
      text_key_version TEXT,
      file_url TEXT,
      file_name_ciphertext BLOB,
      file_name_iv BLOB,
      file_name_tag BLOB,
      file_name_key_version TEXT,
      storage_file_name TEXT,
      mime_type TEXT,
      preview_storage_file_name TEXT,
      preview_mime_type TEXT,
      preview_width INTEGER,
      preview_height INTEGER,
      duration_sec INTEGER,
      voice_waveform TEXT,
      forwarded_from_user_id TEXT,
      forwarded_from_message_id TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE,
      FOREIGN KEY(sender_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_messages_chat_created ON messages(chat_id, created_at, id);
    CREATE INDEX IF NOT EXISTS idx_messages_sender_created ON messages(sender_id, created_at);

    CREATE TABLE IF NOT EXISTS message_reactions (
      message_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      emoji TEXT NOT NULL,
      PRIMARY KEY(message_id, user_id),
      FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_message_reactions_message_user_emoji ON message_reactions(message_id, user_id, emoji);

    CREATE TABLE IF NOT EXISTS message_seen (
      message_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY(message_id, user_id),
      FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_message_seen_message_user ON message_seen(message_id, user_id);

    CREATE TABLE IF NOT EXISTS message_deletions (
      message_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY(message_id, user_id),
      FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_message_deletions_message_user ON message_deletions(message_id, user_id);

    CREATE TABLE IF NOT EXISTS calls (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      initiator_id TEXT NOT NULL,
      media_intent TEXT,
      offer_sdp TEXT,
      answer_sdp TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      ended_by_user_id TEXT,
      FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE,
      FOREIGN KEY(initiator_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_calls_chat_status_updated ON calls(chat_id, status, updated_at);

    CREATE TABLE IF NOT EXISTS call_participants (
      call_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY(call_id, user_id),
      FOREIGN KEY(call_id) REFERENCES calls(id) ON DELETE CASCADE,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS call_signals (
      id TEXT PRIMARY KEY,
      call_id TEXT NOT NULL,
      from_user_id TEXT NOT NULL,
      to_user_id TEXT NOT NULL,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(call_id) REFERENCES calls(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS call_ice_candidates (
      id TEXT PRIMARY KEY,
      call_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      candidate TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY(call_id) REFERENCES calls(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS opened_direct_chats (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      chat_id TEXT NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
      PRIMARY KEY(user_id,chat_id)
    );
    CREATE TABLE IF NOT EXISTS user_ui_progress (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      onboarding_done INTEGER NOT NULL DEFAULT 0,
      download_started INTEGER NOT NULL DEFAULT 0,
      download_hint_seen INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS user_activities (
      user_id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(chat_id) REFERENCES chats(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_user_activities_chat_updated ON user_activities(chat_id, updated_at);
  `);
  const membershipColumns=(db.prepare('PRAGMA table_info(chat_members)').all() as {name:string}[]).map(c=>c.name);
  if(!membershipColumns.includes('joined_at')) {db.exec("ALTER TABLE chat_members ADD COLUMN joined_at INTEGER NOT NULL DEFAULT 0; UPDATE chat_members SET joined_at=rowid;");}
  db.exec("CREATE TRIGGER IF NOT EXISTS membership_join_time AFTER INSERT ON chat_members WHEN NEW.joined_at=0 BEGIN UPDATE chat_members SET joined_at=CAST(strftime('%s','now') AS INTEGER)*1000 WHERE rowid=NEW.rowid; END;");
  const chatColumns = (db.prepare("PRAGMA table_info(chats)").all() as Array<{ name: string }>).map((row) => row.name);
  if (!chatColumns.includes("channel_id")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_id TEXT;");
  }
  if (!chatColumns.includes("channel_id_lower")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_id_lower TEXT;");
  }
  if (!chatColumns.includes("channel_link_token")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_link_token TEXT;");
  }
  if (!chatColumns.includes("channel_private")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_private INTEGER NOT NULL DEFAULT 0;");
  }
  if (!chatColumns.includes("channel_show_admin_names")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_show_admin_names INTEGER NOT NULL DEFAULT 1;");
  }
  if (!chatColumns.includes("channel_allow_member_messages")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_allow_member_messages INTEGER NOT NULL DEFAULT 0;");
  }
  if (!chatColumns.includes("channel_allow_member_reactions")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_allow_member_reactions INTEGER NOT NULL DEFAULT 1;");
  }
  if (!chatColumns.includes("channel_allow_member_link_copy")) {
    db.exec("ALTER TABLE chats ADD COLUMN channel_allow_member_link_copy INTEGER NOT NULL DEFAULT 1;");
  }
  db.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_channel_id_lower ON chats(channel_id_lower) WHERE channel_id_lower IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_chats_channel_link_token ON chats(channel_link_token) WHERE channel_link_token IS NOT NULL;
  `);
  const channelRowsToBackfill = db.prepare(`
    SELECT id, title, channel_id, channel_link_token
    FROM chats
    WHERE kind = 'channel'
  `).all() as Array<{ id: string; title: string; channel_id: string | null; channel_link_token: string | null }>;
  for (const row of channelRowsToBackfill) {
    const updates: string[] = [];
    const values: unknown[] = [];
    const currentChannelId = (row.channel_id ?? "").trim();
    if (!currentChannelId) {
      const nextId = uniqueChannelIdForBackfill(db, row.title || "channel", row.id);
      updates.push("channel_id = ?", "channel_id_lower = ?");
      values.push(nextId, nextId.toLowerCase());
    } else {
      updates.push("channel_id_lower = ?");
      values.push(currentChannelId.toLowerCase());
    }
    if (!(row.channel_link_token ?? "").trim()) {
      updates.push("channel_link_token = ?");
      values.push(makeChannelLinkToken());
    }
    if (updates.length) {
      db.prepare(`UPDATE chats SET ${updates.join(", ")} WHERE id = ?`).run(...values, row.id);
    }
  }
  db.exec(`CREATE TABLE IF NOT EXISTS call_presence(call_id TEXT NOT NULL,user_id TEXT NOT NULL,last_seen_at TEXT NOT NULL,PRIMARY KEY(call_id,user_id))`);
  // Tombstones survive call-table rewrites and never affect a live session.
  db.exec(`CREATE TABLE IF NOT EXISTS call_history_hidden(user_id TEXT NOT NULL,call_id TEXT NOT NULL,created_at TEXT NOT NULL,PRIMARY KEY(user_id,call_id))`);
  const callColumns = (db.prepare("PRAGMA table_info(calls)").all() as Array<{ name: string }>).map((row) => row.name);
  for(const column of ['answered_at','connected_at']) if(!callColumns.includes(column)) db.exec(`ALTER TABLE calls ADD COLUMN ${column} TEXT`);
  if (!callColumns.includes("media_intent")) {
    db.exec("ALTER TABLE calls ADD COLUMN media_intent TEXT;");
  }
  // No foreign key: full-state transactions temporarily replace messages.
  db.exec(`CREATE TABLE IF NOT EXISTS message_delivery_state(message_id TEXT PRIMARY KEY,delivered_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS message_delivery_cursor(user_id TEXT PRIMARY KEY,last_at TEXT NOT NULL);`);
  const messageColumns = (db.prepare("PRAGMA table_info(messages)").all() as Array<{ name: string }>).map((row) => row.name);
  const userColumns = (db.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>).map((row) => row.name);
  if (!userColumns.includes("presence_mode")) {
    db.exec("ALTER TABLE users ADD COLUMN presence_mode TEXT NOT NULL DEFAULT 'online';");
  }
  if (!userColumns.includes("manual_offline_at")) {
    db.exec("ALTER TABLE users ADD COLUMN manual_offline_at TEXT;");
  }
  if (!userColumns.includes("last_seen_at")) {
    db.exec("ALTER TABLE users ADD COLUMN last_seen_at TEXT;");
    db.exec(`
      UPDATE users
      SET last_seen_at = (
        SELECT MAX(COALESCE(s.last_seen_at, s.created_at))
        FROM sessions s
        WHERE s.user_id = users.id
      )
      WHERE last_seen_at IS NULL;
    `);
  }
  if (!userColumns.includes("group_invites")) {
    db.exec("ALTER TABLE users ADD COLUMN group_invites TEXT NOT NULL DEFAULT 'friends';");
  }
  if (!userColumns.includes("message_forwarding")) {
    db.exec("ALTER TABLE users ADD COLUMN message_forwarding TEXT NOT NULL DEFAULT 'everyone';");
  }
  if (!userColumns.includes("online_status_visibility")) {
    db.exec("ALTER TABLE users ADD COLUMN online_status_visibility TEXT NOT NULL DEFAULT 'everyone';");
  }
  if (!userColumns.includes("profile_visibility")) {
    db.exec("ALTER TABLE users ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'everyone';");
  }
  if (!userColumns.includes("online_status_selected_user_ids")) {
    db.exec("ALTER TABLE users ADD COLUMN online_status_selected_user_ids TEXT;");
  }
  if (!userColumns.includes("profile_visibility_selected_user_ids")) {
    db.exec("ALTER TABLE users ADD COLUMN profile_visibility_selected_user_ids TEXT;");
  }
  if (!userColumns.includes("new_login_verification_mode")) {
    db.exec("ALTER TABLE users ADD COLUMN new_login_verification_mode TEXT NOT NULL DEFAULT 'allow_ask_trusted';");
  }
  if (!userColumns.includes("screen_protection_enabled")) {
    db.exec("ALTER TABLE users ADD COLUMN screen_protection_enabled INTEGER NOT NULL DEFAULT 0;");
  }
  if (!userColumns.includes("account_deletion_requested_at")) {
    db.exec("ALTER TABLE users ADD COLUMN account_deletion_requested_at TEXT;");
  }
  if (!userColumns.includes("account_deletion_deletes_at")) {
    db.exec("ALTER TABLE users ADD COLUMN account_deletion_deletes_at TEXT;");
  }
  const sessionColumns = (db.prepare("PRAGMA table_info(sessions)").all() as Array<{ name: string }>).map((row) => row.name);
  if (!sessionColumns.includes("device_name")) {
    db.exec("ALTER TABLE sessions ADD COLUMN device_name TEXT;");
  }
  if (!sessionColumns.includes("browser")) {
    db.exec("ALTER TABLE sessions ADD COLUMN browser TEXT;");
  }
  if (!sessionColumns.includes("ip_address")) {
    db.exec("ALTER TABLE sessions ADD COLUMN ip_address TEXT;");
  }
  if (!sessionColumns.includes("approx_location")) {
    db.exec("ALTER TABLE sessions ADD COLUMN approx_location TEXT;");
  }
  if (!sessionColumns.includes("trusted")) {
    db.exec("ALTER TABLE sessions ADD COLUMN trusted INTEGER NOT NULL DEFAULT 0;");
  }
  if (!sessionColumns.includes("verified_state")) {
    db.exec("ALTER TABLE sessions ADD COLUMN verified_state TEXT NOT NULL DEFAULT 'approved';");
  }
  if (!sessionColumns.includes("mobile_access_token_hash")) {
    db.exec("ALTER TABLE sessions ADD COLUMN mobile_access_token_hash TEXT;");
  }
  if (!sessionColumns.includes("mobile_access_expires_at")) {
    db.exec("ALTER TABLE sessions ADD COLUMN mobile_access_expires_at TEXT;");
  }
  if (!sessionColumns.includes("mobile_refresh_token_hash")) {
    db.exec("ALTER TABLE sessions ADD COLUMN mobile_refresh_token_hash TEXT;");
  }
  if (!sessionColumns.includes("mobile_refresh_expires_at")) {
    db.exec("ALTER TABLE sessions ADD COLUMN mobile_refresh_expires_at TEXT;");
  }
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_sessions_mobile_access_token_hash ON sessions(mobile_access_token_hash);
    CREATE INDEX IF NOT EXISTS idx_sessions_mobile_refresh_token_hash ON sessions(mobile_refresh_token_hash);
  `);
  if (!messageColumns.includes("preview_storage_file_name")) {
    db.exec("ALTER TABLE messages ADD COLUMN preview_storage_file_name TEXT;");
  }
  if (!messageColumns.includes("preview_mime_type")) {
    db.exec("ALTER TABLE messages ADD COLUMN preview_mime_type TEXT;");
  }
  if (!messageColumns.includes("preview_width")) {
    db.exec("ALTER TABLE messages ADD COLUMN preview_width INTEGER;");
  }
  if (!messageColumns.includes("preview_height")) {
    db.exec("ALTER TABLE messages ADD COLUMN preview_height INTEGER;");
  }
  if (!messageColumns.includes("voice_waveform")) {
    db.exec("ALTER TABLE messages ADD COLUMN voice_waveform TEXT;");
  }
  if (!messageColumns.includes("album_id")) db.exec("ALTER TABLE messages ADD COLUMN album_id TEXT;");
  if (!messageColumns.includes("album_index")) db.exec("ALTER TABLE messages ADD COLUMN album_index INTEGER;");
  db.exec("CREATE INDEX IF NOT EXISTS idx_messages_album ON messages(album_id, chat_id, sender_id); CREATE UNIQUE INDEX IF NOT EXISTS idx_messages_album_position ON messages(album_id, album_index) WHERE album_id IS NOT NULL;");
  const loginAlertColumns = (db.prepare("PRAGMA table_info(login_alerts)").all() as Array<{ name: string }>).map((row) => row.name);
  if (!loginAlertColumns.includes("code_hash")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN code_hash TEXT;");
  }
  if (!loginAlertColumns.includes("code_issued_at")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN code_issued_at TEXT;");
  }
  if (!loginAlertColumns.includes("code_expires_at")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN code_expires_at TEXT;");
  }
  if (!loginAlertColumns.includes("device_name")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN device_name TEXT;");
  }
  if (!loginAlertColumns.includes("browser")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN browser TEXT;");
  }
  if (!loginAlertColumns.includes("ip_address")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN ip_address TEXT;");
  }
  if (!loginAlertColumns.includes("approx_location")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN approx_location TEXT;");
  }
  if (!loginAlertColumns.includes("login_time")) {
    db.exec("ALTER TABLE login_alerts ADD COLUMN login_time TEXT;");
  }
  db.exec(`
    UPDATE login_alerts
    SET
      device_name = COALESCE(NULLIF(device_name, ''), (SELECT device_name FROM sessions WHERE sessions.id = login_alerts.new_session_id)),
      browser = COALESCE(NULLIF(browser, ''), (SELECT browser FROM sessions WHERE sessions.id = login_alerts.new_session_id)),
      ip_address = COALESCE(NULLIF(ip_address, ''), (SELECT ip_address FROM sessions WHERE sessions.id = login_alerts.new_session_id)),
      approx_location = COALESCE(NULLIF(approx_location, ''), (SELECT approx_location FROM sessions WHERE sessions.id = login_alerts.new_session_id)),
      login_time = COALESCE(NULLIF(login_time, ''), (SELECT created_at FROM sessions WHERE sessions.id = login_alerts.new_session_id), created_at)
    WHERE device_name IS NULL
       OR browser IS NULL
       OR ip_address IS NULL
       OR approx_location IS NULL
       OR login_time IS NULL;
  `);
  db.exec(`
    CREATE TABLE IF NOT EXISTS login_approval_code_events (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      alert_id TEXT NOT NULL,
      issued_at TEXT NOT NULL,
      FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY(alert_id) REFERENCES login_alerts(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_login_approval_code_events_user_issued ON login_approval_code_events(user_id, issued_at);
  `);
  db.prepare("DELETE FROM login_alert_code_cache WHERE expires_at <= ?").run(new Date().toISOString());
  db.exec(`
    UPDATE sessions
    SET trusted = 1
    WHERE id IN (
      SELECT s.id
      FROM sessions s
      JOIN (
        SELECT user_id, MIN(created_at) AS first_created
        FROM sessions
        WHERE verified_state = 'approved'
        GROUP BY user_id
      ) f
        ON f.user_id = s.user_id
       AND f.first_created = s.created_at
      WHERE NOT EXISTS (
        SELECT 1
        FROM sessions t
        WHERE t.user_id = s.user_id
          AND t.trusted = 1
          AND t.verified_state = 'approved'
      )
    );
  `);
  // These additive reference tables deliberately survive snapshot rewrites of the
  // legacy tables. Reads always join the live owners/entities before exposing data.
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_events (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL,
      entity_id TEXT NOT NULL, actor_id TEXT, chat_id TEXT, message_id TEXT,
      target_session_id TEXT, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notification_events_owner ON notification_events(user_id, created_at DESC);
    CREATE TABLE IF NOT EXISTS personal_contacts (
      user_id TEXT NOT NULL, contact_user_id TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, contact_user_id)
    );
    CREATE TABLE IF NOT EXISTS message_references (
      message_id TEXT NOT NULL, start_offset INTEGER NOT NULL, token_length INTEGER NOT NULL,
      target_user_id TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('mention','contact')),
      PRIMARY KEY(message_id, start_offset)
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL, type TEXT NOT NULL,
      title TEXT NOT NULL, message TEXT NOT NULL, related_report_id INTEGER,
      is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS notification_dismissals (
      user_id TEXT NOT NULL, notification_id TEXT NOT NULL, created_at TEXT NOT NULL,
      PRIMARY KEY(user_id, notification_id)
    );
    CREATE TABLE IF NOT EXISTS notification_inbox_windows (
      user_id TEXT NOT NULL, slot_limit INTEGER NOT NULL, cutoff_time INTEGER NOT NULL, cutoff_id TEXT NOT NULL,
      PRIMARY KEY(user_id, slot_limit)
    );
  `);
  if(!(db.prepare('PRAGMA table_info(messages)').all() as {name:string}[]).some(c=>c.name==='edited_at')) db.exec('ALTER TABLE messages ADD COLUMN edited_at TEXT;');
  db.exec('CREATE TABLE IF NOT EXISTS chat_notification_preferences (user_id TEXT NOT NULL,chat_id TEXT NOT NULL,muted_until TEXT,PRIMARY KEY(user_id,chat_id));');
  setMeta(db, "schema_version", SCHEMA_VERSION);
  setMeta(db, "encryption_key_version", ensureEncryptionConfig().keyVersion);
}

function rowToStoredUser(row: Record<string, unknown>): StoredUser {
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
      onlineStatusSelectedUserIds: parseMaybeJson<string[]>(row.online_status_selected_user_ids ? String(row.online_status_selected_user_ids) : "", []),
      profileVisibilitySelectedUserIds: parseMaybeJson<string[]>(row.profile_visibility_selected_user_ids ? String(row.profile_visibility_selected_user_ids) : "", []),
      newLoginVerificationMode: (row.new_login_verification_mode ? String(row.new_login_verification_mode) : "allow_ask_trusted") as PrivacySettings["newLoginVerificationMode"],
      screenProtectionEnabled: Number(row.screen_protection_enabled ?? 0) === 1
    },
    accountDeletionRequestedAt: row.account_deletion_requested_at ? String(row.account_deletion_requested_at) : undefined,
    accountDeletionDeletesAt: row.account_deletion_deletes_at ? String(row.account_deletion_deletes_at) : undefined,
    passwordHash: String(row.password_hash),
    createdAt: String(row.created_at)
  };
}

function messageFromRow(row: MessageRow, seenByUserIds: string[], reactions: StoredMessageReaction[], deletedForUserIds: string[]): StoredMessage {
  return {
    id: row.id,
    chatId: row.chat_id,
    senderId: row.sender_id,
    kind: row.kind,
    text: decryptField(row.text_ciphertext, row.text_iv, row.text_tag),
    editedAt: row.edited_at ?? undefined,
    fileUrl: row.file_url ?? undefined,
    fileName: decryptField(row.file_name_ciphertext, row.file_name_iv, row.file_name_tag),
    storageFileName: row.storage_file_name ?? undefined,
    mimeType: row.mime_type ?? undefined,
    previewStorageFileName: row.preview_storage_file_name ?? undefined,
    previewMimeType: row.preview_mime_type ?? undefined,
    previewWidth: row.preview_width ?? undefined,
    previewHeight: row.preview_height ?? undefined,
    durationSec: row.duration_sec ?? undefined,
    waveform: normalizeWaveform(parseMaybeJson(row.voice_waveform, [])),
    albumId: row.album_id ?? undefined,
    albumIndex: row.album_index ?? undefined,
    seenByUserIds,
    reactions,
    deletedForUserIds,
    forwardedFromUserId: row.forwarded_from_user_id ?? undefined,
    forwardedFromMessageId: row.forwarded_from_message_id ?? undefined,
    createdAt: row.created_at
  };
}

function readRelationalDb(db: SqliteDb, metadataOnly=false): DatabaseShape {
  const users = (db.prepare("SELECT * FROM users ORDER BY created_at ASC").all() as Record<string, unknown>[]).map(rowToStoredUser);
  const sessions = (db.prepare("SELECT * FROM sessions ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    tokenHash: String(row.token_hash),
    mobileAccessTokenHash: row.mobile_access_token_hash ? String(row.mobile_access_token_hash) : undefined,
    mobileAccessExpiresAt: row.mobile_access_expires_at ? String(row.mobile_access_expires_at) : undefined,
    mobileRefreshTokenHash: row.mobile_refresh_token_hash ? String(row.mobile_refresh_token_hash) : undefined,
    mobileRefreshExpiresAt: row.mobile_refresh_expires_at ? String(row.mobile_refresh_expires_at) : undefined,
    createdAt: String(row.created_at),
    lastSeenAt: row.last_seen_at ? String(row.last_seen_at) : undefined,
    expiresAt: String(row.expires_at),
    deviceName: row.device_name ? String(row.device_name) : undefined,
    browser: row.browser ? String(row.browser) : undefined,
    ipAddress: row.ip_address ? String(row.ip_address) : undefined,
    approxLocation: row.approx_location ? String(row.approx_location) : undefined,
    trusted: Number(row.trusted ?? 0) === 1,
    verifiedState: row.verified_state ? String(row.verified_state) as StoredSession["verifiedState"] : "approved"
  })) satisfies StoredSession[];
  const loginAlerts = (db.prepare("SELECT * FROM login_alerts ORDER BY created_at DESC").all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    trustedSessionId: String(row.trusted_session_id),
    newSessionId: String(row.new_session_id),
    status: String(row.status) as StoredLoginAlert["status"],
    createdAt: String(row.created_at),
    resolvedAt: row.resolved_at ? String(row.resolved_at) : undefined,
    codeHash: row.code_hash ? String(row.code_hash) : undefined,
    codeIssuedAt: row.code_issued_at ? String(row.code_issued_at) : undefined,
    codeExpiresAt: row.code_expires_at ? String(row.code_expires_at) : undefined,
    deviceName: row.device_name ? String(row.device_name) : undefined,
    browser: row.browser ? String(row.browser) : undefined,
    ipAddress: row.ip_address ? String(row.ip_address) : undefined,
    approxLocation: row.approx_location ? String(row.approx_location) : undefined,
    loginTime: row.login_time ? String(row.login_time) : undefined
  })) satisfies StoredLoginAlert[];
  const blockedUsers = (db.prepare("SELECT * FROM block_relations ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    userId: String(row.user_id),
    blockedUserId: String(row.blocked_user_id),
    createdAt: String(row.created_at)
  })) satisfies StoredBlockRelation[];
  const friendRequests = (db.prepare("SELECT * FROM friend_requests ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    fromUserId: String(row.from_user_id),
    toUserId: String(row.to_user_id),
    status: row.status as StoredFriendRequest["status"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at)
  })) satisfies StoredFriendRequest[];

  const memberRows = db.prepare("SELECT chat_id, user_id FROM chat_members ORDER BY chat_id ASC, joined_at ASC, rowid ASC").all() as Array<{ chat_id: string; user_id: string }>;
  const membersByChatId = new Map<string, string[]>();
  for (const row of memberRows) {
    const list = membersByChatId.get(row.chat_id) ?? [];
    list.push(row.user_id);
    membersByChatId.set(row.chat_id, list);
  }

  const chats = (db.prepare("SELECT * FROM chats ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    kind: row.kind as StoredChat["kind"],
    title: String(row.title),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    ownerId: String(row.owner_id),
    memberIds: membersByChatId.get(String(row.id)) ?? [],
    createdAt: String(row.created_at),
    directPairKey: row.direct_pair_key ? String(row.direct_pair_key) : undefined,
    channelId: row.channel_id ? String(row.channel_id) : undefined,
    channelIdLower: row.channel_id_lower ? String(row.channel_id_lower) : undefined,
    channelLinkToken: row.channel_link_token ? String(row.channel_link_token) : undefined,
    isPrivate: Number(row.channel_private ?? 0) === 1,
    showAdminNames: Number(row.channel_show_admin_names ?? 1) === 1,
    allowMemberMessages: Number(row.channel_allow_member_messages ?? 0) === 1,
    allowMemberReactions: Number(row.channel_allow_member_reactions ?? 1) === 1,
    allowMemberLinkCopy: Number(row.channel_allow_member_link_copy ?? 1) === 1
  })) satisfies StoredChat[];

  const channelAdmins = (db.prepare("SELECT * FROM channel_admins ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    chatId: String(row.chat_id),
    userId: String(row.user_id),
    canPost: Number(row.can_post ?? 0) === 1,
    canInvite: Number(row.can_invite ?? 0) === 1,
    canKick: Number(row.can_kick ?? 0) === 1,
    canBan: Number(row.can_ban ?? 0) === 1,
    canDeleteMessages: Number(row.can_delete_messages ?? 0) === 1,
    createdAt: String(row.created_at)
  })) satisfies StoredChannelAdmin[];

  const channelBans = (db.prepare("SELECT * FROM channel_bans ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    chatId: String(row.chat_id),
    userId: String(row.user_id),
    bannedByUserId: String(row.banned_by_user_id),
    createdAt: String(row.created_at)
  })) satisfies StoredChannelBan[];

  const reactionRows = db.prepare("SELECT * FROM message_reactions").all() as Array<{ message_id: string; user_id: string; emoji: string }>;
  const reactionsByMessageId = new Map<string, StoredMessageReaction[]>();
  for (const row of reactionRows) {
    const list = reactionsByMessageId.get(row.message_id) ?? [];
    list.push({ emoji: row.emoji, userId: row.user_id });
    reactionsByMessageId.set(row.message_id, list);
  }

  const seenRows = db.prepare("SELECT * FROM message_seen").all() as Array<{ message_id: string; user_id: string }>;
  const seenByMessageId = new Map<string, string[]>();
  for (const row of seenRows) {
    const list = seenByMessageId.get(row.message_id) ?? [];
    list.push(row.user_id);
    seenByMessageId.set(row.message_id, list);
  }

  const deletionRows = db.prepare("SELECT * FROM message_deletions").all() as Array<{ message_id: string; user_id: string }>;
  const deletionsByMessageId = new Map<string, string[]>();
  for (const row of deletionRows) {
    const list = deletionsByMessageId.get(row.message_id) ?? [];
    list.push(row.user_id);
    deletionsByMessageId.set(row.message_id, list);
  }

  const messages = (metadataOnly?[]:db.prepare("SELECT * FROM messages ORDER BY created_at ASC").all() as MessageRow[]).map((row) =>
    messageFromRow(
      row,
      seenByMessageId.get(row.id) ?? [],
      reactionsByMessageId.get(row.id) ?? [],
      deletionsByMessageId.get(row.id) ?? []
    )
  );

  const participantRows = db.prepare("SELECT * FROM call_participants").all() as Array<{ call_id: string; user_id: string }>;
  const participantsByCallId = new Map<string, string[]>();
  for (const row of participantRows) {
    const list = participantsByCallId.get(row.call_id) ?? [];
    list.push(row.user_id);
    participantsByCallId.set(row.call_id, list);
  }
  const signalRows = db.prepare("SELECT * FROM call_signals ORDER BY created_at ASC").all() as Array<{ id: string; call_id: string; from_user_id: string; to_user_id: string; type: StoredCallSignal["type"]; payload: string; created_at: string }>;
  const signalsByCallId = new Map<string, StoredCallSignal[]>();
  for (const row of signalRows) {
    const list = signalsByCallId.get(row.call_id) ?? [];
    list.push({ id: row.id, fromUserId: row.from_user_id, toUserId: row.to_user_id, type: row.type, payload: row.payload, createdAt: row.created_at });
    signalsByCallId.set(row.call_id, list);
  }
  const iceRows = db.prepare("SELECT * FROM call_ice_candidates ORDER BY created_at ASC").all() as Array<{ id: string; call_id: string; user_id: string; candidate: string; created_at: string }>;
  const iceByCallId = new Map<string, StoredCallIceCandidate[]>();
  for (const row of iceRows) {
    const list = iceByCallId.get(row.call_id) ?? [];
    list.push({ id: row.id, userId: row.user_id, candidate: row.candidate, createdAt: row.created_at });
    iceByCallId.set(row.call_id, list);
  }

  const calls = (db.prepare("SELECT * FROM calls ORDER BY created_at ASC").all() as Record<string, unknown>[]).map((row) => ({
    id: String(row.id),
    chatId: String(row.chat_id),
    initiatorId: String(row.initiator_id),
    answeredAt: row.answered_at ? String(row.answered_at) : undefined,
    connectedAt: row.connected_at ? String(row.connected_at) : undefined,
    mediaIntent: row.media_intent ? String(row.media_intent) as StoredCallSession["mediaIntent"] : undefined,
    participants: participantsByCallId.get(String(row.id)) ?? [],
    signals: signalsByCallId.get(String(row.id)) ?? [],
    offerSdp: row.offer_sdp ? String(row.offer_sdp) : undefined,
    answerSdp: row.answer_sdp ? String(row.answer_sdp) : undefined,
    iceCandidates: iceByCallId.get(String(row.id)) ?? [],
    status: row.status as StoredCallSession["status"],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    endedByUserId: row.ended_by_user_id ? String(row.ended_by_user_id) : undefined
  })) satisfies StoredCallSession[];

  return { users, sessions, loginAlerts, blockedUsers, friendRequests, chats, channelAdmins, channelBans, messages, calls };
}

function clearRelationalData(db: SqliteDb) {
  db.exec(`
    DELETE FROM login_alert_code_cache;
    DELETE FROM call_ice_candidates;
    DELETE FROM call_signals;
    DELETE FROM call_participants;
    DELETE FROM calls;
    DELETE FROM message_deletions;
    DELETE FROM message_seen;
    DELETE FROM message_reactions;
    DELETE FROM messages;
    DELETE FROM channel_bans;
    DELETE FROM channel_admins;
    DELETE FROM chat_members;
    DELETE FROM chats;
    DELETE FROM friend_requests;
    DELETE FROM block_relations;
    DELETE FROM sessions;
    DELETE FROM login_alerts;
    DELETE FROM users;
  `);
}

function insertState(db: SqliteDb, state: DatabaseShape) {
  const insertUser = db.prepare(`
    INSERT INTO users (id, username, username_lower, display_name, avatar_url, phone, bio, discoverable_by_link_only, presence_mode, manual_offline_at, last_seen_at, profile_link_token, group_invites, message_forwarding, online_status_visibility, profile_visibility, online_status_selected_user_ids, profile_visibility_selected_user_ids, new_login_verification_mode, screen_protection_enabled, account_deletion_requested_at, account_deletion_deletes_at, password_hash, created_at)
    VALUES (@id, @username, @usernameLower, @displayName, @avatarUrl, @phone, @bio, @discoverableByLinkOnly, @presenceMode, @manualOfflineAt, @lastSeenAt, @profileLinkToken, @groupInvites, @messageForwarding, @onlineStatusVisibility, @profileVisibility, @onlineStatusSelectedUserIds, @profileVisibilitySelectedUserIds, @newLoginVerificationMode, @screenProtectionEnabled, @accountDeletionRequestedAt, @accountDeletionDeletesAt, @passwordHash, @createdAt)
  `);
  const insertSession = db.prepare(`
    INSERT INTO sessions (
      id, user_id, token_hash,
      mobile_access_token_hash, mobile_access_expires_at,
      mobile_refresh_token_hash, mobile_refresh_expires_at,
      created_at, last_seen_at, expires_at,
      device_name, browser, ip_address, approx_location, trusted, verified_state
    )
    VALUES (
      @id, @userId, @tokenHash,
      @mobileAccessTokenHash, @mobileAccessExpiresAt,
      @mobileRefreshTokenHash, @mobileRefreshExpiresAt,
      @createdAt, @lastSeenAt, @expiresAt,
      @deviceName, @browser, @ipAddress, @approxLocation, @trusted, @verifiedState
    )
  `);
  const insertLoginAlert = db.prepare(`
    INSERT INTO login_alerts (
      id, user_id, trusted_session_id, new_session_id, status, created_at, resolved_at,
      code_hash, code_issued_at, code_expires_at,
      device_name, browser, ip_address, approx_location, login_time
    )
    VALUES (
      @id, @userId, @trustedSessionId, @newSessionId, @status, @createdAt, @resolvedAt,
      @codeHash, @codeIssuedAt, @codeExpiresAt,
      @deviceName, @browser, @ipAddress, @approxLocation, @loginTime
    )
  `);
  const insertBlock = db.prepare(`
    INSERT INTO block_relations (id, user_id, blocked_user_id, created_at)
    VALUES (@id, @userId, @blockedUserId, @createdAt)
  `);
  const insertFriendRequest = db.prepare(`
    INSERT INTO friend_requests (id, from_user_id, to_user_id, status, created_at, updated_at)
    VALUES (@id, @fromUserId, @toUserId, @status, @createdAt, @updatedAt)
  `);
  const insertChat = db.prepare(`
    INSERT INTO chats (
      id, kind, title, avatar_url, owner_id, created_at, direct_pair_key,
      channel_id, channel_id_lower, channel_link_token, channel_private,
      channel_show_admin_names, channel_allow_member_messages,
      channel_allow_member_reactions, channel_allow_member_link_copy
    )
    VALUES (
      @id, @kind, @title, @avatarUrl, @ownerId, @createdAt, @directPairKey,
      @channelId, @channelIdLower, @channelLinkToken, @channelPrivate,
      @channelShowAdminNames, @channelAllowMemberMessages,
      @channelAllowMemberReactions, @channelAllowMemberLinkCopy
    )
  `);
  const insertChatMember = db.prepare(`
    INSERT INTO chat_members (chat_id, user_id) VALUES (?, ?)
  `);
  const insertChannelAdmin = db.prepare(`
    INSERT INTO channel_admins (chat_id, user_id, can_post, can_invite, can_kick, can_ban, can_delete_messages, created_at)
    VALUES (@chatId, @userId, @canPost, @canInvite, @canKick, @canBan, @canDeleteMessages, @createdAt)
  `);
  const insertChannelBan = db.prepare(`
    INSERT INTO channel_bans (chat_id, user_id, banned_by_user_id, created_at)
    VALUES (@chatId, @userId, @bannedByUserId, @createdAt)
  `);
  const insertMessage = db.prepare(`
    INSERT INTO messages (
      id, chat_id, sender_id, kind,
      text_ciphertext, text_iv, text_tag, text_key_version,
      file_url,
      file_name_ciphertext, file_name_iv, file_name_tag, file_name_key_version,
      storage_file_name, mime_type, preview_storage_file_name, preview_mime_type, preview_width, preview_height, duration_sec,
      voice_waveform, album_id, album_index, forwarded_from_user_id, forwarded_from_message_id, created_at, edited_at
    ) VALUES (
      @id, @chatId, @senderId, @kind,
      @textCiphertext, @textIv, @textTag, @textKeyVersion,
      @fileUrl,
      @fileNameCiphertext, @fileNameIv, @fileNameTag, @fileNameKeyVersion,
      @storageFileName, @mimeType, @previewStorageFileName, @previewMimeType, @previewWidth, @previewHeight, @durationSec,
      @voiceWaveform, @albumId, @albumIndex, @forwardedFromUserId, @forwardedFromMessageId, @createdAt, @editedAt
    )
  `);
  const insertReaction = db.prepare(`INSERT INTO message_reactions (message_id, user_id, emoji) VALUES (?, ?, ?)`);
  const insertSeen = db.prepare(`INSERT INTO message_seen (message_id, user_id) VALUES (?, ?)`);
  const insertDeletion = db.prepare(`INSERT INTO message_deletions (message_id, user_id) VALUES (?, ?)`);
  const insertCall = db.prepare(`
    INSERT INTO calls (id, chat_id, initiator_id, media_intent, offer_sdp, answer_sdp, status, created_at, updated_at, ended_by_user_id, answered_at, connected_at)
    VALUES (@id, @chatId, @initiatorId, @mediaIntent, @offerSdp, @answerSdp, @status, @createdAt, @updatedAt, @endedByUserId, @answeredAt, @connectedAt)
  `);
  const insertParticipant = db.prepare(`INSERT INTO call_participants (call_id, user_id) VALUES (?, ?)`);
  const insertSignal = db.prepare(`
    INSERT INTO call_signals (id, call_id, from_user_id, to_user_id, type, payload, created_at)
    VALUES (@id, @callId, @fromUserId, @toUserId, @type, @payload, @createdAt)
  `);
  const insertIce = db.prepare(`
    INSERT INTO call_ice_candidates (id, call_id, user_id, candidate, created_at)
    VALUES (@id, @callId, @userId, @candidate, @createdAt)
  `);

  for (const user of state.users) {
    insertUser.run({
      ...user,
      avatarUrl: user.avatarUrl || null,
      phone: user.phone || null,
      bio: user.bio || null,
      discoverableByLinkOnly: user.discoverableByLinkOnly ? 1 : 0,
      presenceMode: user.presenceMode || "online",
      manualOfflineAt: user.manualOfflineAt || null,
      lastSeenAt: user.lastSeenAt || null,
      profileLinkToken: user.profileLinkToken || null,
      groupInvites: user.privacySettings?.groupInvites || "friends",
      messageForwarding: user.privacySettings?.messageForwarding || "everyone",
      onlineStatusVisibility: user.privacySettings?.onlineStatusVisibility || "everyone",
      profileVisibility: user.privacySettings?.profileVisibility || "everyone",
      onlineStatusSelectedUserIds: JSON.stringify(user.privacySettings?.onlineStatusSelectedUserIds || []),
      profileVisibilitySelectedUserIds: JSON.stringify(user.privacySettings?.profileVisibilitySelectedUserIds || []),
      newLoginVerificationMode: user.privacySettings?.newLoginVerificationMode || "allow_ask_trusted",
      screenProtectionEnabled: user.privacySettings?.screenProtectionEnabled ? 1 : 0,
      accountDeletionRequestedAt: user.accountDeletionRequestedAt || null,
      accountDeletionDeletesAt: user.accountDeletionDeletesAt || null
    });
  }
  for (const session of state.sessions) {
    insertSession.run({
      ...session,
      mobileAccessTokenHash: session.mobileAccessTokenHash || null,
      mobileAccessExpiresAt: session.mobileAccessExpiresAt || null,
      mobileRefreshTokenHash: session.mobileRefreshTokenHash || null,
      mobileRefreshExpiresAt: session.mobileRefreshExpiresAt || null,
      lastSeenAt: session.lastSeenAt || null,
      deviceName: session.deviceName || null,
      browser: session.browser || null,
      ipAddress: session.ipAddress || null,
      approxLocation: session.approxLocation || null,
      trusted: session.trusted ? 1 : 0,
      verifiedState: session.verifiedState || "approved"
    });
  }
  for (const alert of state.loginAlerts ?? []) {
    insertLoginAlert.run({
      ...alert,
      resolvedAt: alert.resolvedAt || null,
      codeHash: alert.codeHash || null,
      codeIssuedAt: alert.codeIssuedAt || null,
      codeExpiresAt: alert.codeExpiresAt || null,
      deviceName: alert.deviceName || null,
      browser: alert.browser || null,
      ipAddress: alert.ipAddress || null,
      approxLocation: alert.approxLocation || null,
      loginTime: alert.loginTime || alert.createdAt || null
    });
  }
  for (const row of state.blockedUsers) insertBlock.run(row);
  for (const row of state.friendRequests) insertFriendRequest.run(row);
  for (const chat of state.chats) {
    insertChat.run({
      ...chat,
      avatarUrl: chat.avatarUrl || null,
      directPairKey: chat.directPairKey || null,
      channelId: chat.kind === "channel" ? chat.channelId || null : null,
      channelIdLower: chat.kind === "channel" ? chat.channelIdLower || (chat.channelId ? chat.channelId.toLowerCase() : null) : null,
      channelLinkToken: chat.kind === "channel" ? chat.channelLinkToken || makeChannelLinkToken() : null,
      channelPrivate: chat.kind === "channel" && chat.isPrivate ? 1 : 0,
      channelShowAdminNames: chat.kind !== "channel" || chat.showAdminNames !== false ? 1 : 0,
      channelAllowMemberMessages: chat.kind === "channel" && chat.allowMemberMessages ? 1 : 0,
      channelAllowMemberReactions: chat.kind !== "channel" || chat.allowMemberReactions !== false ? 1 : 0,
      channelAllowMemberLinkCopy: chat.kind !== "channel" || chat.allowMemberLinkCopy !== false ? 1 : 0
    });
    for (const memberId of chat.memberIds) insertChatMember.run(chat.id, memberId);
  }
  for (const admin of state.channelAdmins ?? []) {
    insertChannelAdmin.run({
      ...admin,
      canPost: admin.canPost ? 1 : 0,
      canInvite: admin.canInvite ? 1 : 0,
      canKick: admin.canKick ? 1 : 0,
      canBan: admin.canBan ? 1 : 0,
      canDeleteMessages: admin.canDeleteMessages ? 1 : 0
    });
  }
  for (const ban of state.channelBans ?? []) insertChannelBan.run(ban);
  for (const message of state.messages) {
    const text = encryptField(message.text);
    const fileName = encryptField(message.fileName);
    insertMessage.run({
      id: message.id,
      chatId: message.chatId,
      senderId: message.senderId,
      kind: message.kind,
      textCiphertext: text?.ciphertext ?? null,
      textIv: text?.iv ?? null,
      textTag: text?.tag ?? null,
      textKeyVersion: text?.keyVersion ?? null,
      fileUrl: message.fileUrl || null,
      albumId: message.albumId || null,
      albumIndex: message.albumIndex ?? null,
      fileNameCiphertext: fileName?.ciphertext ?? null,
      fileNameIv: fileName?.iv ?? null,
      fileNameTag: fileName?.tag ?? null,
      fileNameKeyVersion: fileName?.keyVersion ?? null,
      storageFileName: message.storageFileName || null,
      mimeType: message.mimeType || null,
      previewStorageFileName: message.previewStorageFileName || null,
      previewMimeType: message.previewMimeType || null,
      previewWidth: message.previewWidth ?? null,
      previewHeight: message.previewHeight ?? null,
      durationSec: message.durationSec ?? null,
      voiceWaveform: message.waveform?.length ? JSON.stringify(normalizeWaveform(message.waveform)) : null,
      forwardedFromUserId: message.forwardedFromUserId || null,
      forwardedFromMessageId: message.forwardedFromMessageId || null,
      createdAt: message.createdAt,
      editedAt: message.editedAt ?? null
    });
    for (const reaction of message.reactions ?? []) insertReaction.run(message.id, reaction.userId, reaction.emoji);
    for (const seenUserId of message.seenByUserIds ?? []) insertSeen.run(message.id, seenUserId);
    for (const deletedUserId of message.deletedForUserIds ?? []) insertDeletion.run(message.id, deletedUserId);
  }
  for (const call of state.calls) {
    insertCall.run({
      id: call.id,
      chatId: call.chatId,
      initiatorId: call.initiatorId,
      mediaIntent: call.mediaIntent || null,
      offerSdp: call.offerSdp || null,
      answerSdp: call.answerSdp || null,
      status: call.status,
      createdAt: call.createdAt,
      updatedAt: call.updatedAt,
      answeredAt: call.answeredAt || null,
      connectedAt: call.connectedAt || null,
      endedByUserId: call.endedByUserId || null
    });
    for (const participant of call.participants ?? []) insertParticipant.run(call.id, participant);
    for (const signal of call.signals ?? []) insertSignal.run({ ...signal, callId: call.id });
    for (const ice of call.iceCandidates ?? []) insertIce.run({ ...ice, callId: call.id });
  }
}

function verifyStateCounts(db: SqliteDb, state: DatabaseShape) {
  const checks: Array<[string, number]> = [
    ["users", state.users.length],
    ["sessions", state.sessions.length],
    ["login_alerts", state.loginAlerts.length],
    ["block_relations", state.blockedUsers.length],
    ["friend_requests", state.friendRequests.length],
    ["chats", state.chats.length],
    ["channel_admins", state.channelAdmins.length],
    ["channel_bans", state.channelBans.length],
    ["messages", state.messages.length],
    ["calls", state.calls.length]
  ];
  for (const [table, expected] of checks) {
    const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get() as { count: number };
    if ((row?.count ?? 0) !== expected) {
      throw new Error(`Migration verification failed for ${table}. Expected ${expected}, got ${row?.count ?? 0}.`);
    }
  }
}

function readLegacyStateFromAppState(db: SqliteDb): DatabaseShape {
  const row = db.prepare("SELECT data FROM app_state WHERE id = 1").get() as { data: string } | undefined;
  if (!row?.data) return loadLegacyJsonIfExists();
  return normalizeDb(parseMaybeJson<Partial<DatabaseShape>>(row.data, initialDb));
}

function hasRelationalData(db: SqliteDb): boolean {
  const row = db.prepare("SELECT COUNT(*) AS count FROM users").get() as { count: number };
  return (row?.count ?? 0) > 0;
}

function migrateLegacyStateIfNeeded(db: SqliteDb) {
  const already = getMeta(db, "migration_completed_at");
  if (already) return;
  if (hasRelationalData(db)) {
    setMeta(db, "migration_completed_at", new Date().toISOString());
    return;
  }
  const seed = readLegacyStateFromAppState(db);
  db.transaction(() => {
    clearRelationalData(db);
    insertState(db, seed);
    verifyStateCounts(db, seed);
    setMeta(db, "migration_completed_at", new Date().toISOString());
    setMeta(db, "migration_source", fs.existsSync(LEGACY_JSON_FILE) ? "legacy-json-or-app-state" : "app-state");
  })();
}

function ensureConnection(): SqliteDb {
  if (conn) return conn;
  fs.mkdirSync(DB_DIR, { recursive: true });
  migrateLegacySqliteIfNeeded();
  ensureEncryptionConfig();
  conn = new Database(SQLITE_FILE);
  conn.pragma("journal_mode = WAL");
  conn.pragma("synchronous = NORMAL");
  conn.pragma("foreign_keys = ON");
  ensureSchema(conn);
  const exists = conn.prepare("SELECT id FROM app_state WHERE id = 1").get() as { id: number } | undefined;
  if (!exists) {
    const seed = loadLegacyJsonIfExists();
    conn.prepare("INSERT INTO app_state (id, data) VALUES (1, ?)").run(JSON.stringify(seed));
  }
  migrateLegacyStateIfNeeded(conn);
  // Older imports can omit the pair key. Promote at most one genuine personal
  // chat per owner; the existing UNIQUE pair-key index prevents a second one.
  conn.exec(`
    UPDATE chats SET direct_pair_key = owner_id || ':' || owner_id
    WHERE id IN (
      SELECT c.id FROM chats c
      WHERE c.kind='direct' AND c.direct_pair_key IS NULL AND c.title='Saved Messages'
        AND EXISTS (SELECT 1 FROM chat_members cm WHERE cm.chat_id=c.id AND cm.user_id=c.owner_id)
        AND NOT EXISTS (SELECT 1 FROM chat_members cm WHERE cm.chat_id=c.id AND cm.user_id<>c.owner_id)
        AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.chat_id=c.id AND m.sender_id<>c.owner_id)
        AND NOT EXISTS (SELECT 1 FROM chats s WHERE s.direct_pair_key=c.owner_id || ':' || c.owner_id)
        AND c.id=(SELECT MIN(s.id) FROM chats s WHERE s.kind='direct' AND s.owner_id=c.owner_id AND s.direct_pair_key IS NULL AND s.title='Saved Messages')
    );
  `);
  return conn;
}

export function getDbConnection(): SqliteDb {
  return ensureConnection();
}

export async function readDb(options?:{metadataOnly?:boolean}): Promise<DatabaseShape> {
  await writeLock;
  return readRelationalDb(ensureConnection(),options?.metadataOnly===true);
}

/** Serialize relational transactions with legacy snapshot writers. */
export async function withDbTransaction<T>(mutator: (db: SqliteDb) => T): Promise<T> {
  const run = writeLock.then(() => {
    const sqlite = ensureConnection();
    return sqlite.transaction(() => mutator(sqlite))();
  });
  writeLock = run.then(() => undefined, () => undefined);
  return run;
}

export async function withDbWrite<T>(mutator: (db: DatabaseShape) => Promise<T> | T): Promise<T> {
  const run = writeLock.then(async () => {
    const sqlite = ensureConnection();
    const dbState = readRelationalDb(sqlite);
    const out = await mutator(dbState);
    sqlite.transaction(() => {
      // Compatibility snapshot writes must preserve independently stored alerts
      // and live approval codes, including databases with legacy cascade FKs.
      const notices=sqlite.prepare("SELECT * FROM notifications").all() as Array<{id:string;user_id:string;type:string;title:string;message:string;related_report_id:number|null;is_read:number;created_at:string}>;
      const codes=sqlite.prepare("SELECT alert_id,code_plain,expires_at FROM login_alert_code_cache WHERE expires_at>?").all(new Date().toISOString()) as Array<{alert_id:string;code_plain:string;expires_at:string}>;
      // Admin columns are outside the legacy StoredUser snapshot. Preserve
      // bans across compatibility writes instead of silently clearing them.
      const hasBans=(sqlite.prepare('PRAGMA table_info(users)').all() as {name:string}[]).some(c=>c.name==='banned_at');
      const bans=hasBans?sqlite.prepare('SELECT id,banned_at,ban_reason,banned_by_admin_id FROM users WHERE banned_at IS NOT NULL').all() as Array<{id:string;banned_at:string;ban_reason:string|null;banned_by_admin_id:string|null}>:[];
      const membershipTimes=sqlite.prepare('SELECT chat_id,user_id,joined_at FROM chat_members').all() as {chat_id:string;user_id:string;joined_at:number}[];
      clearRelationalData(sqlite);
      insertState(sqlite, dbState);
      const restoreMembership=sqlite.prepare('UPDATE chat_members SET joined_at=? WHERE chat_id=? AND user_id=?');
      for(const m of membershipTimes)restoreMembership.run(m.joined_at,m.chat_id,m.user_id);
      if(hasBans){const restoreBan=sqlite.prepare('UPDATE users SET banned_at=?,ban_reason=?,banned_by_admin_id=? WHERE id=?');for(const ban of bans)restoreBan.run(ban.banned_at,ban.ban_reason,ban.banned_by_admin_id,ban.id);}
      const restoreNotice=sqlite.prepare("INSERT OR IGNORE INTO notifications (id,user_id,type,title,message,related_report_id,is_read,created_at) VALUES (?,?,?,?,?,?,?,?)");
      const hasReports=Boolean(sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='reports'").get());
      for(const n of notices)if(sqlite.prepare('SELECT 1 FROM users WHERE id=?').get(n.user_id)) {
        const report=n.related_report_id && hasReports && sqlite.prepare('SELECT 1 FROM reports WHERE id=?').get(n.related_report_id)?n.related_report_id:null;
        restoreNotice.run(n.id,n.user_id,n.type,n.title,n.message,report,n.is_read,n.created_at);
      }
      for(const c of codes)if(sqlite.prepare("SELECT 1 FROM login_alerts WHERE id=? AND status='pending' AND code_hash IS NOT NULL").get(c.alert_id))sqlite.prepare('INSERT OR REPLACE INTO login_alert_code_cache VALUES (?,?,?)').run(c.alert_id,c.code_plain,c.expires_at);
      sqlite.exec("DELETE FROM message_delivery_state WHERE message_id NOT IN (SELECT id FROM messages); DELETE FROM message_delivery_cursor WHERE user_id NOT IN (SELECT id FROM users); DELETE FROM message_references WHERE message_id NOT IN (SELECT id FROM messages) OR target_user_id NOT IN (SELECT id FROM users); DELETE FROM personal_contacts WHERE user_id NOT IN (SELECT id FROM users) OR contact_user_id NOT IN (SELECT id FROM users); DELETE FROM notification_events WHERE user_id NOT IN (SELECT id FROM users) OR (message_id IS NOT NULL AND message_id NOT IN (SELECT id FROM messages));");
      setMeta(sqlite, "last_compat_full_write_at", new Date().toISOString());
    })();
    return out;
  });

  writeLock = run.then(
    () => undefined,
    () => undefined
  );

  return run;
}

export function encryptStoredText(value?: string | null): EncryptedField {
  return encryptField(value);
}

export function decryptStoredText(ciphertext?: Buffer | null, iv?: Buffer | null, tag?: Buffer | null): string | undefined {
  return decryptField(ciphertext, iv, tag);
}

export function getEncryptionKeyVersion(): string {
  return ensureEncryptionConfig().keyVersion;
}
