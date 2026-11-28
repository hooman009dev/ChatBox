import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { getGroupDetails, updateGroupProfile } from "@/lib/chat-service";

export const runtime = "nodejs";

type Ctx = {
  params: Promise<{
    chatId: string;
  }>;
};

function statusFromMessage(message: string) {
  if (message === "Chat not found.") return 404;
  if (message === "Access denied.") return 403;
  return 400;
}

export async function GET(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const group = await getGroupDetails({ userId: me.id, chatId: routeParams.chatId });
    return NextResponse.json({ group });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load group details.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}

export async function PATCH(req: NextRequest, ctx: Ctx) {
  const routeParams = await ctx.params;
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let title: string | undefined;
    let removeAvatar = false;
    let avatarFile: File | null = null;
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const rawTitle = form.get("title");
      if (typeof rawTitle === "string") {
        title = rawTitle;
      }
      removeAvatar = form.get("removeAvatar") === "1";
      const rawFile = form.get("avatar");
      avatarFile = rawFile instanceof File ? rawFile : null;
    } else {
      const body = (await req.json().catch(() => ({}))) as {
        title?: string;
        removeAvatar?: boolean;
      };
      if (typeof body.title === "string") {
        title = body.title;
      }
      removeAvatar = Boolean(body.removeAvatar);
    }

    const group = await updateGroupProfile({
      requesterUserId: me.id,
      chatId: routeParams.chatId,
      title,
      avatarFile,
      removeAvatar
    });
    return NextResponse.json({ group });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update group.";
    return NextResponse.json({ error: message }, { status: statusFromMessage(message) });
  }
}
