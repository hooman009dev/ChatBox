import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { createChannelChat } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as {
      title?: string;
      channelId?: string;
      isPrivate?: boolean;
      showAdminNames?: boolean;
      allowMemberMessages?: boolean;
      allowMemberReactions?: boolean;
      allowMemberLinkCopy?: boolean;
    };
    const chatId = await createChannelChat(me.id, body.title ?? "", {
      channelId: body.channelId,
      isPrivate: body.isPrivate,
      showAdminNames: body.showAdminNames,
      allowMemberMessages: body.allowMemberMessages,
      allowMemberReactions: body.allowMemberReactions,
      allowMemberLinkCopy: body.allowMemberLinkCopy
    });
    return NextResponse.json({ chatId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create channel.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
