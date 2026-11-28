import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { banGroupMember, promoteGroupOwner, removeGroupMember } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

function statusFromMessage(message: string) {
  if (message === "Chat not found.") return 404;
  if (message === "Access denied.") return 403;
  return 400;
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { userId?: string };
    if (!body.userId) {
      return NextResponse.json({ error: "Missing user id." }, { status: 400 });
    }
    const group = await removeGroupMember({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      targetUserId: body.userId
    });
    return NextResponse.json({ group });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove member.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      action?: string;
      userId?: string;
    };
    if (!body.userId) {
      return NextResponse.json({ error: "Invalid member action." }, { status: 400 });
    }
    if (body.action === "promote-owner") {
      const group = await promoteGroupOwner({
        requesterUserId: me.id,
        chatId: routeParams.chatId,
        newOwnerUserId: body.userId
      });
      return NextResponse.json({ group });
    }
    if (body.action === "ban") {
      const group = await banGroupMember({
        requesterUserId: me.id,
        chatId: routeParams.chatId,
        targetUserId: body.userId
      });
      return NextResponse.json({ group });
    }
    return NextResponse.json({ error: "Invalid member action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update member role.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}
