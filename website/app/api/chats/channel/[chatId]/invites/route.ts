import {sameOrigin,smallBody} from '@/lib/admin-http';
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { sendChannelInvites } from "@/lib/chat-service";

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

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    sameOrigin(req);
    const body = (await smallBody(req)) as { targetChatIds?: string[] };
    const result = await sendChannelInvites({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      targetChatIds: Array.isArray(body.targetChatIds) ? body.targetChatIds : [],
      origin: req.headers.get('origin') || `${req.headers.get('x-forwarded-proto')==='https'?'https':req.nextUrl.protocol.replace(':','')}://${req.headers.get('host')||req.nextUrl.host}`
    });
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send channel invites.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}
