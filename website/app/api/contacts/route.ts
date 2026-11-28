import { NextRequest, NextResponse } from 'next/server';
import { getAuthUserFromRequest, publicUser } from '@/lib/auth';
import { readDb } from '@/lib/db';
import { addPersonalContact, listPersonalContacts, messageReferences } from '@/lib/notification-service';
export const runtime='nodejs';
export async function GET(req:NextRequest) {
  const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
  const target=req.nextUrl.searchParams.get('userId'), messageId=req.nextUrl.searchParams.get('messageId');
  if(target && messageId) {
    const db=await readDb(),message=db.messages.find(m=>m.id===messageId);
    const ref=message && messageReferences(messageId,me.id,message.text||'').find(r=>r.userId===target);
    const user=ref&&db.users.find(u=>u.id===target);
    if(!user)return NextResponse.json({error:'This profile is no longer available.'},{status:404});
    return NextResponse.json({user:publicUser(user)});
  }
  return NextResponse.json({contacts:listPersonalContacts(me.id)});
}
export async function POST(req:NextRequest) {
  const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});
  try {
    const body=await req.json(); if(typeof body.userId!=='string')throw new Error('userId is required.');
    return NextResponse.json({contact:addPersonalContact(me.id,body.userId)});
  } catch(error) {return NextResponse.json({error:error instanceof Error?error.message:'Unable to add contact.'},{status:400});}
}
