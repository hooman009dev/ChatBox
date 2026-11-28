import {NextRequest,NextResponse} from 'next/server';
import {requireSameOrigin,identityError} from '@/lib/identity-http';
import {acceptedTerms,issueTermsGrant} from '@/lib/terms-service';
import {TERMS_VERSION,termsSections} from '@/lib/terms-content';
import {rateLimit} from '@/lib/identity-store';
import {requestIp} from '@/lib/request-meta';
export async function GET(req:NextRequest){return NextResponse.json({version:TERMS_VERSION,accepted:acceptedTerms(req),...(req.nextUrl.searchParams.get('content')==='1'?{sections:termsSections}:{})},{headers:{'Cache-Control':'private, no-store'}});}
export async function POST(req:NextRequest){try{requireSameOrigin(req);rateLimit('terms:'+requestIp(req),30,60000);const body=await req.json();if(body.version!==TERMS_VERSION||body.accepted!==true)throw Error('Review the current terms.');const token=issueTermsGrant(),res=NextResponse.json({accepted:true,version:TERMS_VERSION},{headers:{'Cache-Control':'private, no-store'}});res.cookies.set('chatbox_terms',token,{httpOnly:true,secure:process.env.NODE_ENV==='production'&&process.env.SESSION_COOKIE_SECURE!=='false',sameSite:'lax',path:'/',maxAge:365*86400});return res;}catch(e){return identityError(e);}}
