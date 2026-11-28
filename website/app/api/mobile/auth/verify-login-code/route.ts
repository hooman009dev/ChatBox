import { NextRequest, NextResponse } from "next/server";
import { createMobileTokensFromSessionToken, getUserBySessionToken, publicUser } from "@/lib/auth";
import { verifyLoginApprovalCode } from "@/lib/login-code-service";
import { mobileAuthPayload } from "@/lib/mobile-auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { challengeToken?: string; code?: string };
    const result = await verifyLoginApprovalCode({
      challengeToken: body.challengeToken ?? "",
      code: body.code ?? ""
    });
    const user = await getUserBySessionToken(result.token);
    if (!user) throw new Error("Verified session was not found.");
    const tokens = await createMobileTokensFromSessionToken(result.token);
    return NextResponse.json(mobileAuthPayload(publicUser(user), tokens));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to verify this login.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

