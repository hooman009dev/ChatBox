import { createReadStream } from "fs";
import { stat } from "fs/promises";
import { basename } from "path";
import { Readable } from "stream";
import { NextRequest, NextResponse } from "next/server";
import { getAppUpdateSetupPath } from "@/lib/app-update-service";
import {nativeRelease} from '@/lib/native-release';
import {GET as currentDownload} from '../../apps/download/[platform]/route';

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest) {
  try {
    const release=await nativeRelease();if(release)return currentDownload(new NextRequest(new URL('/api/apps/download/windows?sha256='+release.files.windows.sha256,_req.url),{headers:_req.headers,signal:_req.signal}),{params:Promise.resolve({platform:'windows'})});
    const setupPath = await getAppUpdateSetupPath();
    if (!setupPath) {
      return NextResponse.json({ error: "No app update is available." }, { status: 404 });
    }
    const info = await stat(setupPath);
    const stream = Readable.toWeb(createReadStream(setupPath)) as ReadableStream;
    return new NextResponse(stream, {
      headers: {
        "Content-Type": "application/vnd.microsoft.portable-executable",
        "Content-Disposition": `attachment; filename="${basename(setupPath)}"`,
        "Content-Length": info.size.toString(),
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cannot download app update.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
