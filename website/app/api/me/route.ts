import {loginTheme} from '@/lib/login-theme';
import {delegatedSession} from '@/lib/admin-delegation';
import {privateIdentity,authPolicy} from '@/lib/identity-store';
import {hasChatModeration} from '@/lib/support-service';
import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest, publicUser } from "@/lib/auth";
import { getDbConnection } from "@/lib/db";
import { removeProfileAvatar, updateProfile, uploadProfileAvatar } from "@/lib/chat-service";
import type { NewLoginVerificationMode, PrivacySettings } from "@/lib/types";
import { sessionCapabilities } from "@/lib/session-authority";
import { assertSensitiveSessionUnlocked } from "@/lib/security-service";
import { initialAppearance } from "@/lib/initial-appearance";
import { themeAvatarUrl } from "@/lib/theme-avatars";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const session=await getAuthSessionFromRequest(req);
  const access=session?sessionCapabilities(getDbConnection(),user.id,session.id):undefined;
  const appearance = initialAppearance(user.id, req.nextUrl.searchParams.get("initialTheme") ?? undefined);
  const themeSession=session?loginTheme(user.id,session.id,appearance.initialTheme):undefined;
  if (!user.profileLinkToken) {
    const updated = await updateProfile({ userId: user.id });
    return NextResponse.json({ user: { ...updated, initialTheme: appearance.initialTheme,themeSession,sessionCapabilities:access,chatModeration:hasChatModeration(user.id),identity:{...privateIdentity(user.id),...(session&&delegatedSession(session.id)?{requiresEmail:false,adminDelegated:true}:{})} } });
  }
  return NextResponse.json({ user: { ...publicUser({ ...user, avatarUrl: appearance.avatarUrl }), initialTheme: appearance.initialTheme,themeSession,sessionCapabilities:access,chatModeration:hasChatModeration(user.id),identity:{...privateIdentity(user.id),...(session&&delegatedSession(session.id)?{requiresEmail:false,adminDelegated:true}:{})} } });
}

export async function PATCH(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const currentSession = await getAuthSessionFromRequest(req);
  const sessionApproved = currentSession ? Boolean(getDbConnection().prepare("SELECT 1 FROM sessions WHERE id = ? AND user_id = ? AND verified_state = 'approved'").get(currentSession.id, user.id)) : false;

  try {
    const body = (await req.json().catch(() => ({}))) as {
      displayName?: string;
      bio?: string;
      username?: string;
      discoverableByLinkOnly?: boolean;
      presenceMode?: "online" | "busy" | "away" | "offline";
      privacySettings?: Partial<PrivacySettings>;
      newLoginVerificationMode?: NewLoginVerificationMode;
      regenerateProfileLink?: boolean;
      themeAvatar?: string;
    };
    const nextPrivacySettings: Partial<PrivacySettings> | undefined = body.privacySettings
      ? { ...body.privacySettings }
      : (body.newLoginVerificationMode ? { newLoginVerificationMode: body.newLoginVerificationMode } : undefined);
    if (body.newLoginVerificationMode && nextPrivacySettings) {
      nextPrivacySettings.newLoginVerificationMode = body.newLoginVerificationMode;
    }
    if ((nextPrivacySettings || body.discoverableByLinkOnly !== undefined || body.regenerateProfileLink) && !sessionApproved) {
      throw new Error("Verify this device before changing account security settings.");
    }

    if(nextPrivacySettings || body.discoverableByLinkOnly!==undefined || body.regenerateProfileLink){
      if(!currentSession)throw new Error("Current session not found.");
      assertSensitiveSessionUnlocked({userId:user.id,currentSessionId:currentSession.id});
    }
    const avatarUrl = body.themeAvatar !== undefined ? themeAvatarUrl(body.themeAvatar) : undefined;
    if (avatarUrl) initialAppearance(user.id);
    const updated = await updateProfile({
      userId: user.id,
      avatarUrl,
      displayName: typeof body.displayName === "string" ? body.displayName : undefined,
      bio: typeof body.bio === "string" ? body.bio : undefined,
      username: typeof body.username === "string" ? body.username : undefined,
      discoverableByLinkOnly: typeof body.discoverableByLinkOnly === "boolean" ? body.discoverableByLinkOnly : undefined,
      presenceMode: typeof body.presenceMode === "string" ? body.presenceMode : undefined,
      privacySettings: nextPrivacySettings,
      regenerateProfileLink: typeof body.regenerateProfileLink === "boolean" ? body.regenerateProfileLink : undefined
    });

    return NextResponse.json({ user: {...updated,identity:privateIdentity(user.id)} });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update profile.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await req.formData();
    const raw = form.get("avatar");
    const file = raw instanceof File ? raw : null;
    if (!file) {
      return NextResponse.json({ error: "Missing avatar file." }, { status: 400 });
    }
    initialAppearance(user.id);
    const updated = await uploadProfileAvatar({ userId: user.id, file });
    return NextResponse.json({ user: {...updated,identity:privateIdentity(user.id)} });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to upload avatar.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const user = await getAuthUserFromRequest(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    initialAppearance(user.id);
    const updated = await removeProfileAvatar(user.id);
    return NextResponse.json({ user: {...updated,identity:privateIdentity(user.id)} });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove avatar.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
