import { cookies } from "next/headers";
import crypto from "crypto";
import { logAdminActivity, openAdminDb } from "@/lib/admin-db";
import {hashPassword,verifyPassword} from './auth';

const ADMIN_SESSION_COOKIE = "admin_session";
const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  role: "super_admin" | "admin" | "moderator";
  createdAt: Date;
  lastLoginAt: Date | null;
}

export interface AdminSession {
  id: string;
  adminId: string;
  ipAddress: string;
  userAgent: string;
  createdAt: Date;
  expiresAt: Date;
  lastActivityAt: Date;
}

// Get current admin from session
export async function getCurrentAdmin(): Promise<AdminUser | null> {
  const cookieStore = await cookies();
  const sessionId = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  
  if (!sessionId) return null;
  
  const db = openAdminDb();
  
  try {
    const session = db.prepare(`
      SELECT * FROM admin_sessions 
      WHERE id = ? AND julianday(expires_at) > julianday('now')
    `).get(sessionId) as any;
    
    if (!session) return null;
    
    const admin = db.prepare(`
      SELECT * FROM admins WHERE id = ?
    `).get(session.admin_id) as any;
    
    if (!admin || admin.disabled_at) return null;
    
    // Update last activity
    db.prepare(`
      UPDATE admin_sessions 
      SET last_activity_at = datetime('now')
      WHERE id = ?
    `).run(sessionId);
    
    return {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      role: admin.role,
      createdAt: new Date(admin.created_at),
      lastLoginAt: admin.last_login_at ? new Date(admin.last_login_at) : null,
    };
  } finally {
    db.close();
  }
}

// Check if user has required role
export function hasRole(admin: AdminUser, requiredRole: AdminUser["role"]): boolean {
  const roleHierarchy = {
    super_admin: 3,
    admin: 2,
    moderator: 1,
  };
  
  return roleHierarchy[admin.role] >= roleHierarchy[requiredRole];
}

// Require admin middleware
export async function requireAdmin(minRole: AdminUser["role"] = "moderator"): Promise<AdminUser> {
  const admin = await getCurrentAdmin();
  
  if (!admin) {
    throw new Error("Unauthorized: Admin login required");
  }
  
  if (!hasRole(admin, minRole)) {
    throw new Error(`Forbidden: ${minRole} role required`);
  }
  
  return admin;
}

// Create admin login session
export async function createAdminSession(
  adminId: string,
  ipAddress: string,
  userAgent: string,
  chatSession?:{id:string;userId:string}|null
): Promise<string> {
  const db = openAdminDb();
  const sessionId = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  
  try {
    db.prepare(`
      INSERT INTO admin_sessions (id, admin_id, ip_address, user_agent, expires_at, created_at, last_activity_at)
      VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
    `).run(sessionId, adminId, ipAddress, userAgent, expiresAt.toISOString());
    db.prepare('UPDATE admin_sessions SET public_id=?,chat_user_id=?,chat_session_id=? WHERE id=?').run(crypto.randomBytes(16).toString('hex'),chatSession?.userId||null,chatSession?.id||null,sessionId);
    
    db.prepare(`
      UPDATE admins 
      SET last_login_at = datetime('now')
      WHERE id = ?
    `).run(adminId);

    logAdminActivity(db, {
      adminId,
      action: "admin_login",
      targetType: "admin",
      targetId: adminId,
      details: userAgent.slice(0, 180),
      ipAddress,
    });
    
    return sessionId;
  } finally {
    db.close();
  }
}

// Verify admin credentials
export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<AdminUser | null> {
  const db = openAdminDb();
  
  try {
    const admin = db.prepare(`
      SELECT * FROM admins WHERE username = ? OR email = ?
    `).get(username, username) as any;
    
    if (!admin || admin.disabled_at) return null;
    
    if(password.length>200)return null;
    if(String(admin.password_hash).includes(':')){
      if(!await verifyPassword(password,admin.password_hash))return null;
    }else{
      const hash=crypto.createHash('sha256').update(password).digest();
      const stored=Buffer.from(String(admin.password_hash),'hex');
      if(hash.length!==stored.length||!crypto.timingSafeEqual(hash,stored))return null;
      db.prepare('UPDATE admins SET password_hash=? WHERE id=?').run(await hashPassword(password),admin.id);
    }
    
    return {
      id: admin.id,
      username: admin.username,
      email: admin.email,
      role: admin.role,
      createdAt: new Date(admin.created_at),
      lastLoginAt: admin.last_login_at ? new Date(admin.last_login_at) : null,
    };
  } finally {
    db.close();
  }
}

// Logout admin
export async function logoutAdmin(sessionId: string): Promise<void> {
  const db = openAdminDb();
  
  try {
    db.prepare(`
      DELETE FROM admin_sessions WHERE id = ?
    `).run(sessionId);
  } finally {
    db.close();
  }
}

// Get all active admin sessions
export async function getAdminActiveSessions(adminId: string): Promise<AdminSession[]> {
  const db = openAdminDb();
  
  try {
    const sessions = db.prepare(`
      SELECT * FROM admin_sessions 
      WHERE admin_id = ? AND julianday(expires_at) > julianday('now')
      ORDER BY last_activity_at DESC
    `).all(adminId) as any[];
    
    return sessions.map(s => ({
      id: s.id,
      adminId: s.admin_id,
      ipAddress: s.ip_address,
      userAgent: s.user_agent,
      createdAt: new Date(s.created_at),
      expiresAt: new Date(s.expires_at),
      lastActivityAt: new Date(s.last_activity_at),
    }));
  } finally {
    db.close();
  }
}

export async function getCurrentAdminSessionId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? null;
}

export async function revokeAdminSession(sessionId: string, adminId: string): Promise<boolean> {
  const db = openAdminDb();

  try {
    const actor=db.prepare('SELECT id,role FROM admins WHERE id=? AND disabled_at IS NULL').get(adminId) as AdminUser|undefined;
    const current=await getCurrentAdminSessionId();
    if(!actor||!current||!canEndAdminSession(db,actor,sessionId,current))return false;
    const info = db.prepare(`
      DELETE FROM admin_sessions
      WHERE id = ? AND admin_id = ?
    `).run(sessionId, adminId);
    logAdminActivity(db, {
      adminId,
      action: "revoke_admin_session",
      targetType: "admin_session",
      targetId: sessionId,
    });
    return info.changes > 0;
  } finally {
    db.close();
  }
}

/** The first active owner session cannot be evicted by a newer owner login. */
export function canEndAdminSession(db:ReturnType<typeof openAdminDb>,actor:AdminUser,targetId:string,currentId:string|null){
 const target=db.prepare('SELECT s.admin_id,a.role FROM admin_sessions s JOIN admins a ON a.id=s.admin_id WHERE s.id=?').get(targetId) as {admin_id:string;role:string}|undefined;
 if(!target)return false;if(targetId===currentId)return true;
 if(target.role==='super_admin'){
  if(actor.role!=='super_admin')return false;
  const primary=db.prepare("SELECT id FROM admin_sessions WHERE admin_id=? AND julianday(expires_at)>julianday('now') ORDER BY julianday(created_at),rowid LIMIT 1").get(target.admin_id) as {id:string}|undefined;
  if(primary?.id===targetId)return false;
 }
 return hasRole(actor,'admin');
}
