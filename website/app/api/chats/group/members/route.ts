import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { addMembersToGroupChat } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      chatId?: string;
      members?: string[];
    };
    if (!body.chatId) {
      return NextResponse.json({ error: "Missing group id." }, { status: 400 });
    }
    const result=await addMembersToGroupChat({
      requesterUserId: me.id,
      chatId: body.chatId,
      memberUsernames: body.members ?? []
    });
    return NextResponse.json({ ok: true,...result });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add members.";
    const status = message === "Chat not found." ? 404 : message === "Access denied." ? 403 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
