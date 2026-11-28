import { NextRequest, NextResponse } from "next/server";
import { revokeMobileAccessToken, revokeMobileRefreshToken } from "@/lib/auth";

export const runtime = "nodejs";

function bearerToken(req: NextRequest) {
  const header = req.headers.get("authorization") ?? "";
  return /^Bearer\s+(.+)$/i.exec(header.trim())?.[1]?.trim() ?? "";
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { refreshToken?: string };
    if (body.refreshToken) {
      await revokeMobileRefreshToken(body.refreshToken);
    } else {
      await revokeMobileAccessToken(bearerToken(req));
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to log out.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
