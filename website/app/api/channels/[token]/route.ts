import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getChannelPreviewByToken, joinChannel } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    token: string;
  }>;
};

export async function GET(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const channel = await getChannelPreviewByToken({ userId: me.id, token: routeParams.token });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to open channel link.";
    return NextResponse.json({ error: message }, { status: message.includes("not found") ? 404 : 400 });
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const channel = await joinChannel({ userId: me.id, token: routeParams.token });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to join channel.";
    const status = message.includes("banned") ? 403 : message.includes("not found") ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
