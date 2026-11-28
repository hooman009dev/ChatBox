import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest } from "@/lib/auth";
import { getLoginAlerts } from "@/lib/security-service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const currentSession = await getAuthSessionFromRequest(req);
  const alerts = await getLoginAlerts(user.id, currentSession?.id);
  return NextResponse.json({ alerts });
}
