import { NextRequest, NextResponse } from "next/server";
import { refreshMobileTokens } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { refreshToken?: string };
    const tokens = await refreshMobileTokens(body.refreshToken ?? "");
    return NextResponse.json({
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessExpiresAt: tokens.accessExpiresAt,
      refreshExpiresAt: tokens.refreshExpiresAt,
      sessionId: tokens.sessionId
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to refresh session.";
    return NextResponse.json({ error: message }, { status: 401 });
  }
}

