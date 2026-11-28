import { NextRequest, NextResponse } from "next/server";
import { LoginApprovalRateLimitError, resendLoginApprovalCode } from "@/lib/login-code-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { challengeToken?: string };
    const result = await resendLoginApprovalCode({
      challengeToken: body.challengeToken ?? ""
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to resend the approval code.";
    const status = error instanceof LoginApprovalRateLimitError ? 429 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
