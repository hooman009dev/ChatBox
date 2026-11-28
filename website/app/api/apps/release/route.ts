import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest} from '@/lib/auth';
import {userFeatures} from '@/lib/user-features';
import {nativeRelease,RELEASE_PLATFORMS,releaseChangelog,legacyReleaseCompatible} from '@/lib/native-release';
import {releaseXML} from '../../../../server/release-xml.cjs';
export const runtime='nodejs';
export const dynamic='force-dynamic';
export async function GET(request:NextRequest){
  const current=await nativeRelease();
  const modern=request.nextUrl.searchParams.get('metadata')==='2';
  const release=current&&(modern||RELEASE_PLATFORMS.every(platform=>legacyReleaseCompatible(current.files[platform])))?current:null;
  const user=release?await getAuthUserFromRequest(request):null;
  const premium=!!user&&userFeatures(user.id).premium;
  if(request.nextUrl.searchParams.get('format')==='xml'){
   const platform=request.nextUrl.searchParams.get('platform');if(platform!=='windows'&&platform!=='android')return new Response(null,{status:400});
   const item=release?.files[platform];return new Response(releaseXML(platform,item?{...item,changelog:releaseChangelog(item,premium),changelogPremium:undefined,downloadUrl:`/api/apps/download/${platform}?sha256=${item.sha256}&direct=1`}:null),{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'private, no-store','Vary':'Cookie, Authorization','X-Content-Type-Options':'nosniff'}});
  }
  return NextResponse.json(release?{enabled:true,version:release.version,campaign:release.campaign,publishedAt:release.publishedAt,files:Object.fromEntries(RELEASE_PLATFORMS.map(platform=>[platform,((item)=>{const {changelogPremium,...publicFields}=item;return {...publicFields,changelog:releaseChangelog(item,premium),url:`/api/apps/download/${platform}`};})(release.files[platform])]))}:{enabled:false},{headers:{'Cache-Control':'private, no-store','Vary':'Cookie, Authorization'}});
}
