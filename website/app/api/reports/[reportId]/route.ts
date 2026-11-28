import {NextRequest,NextResponse} from 'next/server';
import {adminIdentity,adminFailure,privateAdminHeaders,sameOrigin,smallBody} from '@/lib/admin-http';
import {adminCommand} from '@/lib/admin-platform';
import {getCurrentAdminSessionId} from '@/lib/admin-auth';
export const dynamic='force-dynamic';
export async function PATCH(request:NextRequest,{params}:{params:Promise<{reportId:string}>}){try{sameOrigin(request);const admin=await adminIdentity();const body=await smallBody(request);return NextResponse.json(await adminCommand(admin,{action:'review_case',id:(await params).reportId,status:body.status,notes:body.adminNotes},await getCurrentAdminSessionId()),{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{reportId:string}>}){try{sameOrigin(request);const admin=await adminIdentity();return NextResponse.json(await adminCommand(admin,{action:'delete_case',id:(await params).reportId,confirm:true},await getCurrentAdminSessionId()),{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}}
