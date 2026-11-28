import { NextRequest, NextResponse } from "next/server";
import { clearSessionCookie, revokeSession, SESSION_COOKIE } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  try {
    if (token) {
      await revokeSession(token);
    }
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res, req);
    return res;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to log out.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
