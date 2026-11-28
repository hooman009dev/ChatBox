import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { searchChannels, searchUsers } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const q = req.nextUrl.searchParams.get("q") ?? "";
  const groupInviteOnly = req.nextUrl.searchParams.get("groupInvite") === "1";
  const chatId = req.nextUrl.searchParams.get("chatId") ?? undefined;
  const scope = req.nextUrl.searchParams.get("scope");
  const users = scope === "channels" ? [] : await searchUsers(me.id, q, {
    groupInviteOnly,
    limit: req.nextUrl.searchParams.get("all") === "1" ? Number.MAX_SAFE_INTEGER : undefined,
    excludeChatId: groupInviteOnly ? chatId : undefined
  });
  const channels = groupInviteOnly || scope === "users" ? [] : await searchChannels(me.id, q, req.nextUrl.searchParams.get("all") === "1" ? Number.MAX_SAFE_INTEGER : 20);
  return NextResponse.json({ users, channels });
}
