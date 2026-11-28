import {NextRequest,NextResponse} from 'next/server';
import {nativeGoogleAction,googleConnectionError} from '@/lib/native-google';
export const runtime='nodejs';
export async function POST(req:NextRequest){try{return await nativeGoogleAction(req,await req.json());}catch(error){return NextResponse.json({error:googleConnectionError(error)},{status:400,headers:{'Cache-Control':'no-store'}});}}
