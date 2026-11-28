import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest, publicUser } from "@/lib/auth";
import { cancelAccountDeletion, getAccountDeletionState, scheduleAccountDeletion } from "@/lib/account-deletion-service";
import { assertSensitiveSessionUnlocked } from "@/lib/security-service";

export const runtime = "nodejs";

async function refreshedUserResponse(req: NextRequest, userId: string) {
  const refreshed = await getAuthUserFromRequest(req);
  if (!refreshed || refreshed.id !== userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({
    user: publicUser(refreshed),
    deletion: getAccountDeletionState(userId)
  });
}

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { confirm?: string };
    if (body.confirm !== "DELETE") {
      return NextResponse.json({ error: "Type DELETE to confirm account deletion." }, { status: 400 });
    }
    const currentSession = await getAuthSessionFromRequest(req);
    if (!currentSession?.id) {
      return NextResponse.json({ error: "Current session not found." }, { status: 400 });
    }
    assertSensitiveSessionUnlocked({
      userId: me.id,
      currentSessionId: currentSession.id
    });
    scheduleAccountDeletion(me.id);
    return refreshedUserResponse(req, me.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to schedule account deletion.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    cancelAccountDeletion(me.id);
    return refreshedUserResponse(req, me.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to cancel account deletion.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
