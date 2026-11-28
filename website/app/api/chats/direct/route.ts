import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { ensureDirectChat, listChatsForUser } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as { username?: string };
    const chatId = await ensureDirectChat(me.id, body.username ?? "");
    const chat = (await listChatsForUser(me.id, {includeEmptyChatId:chatId})).find(item => item.id === chatId);
    return NextResponse.json({ chatId, chat });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create direct chat.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
