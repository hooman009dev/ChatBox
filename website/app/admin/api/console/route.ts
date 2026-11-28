import {getAuthSessionFromRequest} from '@/lib/auth';
import {openAdminDb} from '@/lib/admin-db';
import {NextRequest,NextResponse} from 'next/server';
import {adminIdentity,adminFailure,privateAdminHeaders,sameOrigin,smallBody} from '@/lib/admin-http';
import {adminOverview,adminRecords,readAdminCase,adminCommand,positivePage} from '@/lib/admin-platform';
import {getCurrentAdminSessionId} from '@/lib/admin-auth';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
  try{
    const admin=await adminIdentity(),params=request.nextUrl.searchParams,section=params.get('section')||'overview';
    const panelId=await getCurrentAdminSessionId();
    const chat=await getAuthSessionFromRequest(request).catch(()=>null);
    const db=openAdminDb();try{db.prepare('UPDATE admin_sessions SET chat_user_id=COALESCE(?,chat_user_id),chat_session_id=COALESCE(?,chat_session_id) WHERE id=?').run(chat?.userId||null,chat?.id||null,panelId);}finally{db.close();}
    const data=section==='overview'?adminOverview():section==='case'?readAdminCase(Number(params.get('id')),positivePage(params.get('page')),admin):adminRecords(section,params,admin,panelId);
    return NextResponse.json(data,{headers:privateAdminHeaders});
  }catch(error){return adminFailure(error);}
}
export async function POST(request:NextRequest){
  try{sameOrigin(request);const admin=await adminIdentity();return NextResponse.json(await adminCommand(admin,await smallBody(request),await getCurrentAdminSessionId()),{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}
}
