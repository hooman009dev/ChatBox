import { NextRequest, NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth";
import { verifyLoginApprovalCode } from "@/lib/login-code-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { challengeToken?: string; code?: string };
    const result = await verifyLoginApprovalCode({
      challengeToken: body.challengeToken ?? "",
      code: body.code ?? ""
    });
    const res = NextResponse.json({ ok: true });
    setSessionCookie(res, result.token, req);
    return res;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to verify this login.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
