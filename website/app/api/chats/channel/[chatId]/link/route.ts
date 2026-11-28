import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { regenerateChannelLink } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const channel = await regenerateChannelLink({ requesterUserId: me.id, chatId: routeParams.chatId });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to change channel link.";
    const status = message.includes("Only channel") || message.includes("Access denied") ? 403 : message.includes("not found") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
