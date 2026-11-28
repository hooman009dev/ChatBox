import {NextRequest,NextResponse} from 'next/server';
import {iranConnection} from '@/lib/network-location';
import {requestIp} from '@/lib/request-meta';
export const runtime='nodejs';
export async function GET(req:NextRequest){return NextResponse.json({iran:iranConnection(requestIp(req))},{headers:{'Cache-Control':'private, no-store'}});}
