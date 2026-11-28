import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {getDbConnection} from '@/lib/db';
import {sameOrigin,smallBody} from '@/lib/admin-http';
export const runtime='nodejs';
export async function GET(req:NextRequest){
 const user=await getAuthUserFromRequest(req);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});const db=getDbConnection(),read=()=>db.prepare('SELECT onboarding_done,download_started,download_hint_seen FROM user_ui_progress WHERE user_id=?').get(user.id) as {onboarding_done:number;download_started:number;download_hint_seen:number}|undefined;let row=read();
 // Older clients had no account completion flag. A real message sent from the
 // workspace is enough to retire a stale local tutorial after migration.
 if(!row?.onboarding_done&&db.prepare("SELECT 1 FROM messages WHERE sender_id=? AND kind<>'system' LIMIT 1").get(user.id)){db.prepare('INSERT INTO user_ui_progress(user_id,onboarding_done) VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET onboarding_done=1').run(user.id);row=read();}
 return NextResponse.json(row||{onboarding_done:0,download_started:0,download_hint_seen:0},{headers:{'Cache-Control':'private, no-store'}});
}
export async function POST(req:NextRequest){try{sameOrigin(req);const u=await getAuthUserFromRequest(req);if(!u)return NextResponse.json({error:'Unauthorized'},{status:401});const b=await smallBody(req);const allowed=['onboarding_done','download_started','download_hint_seen'];if(typeof b.action!=='string'||!allowed.includes(b.action))return NextResponse.json({error:'Invalid action'},{status:400});getDbConnection().prepare(`INSERT INTO user_ui_progress(user_id,${b.action}) VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET ${b.action}=1`).run(u.id);return NextResponse.json({ok:true});}catch{return NextResponse.json({error:'Unable to save progress'},{status:400});}}
