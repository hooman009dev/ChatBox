import { randomInt } from "crypto";
import { getDbConnection } from "@/lib/db";
import { ORIGINAL_THEME_AVATARS, themeAvatarUrl } from "@/lib/theme-avatars";
import {MODERN_THEME_IDS} from './site-themes';

export function chooseInitialTheme(previousTheme?: string) {
  const eligible=MODERN_THEME_IDS.filter(id=>id!==previousTheme);
  return eligible[randomInt(eligible.length)];
}

// A separate persistent record also remembers deliberate avatar removal.
export function initialAppearance(userId: string, preferredTheme?: string, previousTheme?: string) {
  const db = getDbConnection();
  db.exec(`CREATE TABLE IF NOT EXISTS user_initial_appearance (
    user_id TEXT PRIMARY KEY,
    theme TEXT NOT NULL
  )`);
  // writeDb replaces user rows as part of its snapshot transaction. Keep this
  // preference independent of those replacements (including deliberate removal).
  if (db.prepare("PRAGMA foreign_key_list(user_initial_appearance)").all().length) {
    db.transaction(() => {
      db.exec(`CREATE TABLE user_initial_appearance_new (user_id TEXT PRIMARY KEY, theme TEXT NOT NULL);
        INSERT INTO user_initial_appearance_new SELECT user_id, theme FROM user_initial_appearance;
        DROP TABLE user_initial_appearance;
        ALTER TABLE user_initial_appearance_new RENAME TO user_initial_appearance;`);
    })();
  }
  return db.transaction(() => {
    let row = db.prepare("SELECT theme FROM user_initial_appearance WHERE user_id = ?").get(userId) as { theme: string } | undefined;
    if (!row) {
      const theme = ORIGINAL_THEME_AVATARS.some(item => item.id === preferredTheme)
        ? preferredTheme! : chooseInitialTheme(previousTheme);
      db.prepare("INSERT INTO user_initial_appearance (user_id, theme) VALUES (?, ?)").run(userId, theme);
      db.prepare("UPDATE users SET avatar_url = ? WHERE id = ? AND (avatar_url IS NULL OR avatar_url = '')").run(themeAvatarUrl(theme), userId);
      row = { theme };
    }
    const user = db.prepare("SELECT avatar_url FROM users WHERE id = ?").get(userId) as { avatar_url: string | null };
    return { initialTheme: row.theme, avatarUrl: user.avatar_url ?? "" };
  })();
}
