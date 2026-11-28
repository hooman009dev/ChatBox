import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest, pruneExpiredSessions, SESSION_IDLE_TIMEOUT_MS } from "@/lib/auth";
import { getDbConnection } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = getDbConnection();
  const now = Date.now();
  const ONLINE_WINDOW_MS = 22 * 1000;
  const ACTIVITY_WINDOW_MS = 8 * 1000;
  pruneExpiredSessions(now);
  const sessionRows = db.prepare(`
    SELECT user_id, MAX(COALESCE(last_seen_at, created_at)) AS seen_at
    FROM sessions
    WHERE expires_at > ?
      AND COALESCE(last_seen_at, created_at) > ?
    GROUP BY user_id
  `).all(new Date(now).toISOString(), new Date(now - SESSION_IDLE_TIMEOUT_MS).toISOString()) as Array<{ user_id: string; seen_at: string }>;
  const onlineUserIds = sessionRows
    .filter((row) => now - new Date(row.seen_at).getTime() <= ONLINE_WINDOW_MS)
    .map((row) => row.user_id);
  const lastSeenRows = db.prepare(`
    SELECT user_id, seen_at
    FROM (
      SELECT
        u.id AS user_id,
        COALESCE(
          u.last_seen_at,
          (
            SELECT MAX(COALESCE(s.last_seen_at, s.created_at))
            FROM sessions s
            WHERE s.user_id = u.id
          )
        ) AS seen_at
      FROM users u
    )
    WHERE seen_at IS NOT NULL
  `).all() as Array<{ user_id: string; seen_at: string }>;
  const lastSeen = Object.fromEntries(lastSeenRows.map((row) => [row.user_id, row.seen_at]));
  const friendRows = db.prepare(`
    SELECT from_user_id, to_user_id
    FROM friend_requests
    WHERE status = 'accepted'
  `).all() as Array<{ from_user_id: string; to_user_id: string }>;
  const friendsByUser = new Map<string, Set<string>>();
  for (const rel of friendRows) {
    const left = friendsByUser.get(rel.from_user_id) ?? new Set<string>();
    left.add(rel.to_user_id);
    friendsByUser.set(rel.from_user_id, left);
    const right = friendsByUser.get(rel.to_user_id) ?? new Set<string>();
    right.add(rel.from_user_id);
    friendsByUser.set(rel.to_user_id, right);
  }
  const presenceRows = db.prepare(`
      SELECT id, COALESCE(presence_mode, 'online') AS presence_mode, manual_offline_at, online_status_visibility, online_status_selected_user_ids
      FROM users
    `).all() as Array<{
      id: string;
      presence_mode: "online" | "busy" | "away" | "offline";
      manual_offline_at: string | null;
      online_status_visibility: "everyone" | "friends" | "selected" | null;
      online_status_selected_user_ids: string | null;
    }>;
  const presenceModes = Object.fromEntries(
    presenceRows.map((row) => [row.id, row.presence_mode])
  );
  const manualOfflineAt = Object.fromEntries(
    presenceRows
      .filter((row) => Boolean(row.manual_offline_at))
      .map((row) => [row.id, row.manual_offline_at as string])
  );
  const activities = Object.fromEntries(
    (db.prepare(`
      SELECT user_id, chat_id, kind, updated_at
      FROM user_activities
      WHERE updated_at >= ?
    `).all(new Date(now - ACTIVITY_WINDOW_MS).toISOString()) as Array<{ user_id: string; chat_id: string; kind: "typing" | "recording" | "sending" | "choosing"; updated_at: string }>)
      .map((row) => [row.user_id, { chatId: row.chat_id, kind: row.kind, updatedAt: row.updated_at }])
  );
  const canViewerSeeStatusByUserId = new Map<string, boolean>();
  for (const row of presenceRows) {
    if (row.id === me.id) {
      canViewerSeeStatusByUserId.set(row.id, true);
      continue;
    }
    const visibility = row?.online_status_visibility ?? "everyone";
    if (visibility === "everyone") {
      canViewerSeeStatusByUserId.set(row.id, true);
      continue;
    }
    if (visibility === "friends") {
      canViewerSeeStatusByUserId.set(row.id, Boolean(friendsByUser.get(row.id)?.has(me.id)));
      continue;
    }
    const selectedRaw = row?.online_status_selected_user_ids;
    const selected = selectedRaw ? JSON.parse(selectedRaw) as string[] : [];
    canViewerSeeStatusByUserId.set(row.id, selected.includes(me.id));
  }
  const visibleOnline = onlineUserIds.filter((userId) => userId===me.id || presenceModes[userId]!=="offline" && (canViewerSeeStatusByUserId.get(userId) ?? false));
  const visibleLastSeen = Object.fromEntries(
    Object.entries(lastSeen).filter(([userId]) => canViewerSeeStatusByUserId.get(userId) ?? (userId === me.id)).map(([id,value])=>[id,id!==me.id&&presenceModes[id]==="offline"?(manualOfflineAt[id]||null):value])
  );
  const visibleActivities = Object.fromEntries(
    Object.entries(activities).filter(([userId]) => userId===me.id || presenceModes[userId]!=="offline" && (canViewerSeeStatusByUserId.get(userId) ?? false))
  );
  const visiblePresenceModes = Object.fromEntries(
    Object.entries(presenceModes).filter(([userId]) => canViewerSeeStatusByUserId.get(userId) ?? (userId === me.id))
  );
  const visibleManualOfflineAt = Object.fromEntries(
    Object.entries(manualOfflineAt).filter(([userId]) => canViewerSeeStatusByUserId.get(userId) ?? (userId === me.id))
  );
  return NextResponse.json({
    onlineUserIds: visibleOnline,
    lastSeen: visibleLastSeen,
    activities: visibleActivities,
    presenceModes: visiblePresenceModes,
    manualOfflineAt: visibleManualOfflineAt
  });
}
