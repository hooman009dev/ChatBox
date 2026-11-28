import {manuallyOffline} from '@/lib/conversation-privacy';
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getDbConnection } from "@/lib/db";

export const runtime = "nodejs";

type ActivityKind = "typing" | "recording" | "sending" | "choosing" | "idle";

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as { chatId?: string; kind?: ActivityKind };
  const chatId = String(body.chatId ?? "").trim();
  const kind = body.kind;
  if (!chatId || !kind || !["typing", "recording", "sending", "choosing", "idle"].includes(kind)) {
    return NextResponse.json({ error: "Invalid activity payload." }, { status: 400 });
  }

  const db = getDbConnection();
  const membership = db.prepare("SELECT 1 AS ok FROM chat_members WHERE chat_id = ? AND user_id = ? LIMIT 1").get(chatId, me.id) as { ok: number } | undefined;
  if (!membership) {
    return NextResponse.json({ error: "Chat not found." }, { status: 404 });
  }

  if (kind === "idle" || manuallyOffline(me.id)) {
    db.prepare("DELETE FROM user_activities WHERE user_id = ? AND chat_id = ?").run(me.id,chatId);
    return NextResponse.json({ ok: true });
  }

  db.prepare(`
    INSERT INTO user_activities (user_id, chat_id, kind, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      chat_id = excluded.chat_id,
      kind = excluded.kind,
      updated_at = excluded.updated_at
  `).run(me.id, chatId, kind, new Date().toISOString());
  return NextResponse.json({ ok: true });
}
