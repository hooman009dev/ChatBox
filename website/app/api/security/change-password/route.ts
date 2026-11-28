import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest } from "@/lib/auth";
import { changePasswordSecure } from "@/lib/security-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const currentSession = await getAuthSessionFromRequest(req);
  if (!currentSession?.id) return NextResponse.json({ error: "Current session not found." }, { status: 400 });
  try {
    const body = (await req.json().catch(() => ({}))) as {
      currentPassword?: string;
      newPassword?: string;
      confirmNewPassword?: string;
    };
    await changePasswordSecure({
      userId: user.id,
      currentSessionId: currentSession.id,
      currentPassword: body.currentPassword ?? "",
      newPassword: body.newPassword ?? "",
      confirmPassword: body.confirmNewPassword ?? ""
    });
    return NextResponse.json({ ok: true, message: "Your password has been updated successfully." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to change password.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
