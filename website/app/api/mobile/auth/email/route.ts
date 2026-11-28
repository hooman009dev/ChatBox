import {NextRequest} from 'next/server';
import {emailAction} from '@/lib/identity-flows';
import {identityError} from '@/lib/identity-http';
import {nativeIdentityResponse,nativeIdentityV2} from '@/lib/native-identity';
import {NextResponse} from 'next/server';
export const runtime='nodejs';
export async function POST(req:NextRequest){if(!nativeIdentityV2(req))return NextResponse.json({error:'Native identity protocol version 2 is required.'},{status:426});try{const {result,device}=await emailAction(req,await req.json());return await nativeIdentityResponse(result,req,device);}catch(error){return identityError(error);}}
