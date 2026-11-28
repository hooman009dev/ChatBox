import {sameOrigin} from '@/lib/admin-http';
import { NextRequest, NextResponse } from "next/server";
import { getAuthSessionFromRequest, getAuthUserFromRequest } from "@/lib/auth";
import { revokeSessionById } from "@/lib/security-service";
import {getDbConnection} from '@/lib/db';
import {reportCompromisedSession} from '@/lib/device-ban-service';

export const runtime = "nodejs";

export async function POST(req: NextRequest, ctx: { params: Promise<{ sessionId: string }> }) {
  const routeParams = await ctx.params;
  const user = await getAuthUserFromRequest(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const currentSession = await getAuthSessionFromRequest(req);
  if (!currentSession?.id) return NextResponse.json({ error: "Current session not found." }, { status: 400 });
  try {
    sameOrigin(req);
    const body=await req.json().catch(()=>({}));
    if(body.reportDevice===true){
      if(routeParams.sessionId===currentSession.id)return NextResponse.json({error:'نمی‌تونی نشست فعلی را از این پنجره گزارش کنی.'},{status:400});
      const db=getDbConnection();
      reportCompromisedSession(db,user.id,routeParams.sessionId,currentSession.id);
      return NextResponse.json({ok:true,reported:true});
    }
    await revokeSessionById({
      userId: user.id,
      currentSessionId: currentSession.id,
      targetSessionId: routeParams.sessionId
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to revoke session.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
