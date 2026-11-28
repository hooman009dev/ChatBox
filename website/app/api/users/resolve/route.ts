import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest, publicUser } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { canViewerAccessProfile } from "@/lib/chat-service";

export const runtime = "nodejs";

const EXACT_USERNAME_RE = /^[a-z0-9_]{5,32}$/;
const MAX_RESOLVE_USERS = 24;

function normalizeUsername(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const raw = [
    req.nextUrl.searchParams.get("username") ?? "",
    req.nextUrl.searchParams.get("usernames") ?? ""
  ]
    .join(",")
    .split(",")
    .map(normalizeUsername)
    .filter((username, index, usernames) => {
      return (
        EXACT_USERNAME_RE.test(username) &&
        usernames.indexOf(username) === index
      );
    })
    .slice(0, MAX_RESOLVE_USERS);

  if (!raw.length) {
    return NextResponse.json({ users: [] });
  }

  const wanted = new Set(raw);
  const db = await readDb();
  const users = [];
  for (const user of db.users) {
    if (!wanted.has(user.usernameLower)) continue;
    if (user.id !== me.id && user.discoverableByLinkOnly) continue;
    if (user.id !== me.id && !(await canViewerAccessProfile(user.id, me.id))) {
      continue;
    }
    users.push(publicUser(user));
  }

  return NextResponse.json({ users });
}
