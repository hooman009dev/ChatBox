import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest } from "@/lib/auth";
import { revokeOtherSessions } from "@/lib/security-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const currentSession = await getAuthSessionFromRequest(req);
  if (!currentSession?.id) return NextResponse.json({ error: "Current session not found." }, { status: 400 });
  try {
    await revokeOtherSessions({
      userId: user.id,
      currentSessionId: currentSession.id
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to revoke sessions.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
