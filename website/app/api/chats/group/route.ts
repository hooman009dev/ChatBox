import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { createGroupChat } from "@/lib/chat-service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const me = await getAuthUserFromRequest(req);
  if (!me) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let body: { title?: string; members?: string[] };
    let avatar: File | undefined;
    if (req.headers.get("content-type")?.includes("multipart/form-data")) {
      const form = await req.formData();
      body = {title:String(form.get("title") ?? ""),members:JSON.parse(String(form.get("members") ?? "[]"))};
      const photo = form.get("avatar");
      if (photo instanceof File) avatar = photo;
    } else {
      body = await req.json();
    }
    if (!body || typeof body !== "object" || Array.isArray(body) || (body.title !== undefined && typeof body.title !== "string")) {
      return NextResponse.json({ error: "Invalid group title." }, { status: 400 });
    }
    if (body.members !== undefined && (!Array.isArray(body.members) || !body.members.every(name => typeof name === "string"))) {
      return NextResponse.json({error:"Invalid group members."},{status:400});
    }
    const chatId = await createGroupChat(me.id, body.title ?? "", body.members ?? [], avatar);
    return NextResponse.json({ chatId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to create group.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
