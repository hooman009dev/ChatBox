import {NextResponse} from 'next/server';
export const runtime='nodejs';export const dynamic='force-dynamic';
/** Kept for older clients; movie bytes never pass through the ChatBox server. */
function disabled(){return NextResponse.json({errorCode:'client_playback_only',error:'Update ChatBox to play Cinema movies directly on your device. Server movie proxying and preparation are disabled.'},{status:410,headers:{'Cache-Control':'private, no-store'}});}
export const GET=disabled;
export const HEAD=disabled;
export const POST=disabled;
