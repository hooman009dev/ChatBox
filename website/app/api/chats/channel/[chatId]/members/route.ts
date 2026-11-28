import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { banChannelMember, removeChannelMember, unbanChannelMember } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

function statusFromMessage(message: string) {
  if (message.includes("not found")) return 404;
  if (message.includes("cannot") || message.includes("Access denied")) return 403;
  return 400;
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json().catch(() => ({}))) as { userId?: string };
    if (!body.userId) return NextResponse.json({ error: "Missing user id." }, { status: 400 });
    const channel = await removeChannelMember({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      targetUserId: body.userId
    });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove member.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json().catch(() => ({}))) as { action?: string; userId?: string };
    if (!body.userId) return NextResponse.json({ error: "Missing user id." }, { status: 400 });
    const channel = body.action === "unban"
      ? await unbanChannelMember({ requesterUserId: me.id, chatId: routeParams.chatId, targetUserId: body.userId })
      : await banChannelMember({ requesterUserId: me.id, chatId: routeParams.chatId, targetUserId: body.userId });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update member.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}
