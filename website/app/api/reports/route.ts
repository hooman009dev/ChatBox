import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {submitModerationReport} from '@/lib/moderation-service';
import {adminIdentity,adminFailure,privateAdminHeaders,sameOrigin,smallBody} from '@/lib/admin-http';
import {adminRecords} from '@/lib/admin-platform';
export const dynamic='force-dynamic';
export async function POST(request:NextRequest){
  try{sameOrigin(request);const user=await getAuthUserFromRequest(request);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});const id=submitModerationReport(user.id,await smallBody(request));return NextResponse.json({success:true,reportId:id},{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}
}
export async function GET(request:NextRequest){try{const admin=await adminIdentity();return NextResponse.json(adminRecords('reports',request.nextUrl.searchParams,admin),{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}}
