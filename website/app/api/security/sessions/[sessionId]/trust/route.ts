import {sameOrigin,smallBody} from '@/lib/admin-http';
import {NextRequest,NextResponse} from 'next/server';
import {getAuthSessionFromRequest,getAuthUserFromRequest} from '@/lib/auth';
import {setSessionTrust} from '@/lib/security-service';
export const runtime='nodejs';
export async function POST(req:NextRequest,ctx:{params:Promise<{sessionId:string}>}){
 const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);
 if(!user||!session||session.userId!==user.id)return NextResponse.json({error:'Unauthorized'},{status:401});
 try{sameOrigin(req);const body=await smallBody(req);if(typeof body.trusted!=='boolean')throw Error('Choose a trust state.');setSessionTrust(user.id,session.id,(await ctx.params).sessionId,body.trusted);return NextResponse.json({ok:true});}
 catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Unable to update trust.'},{status:403});}
}
