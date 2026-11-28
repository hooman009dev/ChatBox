import {startEmailRegistration} from '@/lib/identity-flows';
import {challengeResponse,requireSameOrigin} from '@/lib/identity-http';
import {deviceContextForRequest,setDeviceCookie,bindDeviceSession,DeviceBanError,type DeviceContext} from '@/lib/device-ban-service';
import { NextRequest, NextResponse } from "next/server";
import { registerAccount } from "@/lib/chat-service";
import { setSessionCookie } from "@/lib/auth";
import { browserFromUserAgent, deviceNameFromUserAgent, requestIp } from "@/lib/request-meta";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let device:DeviceContext|undefined;
  const deviceResponse=(body:unknown,init?:ResponseInit)=>{const response=NextResponse.json(body,init);setDeviceCookie(response,device,req);return response;};
  try {
    const body = (await req.json()) as {
      deviceSignals?:unknown;
      email?: string;
      username?: string;
      password?: string;
      displayName?: string;
      previousInitialTheme?: string;
    };
    requireSameOrigin(req);
    const started=await startEmailRegistration(req,body);
    device=started.device;
    return challengeResponse(started.result,req,device);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration failed.";
    return deviceResponse({ error: message }, { status: error instanceof DeviceBanError?403:400 });
  }
}
