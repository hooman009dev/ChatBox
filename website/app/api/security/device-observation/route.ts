import { NextRequest, NextResponse } from 'next/server';
import { getAuthUserFromRequest, getAuthSessionFromRequest } from '@/lib/auth';
import {delegatedSession} from '@/lib/admin-delegation';
import { getDbConnection } from '@/lib/db';
import { deviceContextForRequest, setDeviceCookie, enforceDeviceReturn, attachRegisteredDevice, DeviceBanError } from '@/lib/device-ban-service';
import { sameOrigin } from '@/lib/admin-http';

export const runtime='nodejs';
export const dynamic='force-dynamic';

export async function POST(request:NextRequest){
  let context:ReturnType<typeof deviceContextForRequest>|undefined;
  const respond=(body:unknown,status=200)=>{const response=NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});setDeviceCookie(response,context,request);return response;};
  try{
    sameOrigin(request);
    const user=await getAuthUserFromRequest(request);
    if(!user)return respond({error:'Unauthorized'},401);
    const session=await getAuthSessionFromRequest(request);if(session&&delegatedSession(session.id))return respond({ok:true});
    const body=await request.json() as {deviceSignals?:unknown};
    context=deviceContextForRequest(request,body.deviceSignals,'observation');
    enforceDeviceReturn(context,user.username,user.id);
    attachRegisteredDevice(context,user.id,user.username);
    return respond({ok:true});
  }catch(error){
    if(error instanceof DeviceBanError)return respond({error:error.message},403);
    return respond({error:'Could not record device details.'},400);
  }
}
