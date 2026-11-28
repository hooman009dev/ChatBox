import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest } from "@/lib/auth";
import { respondToLoginAlert } from "@/lib/security-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest, ctx: { params: Promise<{ alertId: string }> }) {
  const routeParams = await ctx.params;
  const user = await getAuthUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const currentSession = await getAuthSessionFromRequest(req);
  try {
    const body = (await req.json().catch(() => ({}))) as {
      action?: "approve" | "deny";
      currentPassword?: string;
      newPassword?: string;
      confirmNewPassword?: string;
    };
    if (body.action !== "deny" && body.action !== "approve") throw new Error("Choose approve or deny.");
    const action = body.action;
    const result = await respondToLoginAlert({
      userId: user.id,
      alertId: routeParams.alertId,
      action,
      secureCurrentPassword: body.currentPassword,
      secureNewPassword: body.newPassword,
      secureConfirmPassword: body.confirmNewPassword,
      currentSessionId: currentSession?.id
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to respond to security alert.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
