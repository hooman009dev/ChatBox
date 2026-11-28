import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {sameOrigin,smallBody} from '@/lib/admin-http';
import {respondGroupInvitation} from '@/lib/group-invitations';
export const runtime='nodejs';
export async function POST(req:NextRequest){try{sameOrigin(req);const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});const body=await smallBody(req);if(typeof body.id!=='string'||!['accept','deny'].includes(String(body.action)))throw Error('Invalid invitation response.');return NextResponse.json(await respondGroupInvitation(me.id,body.id,body.action==='accept'));}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to answer invitation.'},{status:400});}}
