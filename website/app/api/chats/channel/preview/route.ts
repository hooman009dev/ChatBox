import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getChannelPreviewByToken, joinChannel } from "@/lib/chat-service";

export const runtime = "nodejs";

function tokenFromRequest(req: NextRequest, bodyToken?: string) {
  return (bodyToken || req.nextUrl.searchParams.get("token") || "")
    .trim()
    .toLowerCase();
}

function statusFromMessage(message: string) {
  if (message.includes("not found")) return 404;
  if (message.includes("banned") || message.includes("Invalid")) return 403;
  return 400;
}

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const channel = await getChannelPreviewByToken({
      userId: me.id,
      token: tokenFromRequest(req)
    });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to preview channel.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = (await req.json().catch(() => ({}))) as { token?: string };
    const channel = await joinChannel({
      userId: me.id,
      token: tokenFromRequest(req, body.token)
    });
    return NextResponse.json({ channel });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to join channel.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}
