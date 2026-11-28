import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { listIncomingFriendRequests, listOutgoingFriendRequests, respondFriendRequest, sendFriendRequestByUsername } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const [requests, sentRequests] = await Promise.all([
      listIncomingFriendRequests(me.id),
      listOutgoingFriendRequests(me.id)
    ]);
    return NextResponse.json({ requests, sentRequests });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load friend requests.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { username?: string };
    await sendFriendRequestByUsername(me.id, body.username ?? "");
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send friend request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { requestId?: string; action?: "accept" | "decline" | "deny" | "ignore" };
    if (!body.requestId || !body.action) {
      return NextResponse.json({ error: "Missing friend request payload." }, { status: 400 });
    }
    const action = body.action === "decline" ? "deny" : body.action;
    if (action !== "accept" && action !== "deny" && action !== "ignore") {
      return NextResponse.json({ error: "Invalid friend request action." }, { status: 400 });
    }
    await respondFriendRequest({
      userId: me.id,
      requestId: body.requestId,
      action
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to respond friend request.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
