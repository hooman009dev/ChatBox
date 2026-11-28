import {assertCallAccess,rateCall} from '@/lib/call-extras';
import {sameOrigin} from '@/lib/admin-http';
import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import {
  callHistoryForUser, markCallConnected, deleteCallHistoryForUser, touchCallPresence,
  addGroupCallSignal,
  addCallCandidate,
  answerCall,
  endCall,
  getLatestCallForUser,
  startGroupCall,
  startCallOffer
} from "@/lib/chat-service";

export const runtime = "nodejs";

function sanitizeSdp(raw: string): string {
  const normalized = raw
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n");
  const lines = normalized
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  return `${lines.join("\r\n")}\r\n`;
}

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

export async function GET(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const call = await getLatestCallForUser(me.id, routeParams.chatId);
    return NextResponse.json({ call, history:callHistoryForUser(me.id,routeParams.chatId) },{headers:{"Cache-Control":"private, no-store"}});
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load call.";
    const status = message === "Chat not found." ? 404 : message === "Access denied." ? 403 : 400;
    return NextResponse.json({ error: message, ...(message==='Call busy.'?{code:'CALL_BUSY'}:{}) }, { status });
  }
}

export async function POST(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let action='parse';
  try {
    const body = (await req.json().catch(() => ({}))) as {
      callIds?:string[];rating?:number;action?: string;
      callId?: string;
      sdp?: string;
      offerSignalId?: string;
      candidate?: string;
      mediaIntent?: "audio" | "video";
      toUserId?: string;
      signalType?: "offer" | "answer" | "candidate" | "leave";
      payload?: string;
    };

    action=['heartbeat','hide-history','connected','offer','answer','candidate','end','rate','group-start','group-signal'].includes(body.action||'')?body.action!:'invalid';
    sameOrigin(req);
    if(body.action==='rate'){rateCall(me.id,routeParams.chatId,String(body.callId||''),body.rating);return NextResponse.json({ok:true});}
    if(body.action==='hide-history'){deleteCallHistoryForUser(me.id,routeParams.chatId,body.callIds??[]);return NextResponse.json({ok:true});}
    if(body.action!=='end')assertCallAccess(me.id,routeParams.chatId);
    if(body.action==='heartbeat'){touchCallPresence(me.id,routeParams.chatId,String(body.callId||''));return NextResponse.json({ok:true});}
    if(body.action==='connected'){await markCallConnected(me.id,routeParams.chatId,String(body.callId||''));return NextResponse.json({ok:true});}
    if (body.action === "group-start") {
      const call = await startGroupCall({ userId: me.id, chatId: routeParams.chatId });
      return NextResponse.json({ call });
    }

    if (body.action === "group-signal") {
      if (!body.callId || !body.toUserId || !body.signalType) {
        return NextResponse.json({ error: "Missing group signal payload." }, { status: 400 });
      }
      const call = await addGroupCallSignal({
        userId: me.id,
        chatId: routeParams.chatId,
        callId: body.callId,
        toUserId: body.toUserId,
        signalType: body.signalType,
        payload: body.signalType === "offer" || body.signalType === "answer"
          ? sanitizeSdp(body.payload ?? "")
          : (body.payload ?? "")
      });
      return NextResponse.json({ call });
    }

    if (body.action === "offer") {
      if (!body.sdp) return NextResponse.json({ error: "Missing offer SDP." }, { status: 400 });
      const call = await startCallOffer({
        userId: me.id,
        chatId: routeParams.chatId,
        callId: body.callId,
        offerSdp: sanitizeSdp(body.sdp),
        mediaIntent: body.mediaIntent
      });
      return NextResponse.json({ call });
    }

    if (body.action === "answer") {
      if (!body.callId || !body.sdp) return NextResponse.json({ error: "Missing answer payload." }, { status: 400 });
      const call = await answerCall({ userId: me.id, chatId: routeParams.chatId, callId: body.callId, answerSdp: sanitizeSdp(body.sdp),offerSignalId:typeof body.offerSignalId==='string'?body.offerSignalId:undefined });
      return NextResponse.json({ call });
    }

    if (body.action === "candidate") {
      if (!body.callId || !body.candidate) return NextResponse.json({ error: "Missing ICE candidate." }, { status: 400 });
      const call = await addCallCandidate({ userId: me.id, chatId: routeParams.chatId, callId: body.callId, candidate: body.candidate });
      return NextResponse.json({ call });
    }

    if (body.action === "end") {
      if (!body.callId) return NextResponse.json({ error: "Missing call id." }, { status: 400 });
      const call = await endCall({ userId: me.id, chatId: routeParams.chatId, callId: body.callId });
      return NextResponse.json({ call });
    }

    return NextResponse.json({ error: "Invalid call action." }, { status: 400 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update call.";
    const status = message === 'Call busy.' ? 409 : message === "Chat not found." || message === "Call not found." ? 404 : message === "Access denied." ? 403 : 400;
    // No SDP, credentials, media, account IDs or candidate addresses in server logs.
    return NextResponse.json({ error: message, ...(message==='Call busy.'?{code:'CALL_BUSY'}:{}) }, { status });
  }
}