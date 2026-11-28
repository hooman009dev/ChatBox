import {assertTermsAccepted} from '@/lib/terms-service';
import {startEmailRegistration} from '@/lib/identity-flows';
import {nativeIdentityResponse,nativeIdentityV2} from '@/lib/native-identity';
import {deviceContextForRequest,setDeviceCookie,DeviceBanError,type DeviceContext} from '@/lib/device-ban-service';
import { NextRequest, NextResponse } from "next/server";
import { createMobileTokensFromSessionToken } from "@/lib/auth";
import { registerAccount } from "@/lib/chat-service";
import { getNativeSessionMeta, mobileAuthPayload } from "@/lib/mobile-auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let device:DeviceContext|undefined;
  const deviceResponse=(body:unknown,init?:ResponseInit)=>{const response=NextResponse.json(body,init);setDeviceCookie(response,device,req);return response;};
  try {
    assertTermsAccepted(req);
    const body = (await req.json()) as {
      email?:string;
      deviceSignals?:unknown;
      username?: string;
      password?: string;
      displayName?: string;
      platform?: string;
      deviceName?: string;
    };
    if(nativeIdentityV2(req)){const outcome=await startEmailRegistration(req,body);return await nativeIdentityResponse(outcome.result,req,outcome.device);}
    device=deviceContextForRequest(req,body.deviceSignals,"register");
    const result = await registerAccount({
      deviceContext:device,
      username: body.username ?? "",
      password: body.password ?? "",
      displayName: body.displayName ?? "",
      sessionMeta: getNativeSessionMeta(req, body)
    });
    const tokens = await createMobileTokensFromSessionToken(result.token);
    return deviceResponse(mobileAuthPayload(result.user, tokens));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Registration failed.";
    return deviceResponse({ error: message }, { status: error instanceof DeviceBanError?403:400 });
  }
}

