import {stageNativeSession,confirmNativeToken,discardUndeliveredNativeSession} from './native-session-delivery';
import {NextRequest,NextResponse} from 'next/server';
import {identityDb,authPolicy,digest,newOpaqueToken,rateLimit} from './identity-store';
import {encryptStoredText,decryptStoredText} from './db';
import {appOrigin,startGoogle} from './google-identity';
import {requireSameOrigin,identityMeta} from './identity-http';

type Row={ticket_hash:string;verifier_hash:string;expires:number;epoch:number;state_hash:string|null;phase:string;context:string;result:string|null};
function db(){const d=identityDb();d.exec(`CREATE TABLE IF NOT EXISTS native_google_flows(ticket_hash TEXT PRIMARY KEY,verifier_hash TEXT NOT NULL,expires INTEGER NOT NULL,epoch INTEGER NOT NULL,state_hash TEXT UNIQUE,phase TEXT NOT NULL,context TEXT NOT NULL,result TEXT)`);return d;}
function pack(value:unknown){const x=encryptStoredText(JSON.stringify(value));if(!x)throw Error('Could not protect Google sign-in data.');return JSON.stringify({ciphertext:x.ciphertext!.toString('base64'),iv:x.iv!.toString('base64'),tag:x.tag!.toString('base64')});}
function unpack(value:string){const x=JSON.parse(value);return JSON.parse(decryptStoredText(Buffer.from(x.ciphertext,'base64'),Buffer.from(x.iv,'base64'),Buffer.from(x.tag,'base64'))!);}
function available(){if(authPolicy().national)throw Error('Google sign-in is temporarily unavailable in national mode.');}
function load(ticket:unknown){if(typeof ticket!=='string'||! /^[a-zA-Z0-9_-]{43}$/.test(ticket))throw Error('Start Google sign-in again in the app.');const row=db().prepare('SELECT * FROM native_google_flows WHERE ticket_hash=?').get(digest(ticket)) as Row|undefined;if(!row||row.expires<=Date.now()||row.epoch!==authPolicy().epoch)throw Error('Google sign-in expired. Start again in the app.');return row;}
/** The browser gets a public flow identifier; only the native host owns its verifier. */
export async function nativeGoogleAction(req:NextRequest,body:any){
 requireSameOrigin(req);available();const d=db();d.prepare('DELETE FROM native_google_flows WHERE expires<?').run(Date.now());
 if(body.action==='begin'){
  if(!/^[a-f0-9]{64}$/.test(body.challenge||''))throw Error('Invalid Google sign-in proof.');
  rateLimit('native-google-begin:'+identityMeta(req).ipAddress,20);const ticket=newOpaqueToken(),policy=authPolicy();
  // Preserve the app's device/linking identity, never the browser's unrelated session.
  const cookie=['chatbox_session','chatbox_device'].map(n=>{const v=req.cookies.get(n)?.value;return v?n+'='+v:'';}).filter(Boolean).join('; ');
  const context=pack({cookie,deliveryAck:body.deliveryAck===true,startedAt:Date.now(),userAgent:(req.headers.get('user-agent')||'').slice(0,512)});
  d.prepare('INSERT INTO native_google_flows VALUES(?,?,?,?,NULL,?,?,NULL)').run(digest(ticket),body.challenge,Date.now()+600000,policy.epoch,'waiting',context);
  return NextResponse.json({ticket,browserUrl:appOrigin()+'/api/auth/google/native?ticket='+encodeURIComponent(ticket)},{headers:{'Cache-Control':'no-store'}});
 }
 const row=load(body.ticket);if(typeof body.verifier!=='string'||! /^[a-zA-Z0-9_-]{43}$/.test(body.verifier)||digest(body.verifier)!==row.verifier_hash)throw Error('Invalid Google sign-in proof.');
 if(body.action==='cancel'){if(row.result){const result=unpack(row.result);if(result.deliveryToken)discardUndeliveredNativeSession(result.deliveryToken);}d.prepare("UPDATE native_google_flows SET phase='cancelled',result=NULL WHERE ticket_hash=?").run(row.ticket_hash);return NextResponse.json({cancelled:true});}
 if(body.action==='ack'){if(!row.result)throw Error('Google sign-in is not ready.');const result=unpack(row.result);if(result.deliveryToken)confirmNativeToken(result.deliveryToken);return NextResponse.json({acknowledged:true},{headers:{'Cache-Control':'no-store'}});}
 if(body.action!=='poll')throw Error('Unknown Google sign-in action.');
 if(row.phase==='cancelled')throw Error('Google sign-in was cancelled.');
 if(!row.result)return NextResponse.json({pending:true},{status:202,headers:{'Cache-Control':'no-store'}});
 const result=unpack(row.result);
 // Keep the same result briefly so losing a poll response cannot lose sign-in.
 // Repeated polls return the existing session, never create another one.
 if(result.deliveryToken&&!unpack(row.context).deliveryAck)confirmNativeToken(result.deliveryToken);
 const response=NextResponse.json({path:result.path,ackRequired:Boolean(result.deliveryToken&&unpack(row.context).deliveryAck)},{headers:{'Cache-Control':'no-store'}});
 for(const cookie of result.cookies)response.cookies.set({...cookie,...(cookie.expires?{expires:new Date(cookie.expires)}:{})});
 return response;
}
function appRequest(req:NextRequest,row:Row,url=req.url){const context=unpack(row.context),headers=new Headers(req.headers);const flowCookie=req.cookies.get('chatbox_google_flow')?.value;headers.set('cookie',[context.cookie,flowCookie?'chatbox_google_flow='+flowCookie:''].filter(Boolean).join('; '));headers.set('origin',appOrigin());headers.delete('sec-fetch-site');headers.set('user-agent',context.userAgent);return new NextRequest(url,{headers});}
export async function startNativeGoogle(req:NextRequest){available();const row=load(req.nextUrl.searchParams.get('ticket'));if(!db().prepare("UPDATE native_google_flows SET phase='starting' WHERE ticket_hash=? AND phase='waiting'").run(row.ticket_hash).changes)throw Error('This Google sign-in is already open. Return to the app to start again.');
 try{const response=await startGoogle(appRequest(req,row,appOrigin()+'/api/auth/google/start'));const state=new URL(response.headers.get('location')!).searchParams.get('state');if(!state)throw Error('Google sign-in could not be started.');db().prepare("UPDATE native_google_flows SET state_hash=?,phase='started' WHERE ticket_hash=?").run(digest(state),row.ticket_hash);return response;}
 catch(error){storeResult(row,undefined,error);throw error;}
}
function storeResult(row:Row,response?:NextResponse,error?:unknown){
 const location=response?.headers.get('location'),url=location?new URL(location,appOrigin()):new URL('/login',appOrigin());
 if(url.origin!==appOrigin())throw Error('Untrusted Google return address.');
 if(error)url.searchParams.set('authError',googleConnectionError(error));
 const path=url.pathname+url.search;
 if(!['/','/login','/register'].includes(url.pathname))throw Error('Invalid Google return path.');
 const context=unpack(row.context),cookies=response?.cookies.getAll()||[];
 let deliveryToken=cookies.find(cookie=>cookie.name==='chatbox_session'&&cookie.value)?.value;
 const setup=cookies.find(cookie=>cookie.name==='chatbox_google_setup'&&cookie.value)?.value;
 if(!deliveryToken&&setup){const pending=db().prepare('SELECT subject FROM google_setups WHERE token_hash=?').get(digest(setup)) as {subject:string}|undefined;if(pending?.subject.startsWith('trusted:'))deliveryToken=pending.subject.slice('trusted:'.length);}
 if(context.deliveryAck&&deliveryToken&&!error)stageNativeSession(deliveryToken,Date.now()+120000,context.startedAt||Date.now());
 db().prepare("UPDATE native_google_flows SET result=?,phase='complete',expires=MIN(expires,?) WHERE ticket_hash=? AND phase!='cancelled'").run(pack({path,cookies,deliveryToken:context.deliveryAck?deliveryToken:undefined}),Date.now()+120000,row.ticket_hash);
}
export function googleConnectionError(error:unknown){const text=error instanceof Error?error.message:String(error);return /fetch|timeout|network|ECONN|socket|discovery/i.test(text)?'Could not connect to Google. Check your connection and try again.':text;}
/** Returns null for ordinary website OAuth; its cookies and redirects stay unchanged. */
export async function finishNativeGoogle(req:NextRequest,finish:(request:NextRequest)=>Promise<NextResponse>){const state=req.nextUrl.searchParams.get('state');if(!state)return null;const row=db().prepare('SELECT * FROM native_google_flows WHERE state_hash=?').get(digest(state)) as Row|undefined;if(!row)return null;
 try{available();if(row.phase!=='started'||row.expires<Date.now()||row.epoch!==authPolicy().epoch)throw Error('Google sign-in expired or was cancelled. Start again in the app.');const response=await finish(appRequest(req,row));storeResult(row,response);return completion(new URL(response.headers.get('location')||'/login',appOrigin()).searchParams.has('authError'),/android/i.test(unpack(row.context).userAgent||''));}
 catch(error){storeResult(row,undefined,error);return completion(true,/android/i.test(unpack(row.context).userAgent||''));}
}
function completion(failed:boolean,android=false){return new NextResponse(`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CupTalk</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:radial-gradient(ellipse at top,#3c2061,transparent 65%),#090c1b;color:#f4efff;font:16px system-ui}main{max-width:440px;margin:24px;padding:32px;border:1px solid #8c6ac755;border-radius:24px;background:#15162be6;text-align:center;line-height:2}small{display:block;color:#b8b2cd;direction:ltr}</style><main><h1>CupTalk</h1><p>${failed?'ورود کامل نشد؛ برای دیدن پیام خطا به اپ برگرد.':'تأیید گوگل انجام شد. برای تکمیل ورود به برنامهٔ کپ‌تاک بازگردید.'}</p>${android?'<p><a href="chatbox://auth/return" style="display:inline-block;padding:10px 24px;border-radius:12px;background:#8750d6;color:white;text-decoration:none">بازگشت به کپ‌تاک</a></p>':''}<small>${failed?'Return to CupTalk to view the sign-in error.':'Return to the CupTalk app to continue.'}</small></main></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}});}
