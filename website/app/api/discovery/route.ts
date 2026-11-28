import { NextRequest, NextResponse } from "next/server";
import { getAuthUserFromRequest } from "@/lib/auth";
import { discoverySuggestions } from "@/lib/chat-service";
export const runtime = "nodejs";
export async function GET(request: NextRequest) {
  const user = await getAuthUserFromRequest(request);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await discoverySuggestions(user.id, request.nextUrl.searchParams.get("all") === "1" ? Number.MAX_SAFE_INTEGER : 12), { headers: { "Cache-Control": "private, no-store" } });
}
