import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { toggleMessageReaction } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
    messageId: string;
  }>;
};

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { emoji?: string };
    const message = await toggleMessageReaction({
      userId: me.id,
      chatId: routeParams.chatId,
      messageId: routeParams.messageId,
      emoji: body.emoji ?? ""
    });
    return NextResponse.json({ message });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to react message.";
    const status = message.includes("not found") ? 404 : message === "Access denied." ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
