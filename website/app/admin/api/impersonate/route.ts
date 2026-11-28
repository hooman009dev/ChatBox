import {NextRequest,NextResponse} from 'next/server';
import {createSession,setSessionCookie,clearSessionCookie,getSessionByToken,SESSION_COOKIE} from '@/lib/auth';
import {adminIdentity,adminFailure,sameOrigin,privateAdminHeaders} from '@/lib/admin-http';
import {getCurrentAdminSessionId} from '@/lib/admin-auth';
import {openAdminDb,logAdminActivity} from '@/lib/admin-db';
import {ensureDelegationSchema,delegatedSession} from '@/lib/admin-delegation';
import {ModerationError} from '@/lib/moderation-service';
export const runtime='nodejs';
export async function POST(req:NextRequest){
 try{
  sameOrigin(req);const admin=await adminIdentity(),panelId=await getCurrentAdminSessionId();
  if(admin.role!=='super_admin'||!panelId)throw new ModerationError('دسترسی مدیر اصلی لازم است.',403);
  if(Number(req.headers.get('content-length')||0)>2000)throw new ModerationError('درخواست نامعتبر است.');
  const data=await req.formData(),db=openAdminDb();ensureDelegationSchema(db);
  try{
   const currentToken=req.cookies.get(SESSION_COOKIE)?.value,current=currentToken?await getSessionByToken(currentToken):null;
   const active=current&&delegatedSession(current.id);
   // Keep navigation on the browser's public origin behind the reverse proxy.
   const res=new NextResponse(null,{status:303,headers:{Location:data.get('stop')?'/admin/users':'/'}});
   Object.entries(privateAdminHeaders).forEach(([k,v])=>res.headers.set(k,v));
   const cookieOptions={httpOnly:true,secure:process.env.SESSION_COOKIE_SECURE!=='false'&&process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/admin/api/impersonate'};
   if(data.get('stop')){
    if(active&&active.admin_id===admin.id){db.prepare('DELETE FROM sessions WHERE id=?').run(current!.id);db.prepare('DELETE FROM admin_delegations WHERE session_id=?').run(current!.id);logAdminActivity(db,{adminId:admin.id,action:'admin_impersonation_end',targetType:'session',targetId:current!.id});}
    const previous=req.cookies.get('chatbox_admin_return')?.value;
    if(previous&&await getSessionByToken(previous))setSessionCookie(res,previous,req);else clearSessionCookie(res,req);
    res.cookies.set('chatbox_admin_return','',{...cookieOptions,maxAge:0});return res;
   }
   if(active)throw new ModerationError('ابتدا ورود مدیریتی فعلی را پایان بده.');
   const userId=String(data.get('userId')||'');
   if(!db.prepare('SELECT 1 FROM users WHERE id=? AND banned_at IS NULL').get(userId))throw new ModerationError('حساب فعال پیدا نشد.',404);
   const session=await createSession(userId,{deviceName:'Admin account access',browser:'Admin console',trusted:true,verifiedState:'approved',delegated:true});
   db.transaction(()=>{db.prepare('INSERT INTO admin_delegations VALUES(?,?,?)').run(session.sessionId,admin.id,panelId);db.prepare('UPDATE sessions SET expires_at=? WHERE id=?').run('9999-12-31T23:59:59.999Z',session.sessionId);logAdminActivity(db,{adminId:admin.id,action:'admin_impersonation_start',targetType:'user',targetId:userId});})();
   if(currentToken)res.cookies.set('chatbox_admin_return',currentToken,{...cookieOptions,maxAge:60*60*24*400});
   setSessionCookie(res,session.token,req);return res;
  }finally{db.close();}
 }catch(error){return adminFailure(error);}
}
