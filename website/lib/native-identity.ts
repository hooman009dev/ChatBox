import {NextRequest,NextResponse} from 'next/server';
import {createMobileTokensFromSessionToken} from './auth';
import {mobileAuthPayload} from './mobile-auth';
import {setDeviceCookie,type DeviceContext} from './device-ban-service';
import {challengeResponse} from './identity-http';
export function nativeIdentityV2(req:NextRequest){return req.headers.get('x-chatbox-native-auth')==='2';}
export async function nativeIdentityResponse(result:any,req:NextRequest,device?:DeviceContext){
 if(result.token&&result.user){const tokens=await createMobileTokensFromSessionToken(result.token);const response=NextResponse.json(mobileAuthPayload(result.user,tokens));setDeviceCookie(response,device,req);return response;}
 return challengeResponse(result,req,device);
}
