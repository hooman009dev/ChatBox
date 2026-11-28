import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest,getAuthSessionFromRequest} from '@/lib/auth';
import {getDbConnection} from '@/lib/db';
import {sameOrigin,smallBody} from '@/lib/admin-http';
import {respondToLoginAlert} from '@/lib/security-service';
export const runtime='nodejs';
export async function POST(req:NextRequest,ctx:{params:Promise<{sessionId:string}>}){try{sameOrigin(req);const u=await getAuthUserFromRequest(req),s=await getAuthSessionFromRequest(req);if(!u||!s)return NextResponse.json({error:'Unauthorized'},{status:401});const b=await smallBody(req);if(b.action!=='approve'&&b.action!=='deny')throw Error('Choose approve or deny.');const target=(await ctx.params).sessionId;if(target===s.id)throw Error('A session cannot approve itself.');const alert=getDbConnection().prepare("SELECT id FROM login_alerts WHERE user_id=? AND new_session_id=? AND trusted_session_id=? AND status='pending' ORDER BY created_at DESC LIMIT 1").get(u.id,target,s.id) as {id:string}|undefined;if(!alert)throw Error('This sign-in cannot be handled from this device.');return NextResponse.json(await respondToLoginAlert({userId:u.id,currentSessionId:s.id,alertId:alert.id,action:b.action}));}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to handle sign-in.'},{status:403});}}
