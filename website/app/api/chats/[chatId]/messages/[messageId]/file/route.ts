import { createReadStream } from "fs";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getMessageMediaForUser } from "@/lib/chat-service";
import { isMusicAttachment } from "@/lib/music-attachment";
import { musicCover } from "@/lib/music-cover";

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
    const media = await getMessageMediaForUser({
      userId: me.id,
      chatId: routeParams.chatId,
      messageId: routeParams.messageId
    });
    if (req.nextUrl.searchParams.get("cover") === "1") {
      if (!isMusicAttachment(media)) return new NextResponse(null,{status:404});
      const cover = await musicCover(media.filePath,media.etag);
      const headers = {"Cache-Control":"private, max-age=3600","X-Content-Type-Options":"nosniff"};
      return cover
        ? new NextResponse(new Uint8Array(cover),{headers:{...headers,"Content-Type":"image/jpeg"}})
        : new NextResponse(null,{status:404,headers});
    }

    let range = req.headers.get("range");
    const ifRange=req.headers.get("if-range");
    if(range&&ifRange&&ifRange!==media.etag&&!(Number.isFinite(Date.parse(ifRange))&&Date.parse(ifRange)>=Date.parse(media.lastModified)))range=null;
    const baseHeaders = {
      "Content-Type": media.mimeType,
      "Content-Disposition": req.nextUrl.searchParams.get("download")==="1"?media.contentDisposition.replace(/^inline/i,"attachment"):media.contentDisposition,
      "Cache-Control": "private, max-age=31536000, immutable",
      "Accept-Ranges": "bytes",
      ETag: media.etag,
      "Last-Modified": media.lastModified
    };

    if (
      !range &&
      (
        etagMatches(req.headers.get("if-none-match"), media.etag) ||
        modifiedSinceMatches(req.headers.get("if-modified-since"), media.lastModified)
      )
    ) {
      return new NextResponse(null, { status: 304, headers: baseHeaders });
    }

    if (!range) {
      const stream = req.method==='HEAD'?null:Readable.toWeb(createReadStream(media.filePath)) as ReadableStream;
      return new NextResponse(stream, {
        status: 200,
        headers: {
          ...baseHeaders,
          "Content-Length": String(media.contentLength)
        }
      });
    }

    const parsed = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!parsed || (!parsed[1] && !parsed[2])) {
      return NextResponse.json({ error: "Invalid range header." }, { status: 416 });
    }
    const startRaw = parsed[1] ? Number(parsed[1]) : Math.max(0,media.contentLength-Number(parsed[2]));
    const endRaw = parsed[1] && parsed[2] ? Number(parsed[2]) : media.contentLength - 1;
    const start = Number.isFinite(startRaw) ? Math.max(0, startRaw) : 0;
    const end = Number.isFinite(endRaw) ? Math.min(media.contentLength - 1, endRaw) : media.contentLength - 1;
    if (start > end || start >= media.contentLength) {
      return new NextResponse(null, {
        status: 416,
        headers: {
          "Content-Range": `bytes */${media.contentLength}`
        }
      });
    }

    const chunkLength = end - start + 1;
    const stream = req.method==='HEAD'?null:Readable.toWeb(createReadStream(media.filePath, { start, end })) as ReadableStream;
    return new NextResponse(stream, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Length": String(chunkLength),
        "Content-Range": `bytes ${start}-${end}/${media.contentLength}`
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "File not found.";
    const status = message === "Access denied." ? 403 : message === "Chat not found." ? 404 : message === "File not found." ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}

export const HEAD=GET;
