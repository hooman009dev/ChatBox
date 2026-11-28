import {userFeatures} from '@/lib/user-features';
import { promises as fs } from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { canViewerAccessProfile } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    userId: string;
  }>;
};

function mimeFromExt(fileName: string) {
  const ext = path.extname(fileName).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".avif") return "image/avif";
  return "application/octet-stream";
}

function etagMatches(headerValue: string | null, currentEtag: string): boolean {
  if (!headerValue) return false;
  if (headerValue.trim() === "*") return true;
  const current = currentEtag.replace(/^W\//, "");
  return headerValue
    .split(",")
    .map((token) => token.trim().replace(/^W\//, ""))
    .some((token) => token === current);
}

function modifiedSinceMatches(headerValue: string | null, lastModified: string): boolean {
  if (!headerValue) return false;
  const since = Date.parse(headerValue);
  const last = Date.parse(lastModified);
  if (!Number.isFinite(since) || !Number.isFinite(last)) return false;
  return since >= last;
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await readDb();
  const user = db.users.find((u) => u.id === routeParams.userId);
  if (!user || !user.avatarUrl || !user.avatarUrl.startsWith("/uploads/avatars/")) {
    return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
  }
  if(userFeatures(user.id).profileLocked)return NextResponse.json({error:'Avatar not found.'},{status:404});
  const canViewAvatar = await canViewerAccessProfile(user.id, me.id);
  if (!canViewAvatar && user.id !== me.id) {
    return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
  }

  const fileName = path.basename(user.avatarUrl);
  const filePath = path.join(process.cwd(), "public", "uploads", "avatars", fileName);

  try {
    const stat = await fs.stat(filePath);
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const lastModified = stat.mtime.toUTCString();
    const headers = {
      "Content-Type": mimeFromExt(fileName),
      "Cache-Control": "private, max-age=31536000, immutable",
      ETag: etag,
      "Last-Modified": lastModified
    };
    if (
      etagMatches(req.headers.get("if-none-match"), etag) ||
      modifiedSinceMatches(req.headers.get("if-modified-since"), lastModified)
    ) {
      return new NextResponse(null, { status: 304, headers });
    }
    const file = await fs.readFile(filePath);
    const bytes = new Uint8Array(file);
    return new NextResponse(bytes, {
      headers
    });
  } catch {
    return NextResponse.json({ error: "Avatar not found." }, { status: 404 });
  }
}
