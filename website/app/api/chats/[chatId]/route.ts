import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { removeChatForUser } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const raw = await req.text();
    const body: unknown = raw.trim() ? JSON.parse(raw) : {};
    if (!body || typeof body !== "object" || Array.isArray(body) || ("deleteForEveryone" in body && typeof body.deleteForEveryone !== "boolean")) {
      return NextResponse.json({ error: "deleteForEveryone must be a boolean." }, { status: 400 });
    }
    await removeChatForUser({ userId: me.id, chatId: routeParams.chatId, deleteForEveryone: "deleteForEveryone" in body && body.deleteForEveryone === true });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove chat.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
