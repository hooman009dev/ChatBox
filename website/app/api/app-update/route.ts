import { NextRequest, NextResponse } from "next/server";
import { getAppUpdateManifest } from "@/lib/app-update-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const platform = (req.nextUrl.searchParams.get("platform") ?? "windows").toLowerCase();
    if (platform !== "windows") {
      return NextResponse.json({ enabled: false });
    }
    const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || req.nextUrl.protocol.replace(":", "");
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
    const manifest = await getAppUpdateManifest(`${proto}://${host}`);
    return NextResponse.json(manifest, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0"
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cannot read app update manifest.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
