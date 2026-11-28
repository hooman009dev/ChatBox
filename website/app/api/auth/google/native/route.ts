import {NextRequest,NextResponse} from 'next/server';
import {startNativeGoogle,googleConnectionError} from '@/lib/native-google';
import {appOrigin} from '@/lib/google-identity';
export const runtime='nodejs';
export async function GET(req:NextRequest){try{return await startNativeGoogle(req);}catch(error){const target=new URL('/login',appOrigin());target.searchParams.set('authError',googleConnectionError(error));return NextResponse.redirect(target);}}
