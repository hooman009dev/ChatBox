import { NextRequest, NextResponse } from 'next/server';
import { getAuthSessionFromRequest, getAuthUserFromRequest } from '@/lib/auth';
import { listNotifications, readNotifications, dismissReportNotification } from '@/lib/notification-service';
export const dynamic='force-dynamic';
export const runtime='nodejs';
async function identity(req:NextRequest) {
  const user=await getAuthUserFromRequest(req), session=await getAuthSessionFromRequest(req);
  return user && session ? {userId:user.id,sessionId:session.id}:null;
}
export async function GET(req:NextRequest) {
  const who=await identity(req); if(!who)return NextResponse.json({error:'Unauthorized'},{status:401});
  return NextResponse.json(await listNotifications(who.userId,who.sessionId,50,req.nextUrl.searchParams.get('inboxLimit')==='3'?3:4));
}
export async function PATCH(req:NextRequest) {
  const who=await identity(req);if(!who)return NextResponse.json({error:'Unauthorized'},{status:401});
  const body=await req.json().catch(()=>({}));
  if(body.action==='dismiss'){
    if(typeof body.notificationId!=='string'||!dismissReportNotification(who.userId,body.notificationId))return NextResponse.json({error:'Only a completed report can be dismissed.'},{status:400});
    return NextResponse.json({success:true});
  }
  const ids=Array.isArray(body.notificationIds)?body.notificationIds.filter((id:unknown)=>typeof id==='string'):typeof body.notificationId==='string'?[body.notificationId]:null;
  if(!ids)return NextResponse.json({error:'notificationIds are required'},{status:400});
  await readNotifications(who.userId,who.sessionId,ids);return NextResponse.json({success:true});
}
export async function POST(req:NextRequest) {
  const who=await identity(req);if(!who)return NextResponse.json({error:'Unauthorized'},{status:401});
  await readNotifications(who.userId,who.sessionId);return NextResponse.json({success:true});
}
