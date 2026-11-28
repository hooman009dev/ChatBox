import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { removeChannelAdmin, updateChannelAdmin, upsertChannelAdmin } from "@/lib/chat-service";
import type { ChannelAdminPermissions } from "@/lib/types";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

function statusFromMessage(message: string) {
  if (message.includes("not found")) return 404;
  if (message.includes("Only channel") || message.includes("Access denied")) return 403;
  return 400;
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json().catch(() => ({}))) as {
      username?: string;
      permissions?: Partial<ChannelAdminPermissions>;
    };
    const channel = await upsertChannelAdmin({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      username: body.username ?? "",
      permissions: body.permissions
    });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add admin.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json().catch(() => ({}))) as {
      userId?: string;
      permissions?: Partial<ChannelAdminPermissions>;
    };
    if (!body.userId) return NextResponse.json({ error: "Missing user id." }, { status: 400 });
    const channel = await updateChannelAdmin({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      targetUserId: body.userId,
      permissions: body.permissions ?? {}
    });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update admin.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const body = (await req.json().catch(() => ({}))) as { userId?: string };
    if (!body.userId) return NextResponse.json({ error: "Missing user id." }, { status: 400 });
    const channel = await removeChannelAdmin({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      targetUserId: body.userId
    });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove admin.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}
