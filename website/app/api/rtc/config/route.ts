import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';import {userFeatures} from '@/lib/user-features';
import {createHmac} from 'node:crypto';import {promises as fs} from 'node:fs';import path from 'node:path';
export const runtime='nodejs';export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const me=await getAuthUserFromRequest(req);if(!me)return NextResponse.json({error:'Unauthorized'},{status:401});if(!userFeatures(me.id).premium)return NextResponse.json({error:'Premium required'},{status:403});
 let local:{host?:string;port?:number;secret?:string}={};try{const ops=path.join(process.cwd(),'.chatbox-ops'),folder=path.join(ops,'rtc');if((await fs.lstat(ops)).isSymbolicLink()||(await fs.lstat(folder)).isSymbolicLink()||(await fs.lstat(path.join(folder,'settings.json'))).isSymbolicLink())throw Error('Linked RTC path');local=JSON.parse(await fs.readFile(path.join(folder,'settings.json'),'utf8'));}catch{}
 const allowed=(process.env.RTC_SELF_HOSTED_HOSTS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean),host=(local.host||process.env.RTC_TURN_HOST||'').trim().toLowerCase(),secret=local.secret||process.env.RTC_TURN_SHARED_SECRET;
 const valid=/^[a-z0-9.-]+$/.test(host)&&(local.host===host||allowed.includes(host)),port=Number(local.port||process.env.RTC_TURN_PORT||3478),username=`${Math.floor(Date.now()/1000)+3600}:${me.id}`;
 const iceServers=valid&&secret&&Number.isInteger(port)&&port>0&&port<=65535?[{urls:[`turn:${host}:${port}?transport=udp`,`turn:${host}:${port}?transport=tcp`],username,credential:createHmac('sha1',secret).update(username).digest('base64')}]:[];
 return NextResponse.json({iceServers,iceTransportPolicy:'all',selfHostedRelay:iceServers.length>0},{headers:{'Cache-Control':'private, no-store'}});
}
