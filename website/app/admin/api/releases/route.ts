import {NextRequest,NextResponse} from 'next/server';
import {adminIdentity,adminFailure,privateAdminHeaders,sameOrigin,smallBody} from '@/lib/admin-http';
import {ModerationError} from '@/lib/moderation-service';
import {nativeRelease,nativeReleaseInventory} from '@/lib/native-release';
import {publishNativeArtifact,stageNativeArtifact} from '@/lib/native-release-admin';
import {parseReleaseXML} from '../../../../server/release-xml.cjs';
import {releaseXMLText} from '@/lib/release-upstream';
export const runtime='nodejs';export const dynamic='force-dynamic';export const maxDuration=300;
async function owner(){const admin=await adminIdentity();if(admin.role!=='super_admin')throw new ModerationError('انتشار اپ فقط برای مدیر اصلی بازه.',403);return admin;}
export async function GET(){try{await owner();return NextResponse.json({release:await nativeRelease(),inventory:await nativeReleaseInventory()},{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}}
export async function POST(request:NextRequest){try{sameOrigin(request);await owner();if(request.nextUrl.searchParams.get('operation')==='xml'){
 let raw:string;if(request.headers.get('content-type')?.includes('application/json')){const body=await smallBody(request,5000);raw=await releaseXMLText(String(body.url||''));}else{if(Number(request.headers.get('content-length'))>65536)throw new ModerationError('XML خیلی بزرگه.');const reader=request.body?.getReader();let bytes=0;const chunks:Uint8Array[]=[];if(!reader)throw new ModerationError('XML رو انتخاب کن.');try{while(true){const item=await reader.read();if(item.done)break;bytes+=item.value.length;if(bytes>65536){await reader.cancel();throw new ModerationError('XML خیلی بزرگه.');}chunks.push(item.value);}}finally{reader.releaseLock();}raw=Buffer.concat(chunks).toString('utf8');}
 const metadata=parseReleaseXML(raw);if(!metadata.enabled)throw new ModerationError('این XML نسخهٔ فعال نداره.');return NextResponse.json({metadata},{headers:privateAdminHeaders});}
 return NextResponse.json(await stageNativeArtifact(request),{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}}
export async function PATCH(request:NextRequest){try{sameOrigin(request);const admin=await owner();return NextResponse.json(await publishNativeArtifact(admin.id,await smallBody(request,28000)),{headers:privateAdminHeaders});}catch(error){return adminFailure(error);}}
