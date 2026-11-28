import Database from "better-sqlite3";
import { createHash, randomBytes } from "crypto";
import fs from "fs";
import path from "path";
import { getDbConnection } from "@/lib/db";

type SqliteDb = InstanceType<typeof Database>;

function columnExists(db: SqliteDb, table: string, column: string) {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return rows.some((row) => row.name === column);
}

function addColumnIfMissing(db: SqliteDb, table: string, column: string, definition: string) {
  if (!columnExists(db, table, column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

export function openAdminDb() {
  getDbConnection(); // Initialize base tables before adding admin columns.
  const db = new Database("data/chatbox.db");
  db.pragma("foreign_keys = ON");
  ensureAdminSchema(db);
  return db;
}

export function ensureAdminSchema(db: SqliteDb) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('super_admin', 'admin', 'moderator')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_login_at TEXT,
      created_by_admin_id TEXT,
      FOREIGN KEY (created_by_admin_id) REFERENCES admins(id)
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id TEXT PRIMARY KEY,
      admin_id TEXT NOT NULL,
      ip_address TEXT NOT NULL,
      user_agent TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      expires_at TEXT NOT NULL,
      last_activity_at TEXT NOT NULL,
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS admin_activities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      admin_id TEXT,
      action TEXT NOT NULL,
      target_type TEXT,
      target_id TEXT,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (admin_id) REFERENCES admins(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_admin_sessions_admin_id ON admin_sessions(admin_id);
    CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires_at ON admin_sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_admin_activities_admin_id ON admin_activities(admin_id);
    CREATE INDEX IF NOT EXISTS idx_admin_activities_created_at ON admin_activities(created_at);
  `);

  addColumnIfMissing(db, "admins", "disabled_at", "TEXT");
  addColumnIfMissing(db, "admin_sessions", "public_id", "TEXT");
  addColumnIfMissing(db, "admin_sessions", "chat_user_id", "TEXT");
  addColumnIfMissing(db, "admin_sessions", "chat_session_id", "TEXT");
  db.exec("UPDATE admin_sessions SET public_id=lower(hex(randomblob(16))) WHERE public_id IS NULL;CREATE UNIQUE INDEX IF NOT EXISTS admin_session_public_id ON admin_sessions(public_id)");
  addColumnIfMissing(db, "users", "banned_at", "TEXT");
  addColumnIfMissing(db, "users", "ban_reason", "TEXT");
  addColumnIfMissing(db, "users", "banned_by_admin_id", "TEXT");
  db.exec("CREATE INDEX IF NOT EXISTS idx_users_banned_at ON users(banned_at)");

  const adminCount = db.prepare("SELECT COUNT(*) AS count FROM admins").get() as { count: number };
  if (!adminCount.count) {
    const credentialFile = path.join(process.cwd(), "data", "admin-bootstrap-password.txt");
    let password = process.env.ADMIN_BOOTSTRAP_PASSWORD?.trim();
    if (!password) {
      if (fs.existsSync(credentialFile)) password = fs.readFileSync(credentialFile, "utf8").trim();
      if (!password) {
        password = randomBytes(24).toString("base64url");
        fs.writeFileSync(credentialFile, password, { mode: 0o600, flag: "wx" });
      }
    }
    db.prepare(`
      INSERT INTO admins (id, username, email, password_hash, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      `admin_${randomBytes(16).toString("hex")}`,
      process.env.ADMIN_BOOTSTRAP_USERNAME?.trim() || "Admin",
      "admin@chatbox.local",
      createHash("sha256").update(password).digest("hex"),
      "super_admin"
    );
  }
}

export function logAdminActivity(
  db: SqliteDb,
  params: {
    adminId?: string | null;
    action: string;
    targetType?: string | null;
    targetId?: string | null;
    details?: string | null;
    ipAddress?: string | null;
  }
) {
  db.prepare(`
    INSERT INTO admin_activities (admin_id, action, target_type, target_id, details, ip_address)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    params.adminId ?? null,
    params.action,
    params.targetType ?? null,
    params.targetId ?? null,
    params.details ?? null,
    params.ipAddress ?? null
  );
}
