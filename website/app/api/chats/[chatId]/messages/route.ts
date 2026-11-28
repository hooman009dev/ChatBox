import {withUploadedFile} from "@/lib/resumable-upload";
import {withPreparedVideoUpload} from "@/lib/prepared-video";
import { jsonProcessingStream } from "@/lib/json-processing-stream";
import { NextRequest, NextResponse } from "next/server";
import { createHash } from "crypto";
import { getAuthUserFromRequest } from "@/lib/auth";
import { createMessage, listMessagesForChat,callHistoryForUser } from "@/lib/chat-service";
import type { MessagePageInfo,CallHistoryItem } from "@/lib/types";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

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

function parseWaveformField(value: string): number[] | undefined {
  if (!value.trim()) return undefined;
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return undefined;
    const waveform = parsed
      .map((item) => Number(item))
      .filter((item) => Number.isFinite(item))
      .map((item) => Math.max(0.04, Math.min(1, item)))
      .slice(0, 96);
    return waveform.length ? waveform : undefined;
  } catch {
    return undefined;
  }
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const limitRaw = req.nextUrl.searchParams.get("limit");
    const before = req.nextUrl.searchParams.get("before") ?? undefined;
    const after = req.nextUrl.searchParams.get("after") ?? undefined;
    const around = req.nextUrl.searchParams.get("around") ?? undefined;
    const markSeen = req.nextUrl.searchParams.get("markSeen") !== "0";
    const limit = limitRaw ? Number(limitRaw) : undefined;

    const { messages, pageInfo } = await listMessagesForChat(me.id, routeParams.chatId, {
      limit: Number.isFinite(limit) ? limit : undefined,
      before,
      after,
      around,
      markSeen
    });
    const responseBody: { messages: typeof messages; pageInfo: MessagePageInfo;history:CallHistoryItem[] } = { messages, pageInfo,history:callHistoryForUser(me.id,routeParams.chatId) };
    const etag = makeWeakEtag(JSON.stringify(responseBody));
    const headers = {
      "Cache-Control": "private, no-cache, max-age=0, must-revalidate",
      ETag: etag
    };
    if (etagMatches(req.headers.get("if-none-match"), etag)) {
      return new NextResponse(null, { status: 304, headers });
    }
    return NextResponse.json(responseBody, { headers });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load messages.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const form = await req.formData();
    const text = (form.get("text") as string | null) ?? "";
    const rawFile = form.get("file");
    const preparedToken = form.get("preparedMediaToken");
    const uploadToken = form.get("resumableUploadToken");
    const file = rawFile instanceof File ? rawFile : undefined;
    const voice = form.get("voice") === "1";
    const forceFile = form.get("forceFile") === "1";
    const durationSecRaw = (form.get("durationSec") as string | null) ?? "";
    const durationSec = durationSecRaw ? Number(durationSecRaw) : undefined;
    const waveform = parseWaveformField((form.get("waveform") as string | null) ?? "");

    const sendFile = (file?: File, assertTransferActive?: () => Promise<void>) => createMessage({
      assertTransferActive,
      senderId: me.id,
      albumId: typeof form.get("albumId") === "string" ? String(form.get("albumId")) : undefined,
      albumIndex: form.has("albumIndex") ? Number(form.get("albumIndex")) : undefined,
      clientMessageId: typeof form.get("clientMessageId") === "string" ? String(form.get("clientMessageId")) : undefined,
      chatId: routeParams.chatId,
      replyToMessageId: typeof form.get("replyToMessageId")==="string"?String(form.get("replyToMessageId")):undefined,
      text,
      file,
      isVoice: voice,
      forceFile,
      originalQuality: Boolean(preparedToken) || form.get("originalQuality") === "1",
      durationSec: Number.isFinite(durationSec) ? durationSec : undefined,
      waveform
    });
    const send = () => typeof preparedToken === "string" && preparedToken ? withPreparedVideoUpload(me.id,preparedToken,sendFile) : typeof uploadToken === "string" && uploadToken ? withUploadedFile(me.id,uploadToken,sendFile) : sendFile(file);
    if (uploadToken) return jsonProcessingStream(async () => ({message:await send()}));
    // Only the website opts in; other API clients keep normal HTTP error codes.
    if (form.get("streamProcessing") === "1" && !preparedToken && file?.type.startsWith("video/") && !forceFile && form.get("originalQuality") !== "1") {
      return jsonProcessingStream(async () => ({message:await send()}));
    }
    return NextResponse.json({ message:await send() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to send message.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
