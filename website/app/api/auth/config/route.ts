import {NextResponse} from 'next/server';
import {authPolicy} from '@/lib/identity-store';
import {mailConfigured} from '@/lib/identity-mail';
export const runtime='nodejs';export const dynamic='force-dynamic';
export function GET(){return NextResponse.json({nationalMode:Boolean(authPolicy().national),googleConfigured:Boolean(process.env.GOOGLE_CLIENT_ID&&process.env.GOOGLE_CLIENT_SECRET),emailConfigured:mailConfigured()},{headers:{'Cache-Control':'no-store'}});}
