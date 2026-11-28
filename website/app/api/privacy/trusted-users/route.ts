import {assertSensitiveSessionUnlocked} from "@/lib/security-service";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest, publicUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { updateProfile } from "@/lib/chat-service";
import type { StoredUser } from "@/lib/types";

export const runtime = "nodejs";

function selectedTrustedIds(user: StoredUser) {
  return Array.from(
    new Set([
      ...(user.privacySettings?.onlineStatusSelectedUserIds ?? []),
      ...(user.privacySettings?.profileVisibilitySelectedUserIds ?? [])
    ].filter(Boolean))
  );
}

async function listTrustedUsers(ids: string[]) {
  if (!ids.length) return [];
  const db = await readDb();
  const idSet = new Set(ids);
  const byId = new Map(
    db.users
      .filter((user) => idSet.has(user.id))
      .map((user) => [user.id, publicUser(user)])
  );
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

function cleanUsername(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

function extractProfileLinkToken(value: string) {
  return value.match(/(?:^|\/u\/|chatbox:\/\/user\/)(cbx_[a-z0-9]+)/i)?.[1]?.toLowerCase() ?? "";
}

async function resolveTrustedUser(query: string) {
  const raw = query.trim();
  if (!raw) return null;
  const db = await readDb();
  const token = extractProfileLinkToken(raw);
  if (token) {
    return db.users.find((user) => (user.profileLinkToken ?? "").toLowerCase() === token) ?? null;
  }
  const username = cleanUsername(raw);
  if (!/^[a-z0-9_]{2,32}$/.test(username)) return null;
  return db.users.find((user) => user.usernameLower === username) ?? null;
}

async function responseFor(userId: string) {
  const db = await readDb();
  const row = db.users.find((user) => user.id === userId);
  if (!row) return NextResponse.json({ error: "User not found." }, { status: 404 });
  const user = publicUser(row);
  const ids = selectedTrustedIds(row);
  return NextResponse.json({ user, users: await listTrustedUsers(ids) });
}

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ users: await listTrustedUsers(selectedTrustedIds(me)) });
}

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const session=await getAuthSessionFromRequest(req);if(!session)throw new Error("Current session not found.");
    assertSensitiveSessionUnlocked({userId:me.id,currentSessionId:session.id});
    const body = (await req.json().catch(() => ({}))) as { query?: string; username?: string };
    const target = await resolveTrustedUser(body.query ?? body.username ?? "");
    if (!target) throw new Error("User not found.");
    if (target.id === me.id) throw new Error("You cannot add yourself.");
    const ids = selectedTrustedIds(me);
    const nextIds = ids.includes(target.id) ? ids : [...ids, target.id];
    await updateProfile({
      userId: me.id,
      privacySettings: {
        onlineStatusSelectedUserIds: nextIds,
        profileVisibilitySelectedUserIds: nextIds
      }
    });
    return responseFor(me.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add trusted user.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const session=await getAuthSessionFromRequest(req);if(!session)throw new Error("Current session not found.");
    assertSensitiveSessionUnlocked({userId:me.id,currentSessionId:session.id});
    const body = (await req.json().catch(() => ({}))) as { userId?: string; username?: string };
    let targetId = body.userId?.trim() ?? "";
    if (!targetId && body.username) {
      const target = await resolveTrustedUser(body.username);
      targetId = target?.id ?? "";
    }
    if (!targetId) throw new Error("Missing trusted user.");
    const nextIds = selectedTrustedIds(me).filter((id) => id !== targetId);
    await updateProfile({
      userId: me.id,
      privacySettings: {
        onlineStatusSelectedUserIds: nextIds,
        profileVisibilitySelectedUserIds: nextIds
      }
    });
    return responseFor(me.id);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to remove trusted user.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
