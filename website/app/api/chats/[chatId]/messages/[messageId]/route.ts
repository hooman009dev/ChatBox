import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import {
  deleteMessageForUser,
  forwardMessageToChat,
  updateMessageText
} from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
    messageId: string;
  }>;
};

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { text?: string };
    const text = typeof body.text === "string" ? body.text : "";
    const message = await updateMessageText({
      userId: me.id,
      chatId: routeParams.chatId,
      messageId: routeParams.messageId,
      text
    });
    return NextResponse.json({ message });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to edit message.";
    const status = message === "Unauthorized"
      ? 401
      : message.includes("not found")
        ? 404
        : message === "Access denied."
          ? 403
          : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { deleteForEveryone?: boolean };
    await deleteMessageForUser({
      userId: me.id,
      chatId: routeParams.chatId,
      messageId: routeParams.messageId,
      deleteForEveryone: Boolean(body.deleteForEveryone)
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to delete message.";
    const status = message.includes("not found") ? 404 : message === "Access denied." ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { targetChatId?: string;forwardAlbumId?:string;adminSupportConfirmed?:boolean };
    if (!body.targetChatId) {
      return NextResponse.json({ error: "Missing target chat id." }, { status: 400 });
    }
    const message = await forwardMessageToChat({
      userId: me.id,
      sourceChatId: routeParams.chatId,
      messageId: routeParams.messageId,
      targetChatId: body.targetChatId,
      forwardAlbumId:body.forwardAlbumId,
      adminSupportConfirmed:body.adminSupportConfirmed===true
    });
    return NextResponse.json({ message });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to forward message.";
    const status = message.includes("not found") ? 404 : message === "Access denied." ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
