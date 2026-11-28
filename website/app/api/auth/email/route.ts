import {NextRequest} from 'next/server';
import {emailAction} from '@/lib/identity-flows';
import {challengeResponse,identityError,requireSameOrigin} from '@/lib/identity-http';
export const runtime='nodejs';
export async function POST(req:NextRequest){try{requireSameOrigin(req);const body=await req.json();const {result,device}=await emailAction(req,body);return challengeResponse(result,req,device);}catch(e){return identityError(e);}}
