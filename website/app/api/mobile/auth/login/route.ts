import {nativeIdentityResponse,nativeIdentityV2} from '@/lib/native-identity';
import {AccountSuspendedError,createAppealAccess} from '@/lib/support-service';
import {deviceContextForRequest,setDeviceCookie,DeviceBanError,type DeviceContext} from '@/lib/device-ban-service';
import { NextRequest, NextResponse } from "next/server";
import { createMobileTokensFromSessionToken } from "@/lib/auth";
import { loginAccount } from "@/lib/chat-service";
import { LoginApprovalRateLimitError } from "@/lib/login-code-service";
import { getNativeSessionMeta, mobileAuthPayload } from "@/lib/mobile-auth";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let device:DeviceContext|undefined;
  const deviceResponse=(body:unknown,init?:ResponseInit)=>{const response=NextResponse.json(body,init);setDeviceCookie(response,device,req);return response;};
  try {
    const body = (await req.json()) as {
      deviceSignals?:unknown;
      username?: string;
      password?: string;
      platform?: string;
      deviceName?: string;
    };
    device=deviceContextForRequest(req,body.deviceSignals,"login");
    const result = await loginAccount({
      deviceContext:device,
      username: body.username ?? "",
      password: body.password ?? "",
      sessionMeta: getNativeSessionMeta(req, body)
    });
    if('emailChallenge' in result&&nativeIdentityV2(req))return await nativeIdentityResponse(result,req,device);
    if('emailChallenge' in result)return deviceResponse({error:'Update the app or use the website to verify your email.',code:'email_verification_required'},{status:426});
    if ("verificationRequired" in result) {
      return deviceResponse(result);
    }
    const tokens = await createMobileTokensFromSessionToken(result.token);
    return deviceResponse(mobileAuthPayload(result.user, tokens));
  } catch (error) {
    if(error instanceof AccountSuspendedError){
      const response=NextResponse.json({error:error.message,supportAvailable:true,supportPath:'/support'},{status:403});
      response.cookies.set('chatbox_appeal',createAppealAccess(error.userId),{httpOnly:true,secure:process.env.SESSION_COOKIE_SECURE!=='false'&&process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/support',maxAge:3600});return response;
    }
    const message = error instanceof Error ? error.message : "Login failed.";
    const status = error instanceof DeviceBanError ? 403 : error instanceof LoginApprovalRateLimitError ? 429 : 400;
    return deviceResponse({ error: message }, { status });
  }
}
