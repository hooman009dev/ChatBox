import {ensureAdminSupport} from '@/lib/admin-support';
import {archivedConversations,canAccessArchive} from '@/lib/conversation-privacy';
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getAuthUserFromRequest,getAuthSessionFromRequest } from "@/lib/auth";
import { listChatsForUser } from "@/lib/chat-service";

export const runtime = "nodejs";

function makeWeakEtag(value: string): string {
  const hash = createHash("sha1").update(value).digest("hex");
  return `W/"${hash}"`;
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

export async function GET(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await ensureAdminSupport(me.id);
  const archived=new Set(archivedConversations(me.id));
  const session=await getAuthSessionFromRequest(req);
  const archiveAccess=Boolean(session&&canAccessArchive(me.id,session.id));
  const chats = (await listChatsForUser(me.id)).filter(chat=>archiveAccess||!archived.has(chat.id)).map(chat=>({...chat,archived:archived.has(chat.id)}));
  const etag = makeWeakEtag(JSON.stringify(chats));
  const headers = {
    "Cache-Control": "private, no-cache, max-age=0, must-revalidate",
    ETag: etag
  };
  if (etagMatches(req.headers.get("if-none-match"), etag)) {
    return new NextResponse(null, { status: 304, headers });
  }
  return NextResponse.json({ chats }, { headers });
}
