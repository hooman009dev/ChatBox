import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {requireSameOrigin} from '@/lib/identity-http';
import {setConversationArchive} from '@/lib/conversation-privacy';
export async function PATCH(req:NextRequest,ctx:{params:Promise<{chatId:string}>}){try{requireSameOrigin(req);const user=await getAuthUserFromRequest(req);if(!user)return NextResponse.json({error:'Unauthorized'},{status:401});const body=await req.json();if(typeof body.archived!=='boolean')throw Error('Choose an archive state.');const state=setConversationArchive(user.id,(await ctx.params).chatId,body.archived);return NextResponse.json({ok:true,...state},{headers:{'Cache-Control':'private, no-store'}});}catch(error){return NextResponse.json({error:error instanceof Error?error.message:'Unable to update archive.'},{status:400});}}
