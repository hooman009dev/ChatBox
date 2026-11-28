import {banAccountWithDevices,liftAccountDeviceBan} from './device-ban-service';
import {reportOutcomeNotice} from './report-notifications';
import { logAdminActivity, openAdminDb } from "@/lib/admin-db";

export interface UserStats {
  totalUsers: number;
  activeUsers: number;
  onlineUsers: number;
  bannedUsers: number;
  activeSessions: number;
  totalMessages: number;
  totalChats: number;
}

export interface UserListItem {
  id: string;
  username: string;
  displayName: string;
  phone: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  lastSeenAt: Date | null;
  isBanned: boolean;
  banReason: string | null;
  activeSessions: number;
  totalMessages: number;
}

export interface UserSession {
  id: string;
  userId: string;
  username?: string;
  displayName?: string;
  deviceName: string | null;
  browser: string | null;
  ipAddress: string | null;
  approxLocation: string | null;
  trusted: boolean;
  verifiedState: string;
  expiresAt: Date;
  lastSeenAt: Date | null;
  createdAt: Date;
}

export interface UserDetail extends UserListItem {
  bio: string | null;
  presenceMode: string;
  totalChats: number;
  totalFriends: number;
  pendingFriendRequests: number;
  accountDeletionRequestedAt: Date | null;
  accountDeletionDeletesAt: Date | null;
  sessions: UserSession[];
}

function toDate(value: string | null | undefined) {
  return value ? new Date(value) : null;
}

function mapUser(row: any): UserListItem {
  return {
    id: row.id,
    username: row.username,
    displayName: row.display_name,
    phone: row.phone,
    avatarUrl: row.avatar_url,
    createdAt: new Date(row.created_at),
    lastSeenAt: toDate(row.last_seen_at),
    isBanned: Boolean(row.banned_at),
    banReason: row.ban_reason,
    activeSessions: Number(row.active_sessions ?? 0),
    totalMessages: Number(row.total_messages ?? 0),
  };
}

function mapSession(row: any): UserSession {
  return {
    id: row.id,
    userId: row.user_id,
    username: row.username,
    displayName: row.display_name,
    deviceName: row.device_name,
    browser: row.browser,
    ipAddress: row.ip_address,
    approxLocation: row.approx_location,
    trusted: Boolean(row.trusted),
    verifiedState: row.verified_state || "approved",
    expiresAt: new Date(row.expires_at),
    lastSeenAt: toDate(row.last_seen_at),
    createdAt: new Date(row.created_at),
  };
}

export function getDashboardStats(): UserStats {
  const db = openAdminDb();
  try {
    const users = db.prepare(`
      SELECT
        COUNT(*) AS total_users,
        SUM(CASE WHEN last_seen_at > datetime('now', '-7 days') THEN 1 ELSE 0 END) AS active_users,
        SUM(CASE WHEN last_seen_at > datetime('now', '-5 minutes') THEN 1 ELSE 0 END) AS online_users,
        SUM(CASE WHEN banned_at IS NOT NULL THEN 1 ELSE 0 END) AS banned_users
      FROM users
    `).get() as any;
    const activeSessions = db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE expires_at > datetime('now')").get() as any;
    const totalMessages = db.prepare("SELECT COUNT(*) AS count FROM messages").get() as any;
    const totalChats = db.prepare("SELECT COUNT(*) AS count FROM chats").get() as any;

    return {
      totalUsers: Number(users.total_users ?? 0),
      activeUsers: Number(users.active_users ?? 0),
      onlineUsers: Number(users.online_users ?? 0),
      bannedUsers: Number(users.banned_users ?? 0),
      activeSessions: Number(activeSessions.count ?? 0),
      totalMessages: Number(totalMessages.count ?? 0),
      totalChats: Number(totalChats.count ?? 0),
    };
  } finally {
    db.close();
  }
}

export function getUsers(params: {
  page?: number;
  limit?: number;
  search?: string;
  filter?: "all" | "active" | "banned" | "online";
}): { users: UserListItem[]; total: number; page: number; pageCount: number } {
  const db = openAdminDb();
  const page = Math.max(1, params.page || 1);
  const limit = Math.min(100, Math.max(10, params.limit || 50));
  const offset = (page - 1) * limit;

  try {
    let whereClause = "1=1";
    const queryParams: unknown[] = [];

    if (params.search) {
      whereClause += " AND (username LIKE ? OR display_name LIKE ? OR phone LIKE ?)";
      const searchPattern = `%${params.search.trim()}%`;
      queryParams.push(searchPattern, searchPattern, searchPattern);
    }

    if (params.filter === "banned") {
      whereClause += " AND banned_at IS NOT NULL";
    } else if (params.filter === "active") {
      whereClause += " AND last_seen_at > datetime('now', '-7 days') AND banned_at IS NULL";
    } else if (params.filter === "online") {
      whereClause += " AND last_seen_at > datetime('now', '-5 minutes') AND banned_at IS NULL";
    }

    const total = db.prepare(`SELECT COUNT(*) AS count FROM users WHERE ${whereClause}`).get(...queryParams) as any;
    const users = db.prepare(`
      SELECT
        u.*,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > datetime('now')) AS active_sessions,
        (SELECT COUNT(*) FROM messages m WHERE m.sender_id = u.id) AS total_messages
      FROM users u
      WHERE ${whereClause}
      ORDER BY u.created_at DESC
      LIMIT ? OFFSET ?
    `).all(...queryParams, limit, offset) as any[];

    const count = Number(total.count ?? 0);
    return {
      total: count,
      page,
      pageCount: Math.max(1, Math.ceil(count / limit)),
      users: users.map(mapUser),
    };
  } finally {
    db.close();
  }
}

export function getUserDetail(userId: string): UserDetail | null {
  const db = openAdminDb();
  try {
    const user = db.prepare(`
      SELECT
        u.*,
        (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id AND s.expires_at > datetime('now')) AS active_sessions,
        (SELECT COUNT(*) FROM messages m WHERE m.sender_id = u.id) AS total_messages
      FROM users u
      WHERE u.id = ?
    `).get(userId) as any;

    if (!user) return null;

    const sessions = db.prepare(`
      SELECT s.*, u.username, u.display_name
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.user_id = ? AND s.expires_at > datetime('now')
      ORDER BY COALESCE(s.last_seen_at, s.created_at) DESC
    `).all(userId) as any[];
    const chats = db.prepare("SELECT COUNT(*) AS count FROM chat_members WHERE user_id = ?").get(userId) as any;
    const friends = db.prepare(`
      SELECT COUNT(*) AS count
      FROM friend_requests
      WHERE status = 'accepted' AND (from_user_id = ? OR to_user_id = ?)
    `).get(userId, userId) as any;
    const pendingRequests = db.prepare(`
      SELECT COUNT(*) AS count
      FROM friend_requests
      WHERE status = 'pending' AND (from_user_id = ? OR to_user_id = ?)
    `).get(userId, userId) as any;

    return {
      ...mapUser(user),
      bio: user.bio,
      presenceMode: user.presence_mode,
      totalChats: Number(chats.count ?? 0),
      totalFriends: Number(friends.count ?? 0),
      pendingFriendRequests: Number(pendingRequests.count ?? 0),
      accountDeletionRequestedAt: toDate(user.account_deletion_requested_at),
      accountDeletionDeletesAt: toDate(user.account_deletion_deletes_at),
      sessions: sessions.map(mapSession),
    };
  } finally {
    db.close();
  }
}

export function getActiveSessions(params: { limit: number; offset: number }): Promise<{
  total: number;
  sessions: UserSession[];
}> {
  return new Promise((resolve) => {
    const db = openAdminDb();
    try {
      const total = db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE expires_at > datetime('now')").get() as any;
      const sessions = db.prepare(`
        SELECT s.*, u.username, u.display_name
        FROM sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.expires_at > datetime('now')
        ORDER BY COALESCE(s.last_seen_at, s.created_at) DESC
        LIMIT ? OFFSET ?
      `).all(params.limit, params.offset) as any[];

      resolve({
        total: Number(total.count ?? 0),
        sessions: sessions.map(mapSession),
      });
    } finally {
      db.close();
    }
  });
}

export function banUser(userId: string, reason: string, bannedBy: string, ipAddress?: string | null) {
  const db = openAdminDb();
  try {
    if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(userId))return false;
    liftAccountDeviceBan(db,userId,bannedBy);
    banAccountWithDevices(db,userId,reason||'Blocked by admin',bannedBy);
    logAdminActivity(db, {
      adminId: bannedBy,
      action: "ban_user",
      targetType: "user",
      targetId: userId,
      details: reason || "Blocked by admin",
      ipAddress,
    });
    return true;
  } finally {
    db.close();
  }
}

export function unbanUser(userId: string, adminId: string, ipAddress?: string | null) {
  const db = openAdminDb();
  try {
    if(!db.prepare('SELECT 1 FROM users WHERE id=?').get(userId))return false;
    liftAccountDeviceBan(db,userId,adminId);
    logAdminActivity(db, {
      adminId,
      action: "unban_user",
      targetType: "user",
      targetId: userId,
      ipAddress,
    });
    return true;
  } finally {
    db.close();
  }
}

export function revokeUserAccess(userId: string, adminId: string, ipAddress?: string | null) {
  const db = openAdminDb();
  try {
    const info = db.prepare("DELETE FROM sessions WHERE user_id = ?").run(userId);
    logAdminActivity(db, {
      adminId,
      action: "revoke_user_access",
      targetType: "user",
      targetId: userId,
      details: `${info.changes} active session(s) revoked`,
      ipAddress,
    });
    return info.changes;
  } finally {
    db.close();
  }
}

export function terminateSession(sessionId: string, adminId: string, ipAddress?: string | null): Promise<boolean> {
  return new Promise((resolve) => {
    const db = openAdminDb();
    try {
      const info = db.prepare("DELETE FROM sessions WHERE id = ?").run(sessionId);
      logAdminActivity(db, {
        adminId,
        action: "terminate_user_session",
        targetType: "session",
        targetId: sessionId,
        ipAddress,
      });
      resolve(info.changes > 0);
    } finally {
      db.close();
    }
  });
}

export function deleteUserAccount(userId: string, adminId: string, ipAddress?: string | null) {
  const db = openAdminDb();
  try {
    const user = db.prepare("SELECT username FROM users WHERE id = ?").get(userId) as { username: string } | undefined;
    if (!user) return false;
    db.transaction(() => {
      for(const table of ['account_emails','account_email_policies','account_google','email_devices','identity_challenges'])if(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table))db.prepare(`DELETE FROM ${table} WHERE user_id=?`).run(userId);
      db.prepare("DELETE FROM users WHERE id = ?").run(userId);
      logAdminActivity(db, {
        adminId,
        action: "delete_user_account",
        targetType: "user",
        targetId: userId,
        details: `Deleted @${user.username}`,
        ipAddress,
      });
    })();
    return true;
  } finally {
    db.close();
  }
}

export function getActivityLog(params: { limit: number; offset: number }) {
  const db = openAdminDb();
  try {
    const total = db.prepare("SELECT COUNT(*) AS count FROM admin_activities").get() as any;
    const activities = db.prepare(`
      SELECT aa.*, COALESCE(a.username, 'system') AS admin_username
      FROM admin_activities aa
      LEFT JOIN admins a ON a.id = aa.admin_id
      ORDER BY aa.created_at DESC
      LIMIT ? OFFSET ?
    `).all(params.limit, params.offset) as any[];

    return {
      total: Number(total.count ?? 0),
      activities: activities.map((activity) => ({
        id: activity.id,
        adminUsername: activity.admin_username,
        action: activity.action,
        targetType: activity.target_type || "-",
        targetId: activity.target_id || "-",
        details: activity.details || "",
        ipAddress: activity.ip_address,
        createdAt: activity.created_at,
      })),
    };
  } finally {
    db.close();
  }
}

export function getAllUsers(params: { limit: number; offset: number }) {
  return getUsers({ limit: params.limit, page: Math.floor(params.offset / params.limit) + 1 });
}

export interface ReportItem {
  id: number;
  type: string;
  reporter_id: string;
  target_user_id: string | null;
  reason: string;
  context: string | null;
  status: string;
  created_at: string;
  resolved_at: string | null;
  admin_notes: string | null;
  reporter_username: string;
  reporter_display_name: string;
  reporter_avatar: string | null;
  target_username: string | null;
  target_display_name: string | null;
  target_avatar: string | null;
  resolved_by_admin_username: string | null;
}

export function getReportsForAdmin(filter: string = 'all'): ReportItem[] {
  const Database = require("better-sqlite3");
  const db = new Database("data/chatbox.db");
  db.pragma("foreign_keys = ON");
  
  try {
    const conditions: string[] = [];
    
    if (filter === 'pending') {
      conditions.push("r.status = 'pending'");
    } else if (filter === 'in_review') {
      conditions.push("r.status = 'in_review'");
    } else if (filter === 'resolved') {
      conditions.push("r.status IN ('resolved', 'dismissed')");
    } else if (filter === 'bug') {
      conditions.push("r.type = 'bug'");
    } else if (filter === 'user') {
      conditions.push("r.type = 'user'");
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    const reports = db.prepare(`
      SELECT 
        r.id,
        r.type,
        r.reporter_id,
        r.target_user_id,
        r.reason,
        r.context,
        r.status,
        r.created_at,
        r.resolved_at,
        r.admin_notes,
        u1.username as reporter_username,
        u1.display_name as reporter_display_name,
        u1.avatar_url as reporter_avatar,
        u2.username as target_username,
        u2.display_name as target_display_name,
        u2.avatar_url as target_avatar,
        u3.username as resolved_by_admin_username
      FROM reports r
      LEFT JOIN users u1 ON r.reporter_id = u1.id
      LEFT JOIN users u2 ON r.target_user_id = u2.id
      LEFT JOIN users u3 ON r.resolved_by_admin_id = u3.id
      ${whereClause}
      ORDER BY 
        CASE r.status 
          WHEN 'pending' THEN 1 
          WHEN 'in_review' THEN 2
          ELSE 3 
        END,
        r.created_at DESC
    `).all() as ReportItem[];
    
    return reports;
  } finally {
    db.close();
  }
}

export function updateReportStatus(
  reportId: string,
  status: string,
  adminId: string,
  adminNotes?: string
): void {
  if(!['pending','in_review','resolved','dismissed'].includes(status))throw new Error('Invalid report status.');
  const db=openAdminDb();
  try{db.transaction(()=>{
    const report=db.prepare('SELECT reporter_id,status FROM reports WHERE id=?').get(reportId) as {reporter_id:string|null;status:string}|undefined;
    if(!report)throw new Error('Report not found.');
    db.prepare('UPDATE reports SET status=?,admin_notes=COALESCE(?,admin_notes),resolved_at=?,resolved_by_admin_id=? WHERE id=?').run(status,adminNotes??null,['resolved','dismissed'].includes(status)?new Date().toISOString():null,['resolved','dismissed'].includes(status)?adminId:null,reportId);
    if(report.reporter_id&&report.status!==status&&(status==='resolved'||status==='dismissed'))reportOutcomeNotice(db,Number(reportId),report.reporter_id,status,'');
  })();}finally{db.close();}
}

export function deleteReport(reportId: string): void {
  const Database = require("better-sqlite3");
  const db = new Database("data/chatbox.db");
  db.pragma("foreign_keys = ON");
  
  try {
    db.prepare('DELETE FROM reports WHERE id = ?').run(reportId);
  } finally {
    db.close();
  }
}

export function sendReportResponse(
  reportId: string,
  responseMessage: string,
  adminId: string,
  sendTo: 'reporter' | 'target'
): void {
  const Database = require("better-sqlite3");
  const crypto = require("crypto");
  const db = new Database("data/chatbox.db");
  db.pragma("foreign_keys = ON");
  
  try {
    // Get report details
    const report = db.prepare(`
      SELECT
        r.reporter_id,
        r.target_user_id,
        r.type,
        u1.username as reporter_username,
        u2.username as target_username
      FROM reports r
      LEFT JOIN users u1 ON r.reporter_id = u1.id
      LEFT JOIN users u2 ON r.target_user_id = u2.id
      WHERE r.id = ?
    `).get(reportId) as any;
    
    if (!report) {
      throw new Error('Report not found');
    }
    
    const userId = sendTo === 'reporter' ? report.reporter_id : report.target_user_id;
    const notificationType = sendTo === 'reporter' ? 'report_response' : 'warning';
    
    if (!userId) {
      throw new Error(`Cannot send to ${sendTo}: user not found`);
    }
    
    const title = sendTo === 'reporter' 
      ? 'Response to Your Report'
      : '⚠️ Warning from Admin';
    
    // Create notification
    const notificationId = crypto.randomBytes(16).toString('hex');
    db.prepare(`
      INSERT INTO notifications (id, user_id, type, title, message, related_report_id, is_read, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, datetime('now'))
    `).run(notificationId, userId, notificationType, title, responseMessage, reportId);
    
    // Update report status to in_review if not already
    db.prepare(`
      UPDATE reports
      SET status = CASE WHEN status = 'pending' THEN 'in_review' ELSE status END,
          admin_notes = ?
      WHERE id = ?
    `).run(`Response sent to ${sendTo}`, reportId);
    
    // Log admin activity
    logAdminActivity(db, {
      adminId,
      action: 'send_report_response',
      targetType: 'report',
      targetId: reportId,
      details: `Sent response to ${sendTo} (${sendTo === 'reporter' ? report.reporter_username : report.target_username})`,
    });
  } finally {
    db.close();
  }
}
