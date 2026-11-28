import {challengeResponse,requireSameOrigin} from '@/lib/identity-http';
import {rateLimit} from '@/lib/identity-store';
import {AccountSuspendedError,createAppealAccess} from '@/lib/support-service';
import {deviceContextForRequest,setDeviceCookie,bindDeviceSession,DeviceBanError,type DeviceContext} from '@/lib/device-ban-service';
import { NextRequest, NextResponse } from "next/server";
import { loginAccount } from "@/lib/chat-service";
import { setSessionCookie } from "@/lib/auth";
import { LoginApprovalRateLimitError } from "@/lib/login-code-service";
import { browserFromUserAgent, deviceNameFromUserAgent, requestIp } from "@/lib/request-meta";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  let device:DeviceContext|undefined;
  const deviceResponse=(body:unknown,init?:ResponseInit)=>{const response=NextResponse.json(body,init);setDeviceCookie(response,device,req);return response;};
  try {
    const body = (await req.json()) as { username?: string; password?: string; deviceSignals?:unknown };
    requireSameOrigin(req);rateLimit('password-ip:'+requestIp(req),30);
    device=deviceContextForRequest(req,body.deviceSignals,"login");
    const userAgent = req.headers.get("user-agent") ?? "";
    const result = await loginAccount({
      deviceContext:device,
      username: body.username ?? "",
      password: body.password ?? "",
      sessionMeta: {
        deviceName: deviceNameFromUserAgent(userAgent),
        browser: browserFromUserAgent(userAgent),
        ipAddress: requestIp(req),
        approxLocation: "Unknown",
      }
    });
    if ("emailChallenge" in result) return challengeResponse(result,req,device);
    if ("verificationRequired" in result) {
      return deviceResponse({
        verificationRequired: true,
        challengeToken: result.challengeToken,
        expiresAt: result.expiresAt,
        resendAvailableAt: result.resendAvailableAt
      });
    }
    bindDeviceSession(result.sessionId,result.user.id,device);
    const res = NextResponse.json({ user: result.user });
    setDeviceCookie(res,device,req);
    setSessionCookie(res, result.token, req);
    return res;
  } catch (error) {
    if(error instanceof AccountSuspendedError){
      const response=NextResponse.json({error:error.message,supportAvailable:true},{status:403});
      response.cookies.set('chatbox_appeal',createAppealAccess(error.userId),{httpOnly:true,secure:process.env.SESSION_COOKIE_SECURE!=='false'&&process.env.NODE_ENV==='production',sameSite:'strict',path:'/api/support',maxAge:3600});
      return response;
    }
    const message = error instanceof Error ? error.message : "Login failed.";
    const status = error instanceof DeviceBanError ? 403 : error instanceof LoginApprovalRateLimitError ? 429 : 400;
    return deviceResponse({ error: message }, { status });
  }
}
