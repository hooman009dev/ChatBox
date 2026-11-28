import {NextRequest, NextResponse} from "next/server";
import {getAuthUserFromRequest} from "@/lib/auth";
import {readGroupAvatar} from "@/lib/chat-service";

export const runtime = "nodejs";

export async function GET(request: NextRequest, context: {params: Promise<{chatId: string}>}) {
  const user = await getAuthUserFromRequest(request);
  if (!user) return new NextResponse(null, {status: 401});
  try {
    const {chatId} = await context.params;
    const image = await readGroupAvatar(user.id, chatId);
    return new NextResponse(new Uint8Array(image.bytes), {headers: {
      "Content-Type": image.mime,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff"
    }});
  } catch {
    return new NextResponse(null, {status: 404});
  }
}
