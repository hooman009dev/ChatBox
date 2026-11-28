import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {pendingUserReport,pendingChannelReport} from '@/lib/moderation-service';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
  const user=await getAuthUserFromRequest(request);
  if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const target=request.nextUrl.searchParams.get('targetUserId')||'';
  return NextResponse.json({pending:request.nextUrl.searchParams.has('channelId')?pendingChannelReport(user.id,request.nextUrl.searchParams.get('channelId')||''):pendingUserReport(user.id,target)},{headers:{'Cache-Control':'private, no-store'}});
}
