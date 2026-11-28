import { getDbConnection } from "@/lib/db";

export function pruneOldLoginAlerts(userId: string, keepOldCount = 3) {
  const db = getDbConnection();
  db.transaction(() => {
    db.prepare(`
      DELETE FROM login_alerts
      WHERE user_id = ?
        AND status <> 'pending'
        AND id NOT IN (
          SELECT id
          FROM login_alerts
          WHERE user_id = ? AND status <> 'pending'
          ORDER BY COALESCE(resolved_at, created_at) DESC, created_at DESC
          LIMIT ?
        )
    `).run(userId, userId, keepOldCount);
    db.prepare(`
      DELETE FROM login_alert_code_cache
      WHERE alert_id NOT IN (SELECT id FROM login_alerts)
    `).run();
    db.prepare(`
      DELETE FROM login_approval_code_events
      WHERE alert_id NOT IN (SELECT id FROM login_alerts)
    `).run();
  })();
}
