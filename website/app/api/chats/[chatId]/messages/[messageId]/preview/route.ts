import { createReadStream } from "fs";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getMessagePreviewForUser } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
    messageId: string;
  }>;
};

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

  try {
    const preview = await getMessagePreviewForUser({
      userId: me.id,
      chatId: routeParams.chatId,
      messageId: routeParams.messageId
    });

    const headers = {
      "Content-Type": preview.mimeType,
      "Content-Length": String(preview.contentLength),
      "Cache-Control": "private, max-age=31536000, immutable",
      ETag: preview.etag,
      "Last-Modified": preview.lastModified
    };

    if (
      etagMatches(req.headers.get("if-none-match"), preview.etag) ||
      modifiedSinceMatches(req.headers.get("if-modified-since"), preview.lastModified)
    ) {
      return new NextResponse(null, { status: 304, headers });
    }

    const stream = Readable.toWeb(createReadStream(preview.filePath)) as ReadableStream;
    return new NextResponse(stream, {
      status: 200,
      headers
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Preview not found.";
    const status = message === "Preview temporarily busy." ? 503 : message === "Access denied." ? 403 : message === "Chat not found." ? 404 : message === "Preview not found." ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
