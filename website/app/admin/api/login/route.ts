import {NextRequest,NextResponse} from 'next/server';
import {verifyAdminCredentials,createAdminSession} from '@/lib/admin-auth';
import {sameOrigin} from '@/lib/admin-http';
import {openAdminDb} from '@/lib/admin-db';
import {createHash} from 'node:crypto';
import {getAuthSessionFromRequest} from '@/lib/auth';
// Relative Location keeps the browser on its public origin behind a proxy.
function redirect(_request:NextRequest,path:string){return new NextResponse(null,{status:303,headers:{Location:path,'Cache-Control':'no-store'}});}
export async function POST(request:NextRequest){
 try{
  sameOrigin(request);
  if(Number(request.headers.get('content-length')||0)>4096)return redirect(request,'/admin/login?error=invalid');
  const values=await request.formData(),username=String(values.get('username')||'').trim(),password=String(values.get('password')||'');
  if(!username||!password||username.length>200||password.length>200)return redirect(request,'/admin/login?error=invalid');
  const db=openAdminDb(),now=Date.now(),ip=(request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]||'unknown').trim().slice(0,100);
  const key=createHash('sha256').update(username.toLowerCase()).digest('hex');
  try{db.exec('CREATE TABLE IF NOT EXISTS admin_login_attempts (identity TEXT NOT NULL,at INTEGER NOT NULL);CREATE INDEX IF NOT EXISTS admin_login_attempts_identity ON admin_login_attempts(identity,at);');
   db.prepare('DELETE FROM admin_login_attempts WHERE at<?').run(now-900000);
   const attempts=db.prepare('SELECT COUNT(*) n FROM admin_login_attempts WHERE identity=?').get(key) as {n:number};
   if(attempts.n>=8)return redirect(request,'/admin/login?error=limited');
   db.prepare('INSERT INTO admin_login_attempts(identity,at) VALUES(?,?)').run(key,now);
  }finally{db.close();}
  const admin=await verifyAdminCredentials(username,password);
  if(!admin)return redirect(request,'/admin/login?error=invalid');
  const chatSession=await getAuthSessionFromRequest(request).catch(()=>null);
  const session=await createAdminSession(admin.id,ip,(request.headers.get('user-agent')||'unknown').slice(0,500),chatSession);
  const response=redirect(request,'/admin');response.cookies.set('admin_session',session,{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',maxAge:604800,path:'/'});return response;
 }catch{return redirect(request,'/admin/login?error=server');}
}
