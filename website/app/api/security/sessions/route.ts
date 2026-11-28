import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest } from "@/lib/auth";
import { getSecuritySessions } from "@/lib/security-service";
import { requestIp } from "@/lib/request-meta";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const session = await getAuthSessionFromRequest(req);
  const sessions = await getSecuritySessions(user.id, session?.id, requestIp(req));
  return NextResponse.json({ sessions, currentSessionId: session?.id ?? null },{headers:{"Cache-Control":"private, no-store"}});
}
