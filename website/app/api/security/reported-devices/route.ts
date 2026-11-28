import {sameOrigin,smallBody} from '@/lib/admin-http';
import {NextRequest,NextResponse} from 'next/server';
import {getAuthSessionFromRequest,getAuthUserFromRequest} from '@/lib/auth';
import {listAccountDeviceBlocks,liftReportedDevice} from '@/lib/device-ban-service';
export const runtime='nodejs';
export async function GET(req:NextRequest){const user=await getAuthUserFromRequest(req);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});return NextResponse.json({devices:listAccountDeviceBlocks(user.id)},{headers:{'Cache-Control':'private, no-store'}});}
export async function DELETE(req:NextRequest){
 const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);
 if(!user||!session||session.userId!==user.id)return NextResponse.json({error:'Unauthorized'},{status:401});
 try{sameOrigin(req);const body=await smallBody(req);if(typeof body.id!=='string')throw Error('Choose a reported device.');liftReportedDevice(user.id,session.id,body.id);return NextResponse.json({ok:true});}
 catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to restore device.'},{status:403});}
}
