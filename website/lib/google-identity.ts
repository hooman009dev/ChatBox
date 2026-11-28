import {assertTermsAccepted} from './terms-service';
import {assertPermanentEmail,assertSelectableUsername} from './identity-policy';
import * as oidc from 'openid-client';
import {NextRequest,NextResponse} from 'next/server';
import {getAuthUserFromRequest,getAuthSessionFromRequest,assertUsernameOrThrow,assertPasswordOrThrow,verifyPassword} from './auth';
import {assertSensitiveSessionUnlocked} from './security-service';
import {loginAccount,registerAccount} from './chat-service';
import {identityDb,authPolicy,digest,newOpaqueToken,normalizeEmail,emailOwner,emailAccount,saveEmail,rateLimit} from './identity-store';
import {identityCookie,identityContext,identityMeta,challengeResponse,requireSameOrigin} from './identity-http';
import {delegatedSession} from './admin-delegation';
const issuer=new URL('https://accounts.google.com');
export function appOrigin(){const origin=process.env.APP_ORIGIN||'https://chatbox.hooman009.ir';const url=new URL(origin);if(url.origin!==origin||url.protocol!=='https:'&&!(process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1'].includes(url.hostname)))throw Error('APP_ORIGIN must be a trusted HTTPS origin.');return origin;}
let configuration:Promise<oidc.Configuration>|undefined;
function config(){if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET)throw Error('Google sign-in is not configured.');return configuration??=(async()=>{try{return await oidc.discovery(issuer,process.env.GOOGLE_CLIENT_ID!,process.env.GOOGLE_CLIENT_SECRET,undefined,{timeout:12});}catch{return await oidc.discovery(issuer,process.env.GOOGLE_CLIENT_ID!,process.env.GOOGLE_CLIENT_SECRET,undefined,{timeout:12});}})().catch(e=>{configuration=undefined;throw e;});}
function requireGoogle(){if(authPolicy().national)throw Error('Google sign-in is temporarily unavailable in national mode.');}
export function suggestedUsername(email:string){let stem=email.split('@')[0].replace(/[^a-z0-9_]/gi,'_').toLowerCase().slice(0,24);if(stem.length<5)stem=(stem+'_user').slice(0,24);let candidate=stem;for(let n=1;identityDb().prepare('SELECT 1 FROM users WHERE username_lower=?').get(candidate);n++)candidate=stem+'_'+n;return candidate;}
export async function startGoogle(req:NextRequest){requireGoogle();requireSameOrigin(req);if(req.headers.get('sec-fetch-site')==='cross-site')throw Error('Open Google sign-in from ChatBox.');const policy=authPolicy(),db=identityDb();rateLimit('google-ip:'+identityMeta(req).ipAddress,20);let linkUser:string|null=null;
 const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);
 if(user&&session){
  if(delegatedSession(session.id,db))throw Error('End admin account access before connecting Google.');
  if(!user.passwordHash)throw Error('Set your account password before connecting Google.');
  // The existing session authenticates the legacy account; Google supplies its first verified email.
  if(emailAccount(user.id)?.verified_at)assertSensitiveSessionUnlocked({userId:user.id,currentSessionId:session.id});
  linkUser=user.id;
 }else if(req.nextUrl.searchParams.get('link')==='1')throw Error('Sign in before connecting Google.');
 const verifier=oidc.randomPKCECodeVerifier(),nonce=oidc.randomNonce(),state=oidc.randomState(),browser=newOpaqueToken();const client=await config();requireGoogle();if(authPolicy().epoch!==policy.epoch)throw Error('Sign-in policy changed. Start again.');
 db.prepare('DELETE FROM google_flows WHERE expires<?').run(Date.now());db.prepare('INSERT INTO google_flows VALUES(?,?,?,?,?,?,?)').run(digest(state),digest(browser),verifier,nonce,Date.now()+600000,policy.epoch,linkUser);
 const url=oidc.buildAuthorizationUrl(client,{redirect_uri:appOrigin()+'/api/auth/google/callback',scope:'openid email profile',code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256',nonce,state,prompt:'select_account'});
 const res=NextResponse.redirect(url);identityCookie(res,'chatbox_google_flow',browser,req,600);return res;
}
export async function finishGoogle(req:NextRequest){requireGoogle();const state=req.nextUrl.searchParams.get('state')||'',browser=req.cookies.get('chatbox_google_flow')?.value||'',db=identityDb(),policy=authPolicy();
 const flow=db.prepare('SELECT * FROM google_flows WHERE state_hash=?').get(digest(state)) as {browser_hash:string;verifier:string;nonce:string;expires:number;epoch:number;link_user:string|null}|undefined;
 if(!flow||flow.browser_hash!==digest(browser)||flow.expires<Date.now()||flow.epoch!==policy.epoch)throw Error('Google sign-in expired. Start again.');
 if(!db.prepare('DELETE FROM google_flows WHERE state_hash=?').run(digest(state)).changes)throw Error('Google sign-in already completed.');
 const url=new URL(appOrigin()+'/api/auth/google/callback');url.search=req.nextUrl.search;
 const tokens=await oidc.authorizationCodeGrant(await config(),url,{pkceCodeVerifier:flow.verifier,expectedNonce:flow.nonce,expectedState:state,idTokenExpected:true});
 const claims=tokens.claims();if(!claims||!claims.sub||claims.email_verified!==true)throw Error('Google did not provide a verified email.');const email=normalizeEmail(claims.email);requireGoogle();if(authPolicy().epoch!==flow.epoch)throw Error('Sign-in policy changed. Start again.');
 if(flow.link_user){const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);if(!user||user.id!==flow.link_user||!session||!user.passwordHash||delegatedSession(session.id,db))throw Error('Sign in again before connecting Google.');
 db.transaction(()=>{
  requireGoogle();if(authPolicy().epoch!==flow.epoch)throw Error('Sign-in policy changed. Start again.');
  const currentEmail=emailAccount(user.id);if(currentEmail?.verified_at){assertSensitiveSessionUnlocked({userId:user.id,currentSessionId:session.id});if(currentEmail.email!==email)throw Error('Choose the Google account matching your verified ChatBox email.');}
  const emailUser=emailOwner(email),subjectUser=db.prepare('SELECT user_id FROM account_google WHERE subject=?').get(claims.sub) as {user_id:string}|undefined,linked=db.prepare('SELECT subject FROM account_google WHERE user_id=?').get(user.id) as {subject:string}|undefined;
  if(emailUser&&emailUser.user_id!==user.id||subjectUser&&subjectUser.user_id!==user.id)throw Error('This Google account belongs to a different ChatBox account.');
  if(linked&&linked.subject!==claims.sub)throw Error('This ChatBox account is already connected to another Google account.');
  db.prepare('INSERT OR IGNORE INTO account_google(subject,user_id) VALUES(?,?)').run(claims.sub,user.id);saveEmail(user.id,email,true);
 })();const res=NextResponse.redirect(appOrigin()+'/?identity=linked');identityCookie(res,'chatbox_google_flow','',req,0);identityCookie(res,'chatbox_google_setup','',req,0);return res;}
 const owner=db.prepare('SELECT u.id,u.username_lower,u.password_hash FROM account_google g JOIN users u ON u.id=g.user_id WHERE g.subject=?').get(claims.sub) as {id:string;username_lower:string;password_hash:string}|undefined;
 if(owner){const device=identityContext(req);const result=await loginAccount({username:owner.username_lower,password:'',identityProof:{userId:owner.id,passwordHash:owner.password_hash,google:true},deviceContext:device,sessionMeta:identityMeta(req)});
  if('verificationRequired' in result){const setup=newOpaqueToken();db.prepare('INSERT INTO google_setups VALUES(?,?,?,?,?,?)').run(digest(setup),'trusted:'+result.challengeToken,'',JSON.stringify({...result,username:owner.username_lower}),Date.now()+300000,flow.epoch);const res=NextResponse.redirect(appOrigin()+'/login?google=trusted');identityCookie(res,'chatbox_google_setup',setup,req,300);const {setDeviceCookie}=await import('./device-ban-service');setDeviceCookie(res,device,req);return res;}
  if('emailChallenge' in result)throw Error('Unexpected Google verification state.');const res=NextResponse.redirect(appOrigin()+'/');const {setDeviceCookie}=await import('./device-ban-service');const {setSessionCookie}=await import('./auth');setDeviceCookie(res,device,req);setSessionCookie(res,result.token,req);identityCookie(res,'chatbox_google_flow','',req,0);return res;
 }
 const existing=emailOwner(email);
 if(existing){
  // Matching email alone never links accounts. Require that account's password.
  const account=db.prepare('SELECT password_hash FROM users WHERE id=?').get(existing.user_id) as {password_hash:string};
  const token=newOpaqueToken();db.prepare('INSERT INTO google_setups VALUES(?,?,?,?,?,?)').run(digest(token),'link:'+claims.sub,email,JSON.stringify({userId:existing.user_id,passwordHash:account.password_hash}),Date.now()+600000,flow.epoch);
  const res=NextResponse.redirect(appOrigin()+'/login?google=link');identityCookie(res,'chatbox_google_setup',token,req,600);identityCookie(res,'chatbox_google_flow','',req,0);return res;
 }
 const token=newOpaqueToken();db.prepare('INSERT INTO google_setups VALUES(?,?,?,?,?,?)').run(digest(token),claims.sub,email,String(claims.name||'').slice(0,80),Date.now()+900000,flow.epoch);
 const res=NextResponse.redirect(appOrigin()+'/register?google=setup');identityCookie(res,'chatbox_google_setup',token,req);identityCookie(res,'chatbox_google_flow','',req,0);return res;
}
export function googleSetup(req:NextRequest){requireGoogle();const token=req.cookies.get('chatbox_google_setup')?.value||'';const row=identityDb().prepare('SELECT * FROM google_setups WHERE token_hash=?').get(digest(token)) as {subject:string;email:string;name:string;expires:number;epoch:number}|undefined;if(!row||row.expires<Date.now()||row.epoch!==authPolicy().epoch)throw Error('Google setup expired. Start again.');return {row,token};}
export async function completeGoogleSetup(req:NextRequest,body:any){const {row,token}=googleSetup(req),db=identityDb();if(row.subject.startsWith('trusted:'))throw Error('Finish trusted-device approval first.');
 if(row.subject.startsWith('link:')){
  const proof=JSON.parse(row.name) as {userId:string;passwordHash:string};rateLimit('google-link-ticket:'+digest(token),5);rateLimit('google-link-ip:'+identityMeta(req).ipAddress,15);
  const account=db.prepare('SELECT id,username_lower,password_hash,banned_at FROM users WHERE id=?').get(proof.userId) as {id:string;username_lower:string;password_hash:string;banned_at:string|null}|undefined;
  if(typeof body.password!=='string'||body.password.length>200||!account||account.banned_at||account.password_hash!==proof.passwordHash||!await verifyPassword(body.password,account.password_hash))throw Error('Incorrect account password.');
  if(db.prepare('SELECT 1 FROM account_google WHERE user_id=?').get(account.id))throw Error('This account is already connected to Google. Start Google sign-in again.');
  const device=identityContext(req,body.deviceSignals);
  // Obtain the normal Google login result; trusted-device checks still apply.
  const result=await loginAccount({username:account.username_lower,password:'',identityProof:{userId:account.id,passwordHash:account.password_hash,google:true},deviceContext:device,sessionMeta:identityMeta(req)});
  db.transaction(()=>{
   requireGoogle();const current=db.prepare('SELECT password_hash FROM users WHERE id=?').get(account.id) as {password_hash:string}|undefined;
   if(authPolicy().epoch!==row.epoch||!current||current.password_hash!==proof.passwordHash||emailOwner(row.email)?.user_id!==account.id)throw Error('Account changed. Start Google sign-in again.');
   if(!db.prepare('DELETE FROM google_setups WHERE token_hash=? AND expires>? AND epoch=?').run(digest(token),Date.now(),row.epoch).changes)throw Error('Google setup expired.');
   db.prepare('INSERT INTO account_google(subject,user_id) VALUES(?,?)').run(row.subject.slice(5),account.id);saveEmail(account.id,row.email,true);
  })();
  const res=challengeResponse({...result,username:account.username_lower},req,device);identityCookie(res,'chatbox_google_setup','',req,0);return res;
 }
 assertTermsAccepted(req);assertPermanentEmail(row.email);assertSelectableUsername(String(body.username||''));
 const username=assertUsernameOrThrow(String(body.username||'')),password=String(body.password||'');assertPasswordOrThrow(password);if(password!==body.confirmPassword)throw Error('Passwords do not match.');if(db.prepare('SELECT 1 FROM users WHERE username_lower=?').get(username))throw Error('Username is already taken.');const device=identityContext(req,body.deviceSignals);
 // Password hashing happens before consuming the setup ticket; commit checks its epoch.
 const {hashPassword}=await import('./auth');const hash=await hashPassword(password);if(!db.prepare('DELETE FROM google_setups WHERE token_hash=? AND expires>? AND epoch=?').run(digest(token),Date.now(),authPolicy().epoch).changes)throw Error('Google setup expired.');
 const result=await registerAccount({username,password:'',verifiedPasswordHash:hash,email:row.email,emailVerified:true,googleSubject:row.subject,displayName:row.name,grantEpoch:row.epoch,deviceContext:device,sessionMeta:identityMeta(req)});const res=challengeResponse({...result,newAccount:true},req,device);identityCookie(res,'chatbox_google_setup','',req,0);return res;
}
