import {bindTermsAcceptance} from './terms-service';
import {NextRequest,NextResponse} from 'next/server';
import {deviceContextForRequest,setDeviceCookie,type DeviceContext} from './device-ban-service';
import {setSessionCookie} from './auth';
import {browserFromUserAgent,deviceNameFromUserAgent,requestIp} from './request-meta';
export function requireSameOrigin(req:NextRequest){const origin=req.headers.get('origin');if(origin&&origin!==req.nextUrl.origin&&origin!==(process.env.APP_ORIGIN||'https://chatbox.hooman009.ir'))throw Error('Invalid request origin.');}
export function identityContext(req:NextRequest,signals?:unknown){return deviceContextForRequest(req,signals,'identity');}
export function identityMeta(req:NextRequest){const ua=req.headers.get('user-agent')||'';return {deviceName:deviceNameFromUserAgent(ua),browser:browserFromUserAgent(ua),ipAddress:requestIp(req),approxLocation:'Unknown'};}
export function identityCookie(res:NextResponse,name:string,value:string,req:NextRequest,maxAge=900){res.cookies.set(name,value,{httpOnly:true,secure:process.env.NODE_ENV==='production'&&process.env.SESSION_COOKIE_SECURE!=='false',sameSite:'lax',path:req.nextUrl.pathname.startsWith('/api/mobile/auth/')?'/api/mobile/auth':'/api/auth',maxAge});}
export function challengeResponse(value:any,req:NextRequest,device?:DeviceContext){if(value.user?.id)bindTermsAcceptance(req,value.user.id);const {token,sessionId,...body}=value;const res=NextResponse.json(body);setDeviceCookie(res,device,req);if(value.emailChallenge)identityCookie(res,'chatbox_email_'+value.purpose+'_flow',value.challengeToken,req);if(value.token)setSessionCookie(res,value.token,req);return res;}
export function boundEmailToken(req:NextRequest,body:any){const token=String(body.challengeToken||'');if(!['register','legacy','login','reset'].includes(body.purpose)||!token||req.cookies.get('chatbox_email_'+body.purpose+'_flow')?.value!==token)throw Error('Start verification again in this browser.');return token;}
export function identityError(error:unknown){return NextResponse.json({error:error instanceof Error?error.message:'Unable to complete verification.',code:error&&typeof error==='object'&&'code' in error?String(error.code):undefined},{status:400});}
