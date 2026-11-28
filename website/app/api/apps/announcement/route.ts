import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {getDbConnection} from '@/lib/db';
import {nativeRelease} from '@/lib/native-release';
import {sameOrigin,smallBody} from '@/lib/admin-http';
export const runtime='nodejs';
export const dynamic='force-dynamic';
function table(){const db=getDbConnection();db.exec('CREATE TABLE IF NOT EXISTS native_release_announcements(user_id TEXT NOT NULL,campaign TEXT NOT NULL,seen_at TEXT NOT NULL,dismissed_at TEXT,PRIMARY KEY(user_id,campaign))');return db;}
export async function GET(req:NextRequest){
  const user=await getAuthUserFromRequest(req);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const release=await nativeRelease();if(!release)return NextResponse.json({eligible:false},{headers:{'Cache-Control':'no-store'}});
  const db=table(),seen=db.prepare('SELECT 1 FROM native_release_announcements WHERE user_id=? AND campaign=?').get(user.id,release.campaign);
  const created=db.prepare('SELECT created_at FROM users WHERE id=?').get(user.id) as {created_at:string}|undefined;
  const existing=created&&Date.parse(created.created_at)<Date.parse(release.publishedAt);
  const sent=db.prepare("SELECT 1 FROM messages WHERE sender_id=? AND kind IN ('text','image','video','voice','file') LIMIT 1").get(user.id);
  return NextResponse.json({eligible:!seen&&Boolean(existing||sent),campaign:release.campaign},{headers:{'Cache-Control':'no-store'}});
}
export async function POST(req:NextRequest){
  try{sameOrigin(req);}catch{return NextResponse.json({error:'Untrusted origin'},{status:403});}
  const user=await getAuthUserFromRequest(req);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});
  const body=await smallBody(req).catch(()=>null),release=await nativeRelease();
  if(!release||body?.campaign!==release.campaign||typeof body?.action!=='string'||!['seen','dismiss'].includes(body.action))return NextResponse.json({error:'Invalid announcement'},{status:400});
  const now=new Date().toISOString();table().prepare('INSERT INTO native_release_announcements(user_id,campaign,seen_at,dismissed_at) VALUES(?,?,?,?) ON CONFLICT(user_id,campaign) DO UPDATE SET dismissed_at=COALESCE(excluded.dismissed_at,native_release_announcements.dismissed_at)').run(user.id,release.campaign,now,body.action==='dismiss'?now:null);
  return NextResponse.json({ok:true});
}
