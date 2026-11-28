import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { blockUserByUsername, listBlockedUsers, unblockUserByUsername } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const users = await listBlockedUsers(me.id);
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { username?: string };
    const user = await blockUserByUsername(me.id, body.username ?? "");
    return NextResponse.json({ user });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to block user.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = (await req.json().catch(() => ({}))) as { username?: string };
    await unblockUserByUsername(me.id, body.username ?? "");
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to unblock user.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
