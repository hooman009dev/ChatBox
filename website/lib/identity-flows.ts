import {assertTermsAccepted} from './terms-service';
import {assertPermanentEmail,assertSelectableUsername} from './identity-policy';
import {withDbTransaction} from './db';
import type {NextRequest} from 'next/server';
import {getAuthSessionFromRequest,getAuthUserFromRequest,hashPassword,assertPasswordOrThrow,assertUsernameOrThrow} from './auth';
import {loginAccount,registerAccount} from './chat-service';
import {identityDb,authPolicy,normalizeEmail,emailOwner,emailAccount,digest,saveEmail,rateLimit,newOpaqueToken,setEmailLoginPolicy} from './identity-store';
import {issueChallenge,checkChallengeCode,consumeChallenge,resendChallenge} from './identity-challenges';
import {identityContext,identityMeta,boundEmailToken} from './identity-http';
import {assertSensitiveSessionUnlocked} from './security-service';
export async function startEmailRegistration(req:NextRequest,body:any){
 assertTermsAccepted(req);
 const email=normalizeEmail(body.email),username=assertUsernameOrThrow(String(body.username||''));assertPasswordOrThrow(String(body.password||''));
 assertPermanentEmail(email);assertSelectableUsername(username);
 const device=identityContext(req,body.deviceSignals),sessionMeta=identityMeta(req);rateLimit('register-ip:'+sessionMeta.ipAddress,10);
 if(emailOwner(email)||identityDb().prepare('SELECT 1 FROM users WHERE username_lower=?').get(username))throw Error('Username or email is already associated with an account.');
 if(authPolicy().national){const result=await registerAccount({email,username,password:body.password,displayName:body.displayName,previousInitialTheme:body.previousInitialTheme,deviceContext:device,sessionMeta});return {result,device};}
 const passwordHash=await hashPassword(body.password);
 const result=await issueChallenge({purpose:'register',email,ip:sessionMeta.ipAddress,payload:{username,passwordHash,displayName:String(body.displayName||'').slice(0,80),previousInitialTheme:body.previousInitialTheme,deviceHash:digest(device.token)}});
 // Registration does not create a session or a user before the email is proved.
 return {result,device};
}
export async function emailAction(req:NextRequest,body:any){
 const device=identityContext(req,body.deviceSignals),meta=identityMeta(req),db=identityDb();
 if(body.action==='resend')return {result:await resendChallenge(boundEmailToken(req,body),meta.ipAddress),device};
 if(body.action==='legacy'){
  const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);if(!user||!session)throw Error('Sign in first.');
  // Auth rejects denied/code-blocked sessions; allow first email for allow_ask_trusted.
  // Legacy onboarding is available to the authenticated owner, but replacing an
  // already verified email is a sensitive operation.
  if(emailAccount(user.id)?.verified_at)assertSensitiveSessionUnlocked({userId:user.id,currentSessionId:session.id});
  const email=normalizeEmail(body.email);assertPermanentEmail(email);const owner=emailOwner(email);if(owner&&owner.user_id!==user.id)throw Error('This email is already associated with an account.');
  if(authPolicy().national){const current=emailAccount(user.id);saveEmail(user.id,email,Boolean(current?.verified_at&&current.email===email));return {result:{ok:true,emailSaved:true,nationalMode:true},device};}
  return {result:await issueChallenge({purpose:'legacy',userId:user.id,email,ip:meta.ipAddress,payload:{sessionId:session.id,previousEmail:emailAccount(user.id)?.email||'',previousVerifiedAt:emailAccount(user.id)?.verified_at||null}}),device};
 }
 if(body.action==='policy'){
  const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);if(!user||!session)throw Error('Sign in first.');assertSensitiveSessionUnlocked({userId:user.id,currentSessionId:session.id});
  if(authPolicy().national)throw Error('Login settings are managed by national mode.');
  if(!['always','new_device','never'].includes(body.policy))throw Error('Invalid login policy.');
  setEmailLoginPolicy(user.id,body.policy);return {result:{ok:true},device};
 }
 if(body.action==='reset-request'){
  if(authPolicy().national)throw Error('Password recovery by email is unavailable in national mode.');
  const email=normalizeEmail(body.email);rateLimit('reset-ip:'+meta.ipAddress,10);const owner=emailOwner(email),account=owner&&emailAccount(owner.user_id);
  if(account?.verified_at){const user=db.prepare('SELECT password_hash FROM users WHERE id=? AND (banned_at IS NULL)').get(owner!.user_id) as {password_hash:string}|undefined;
   if(user)return {result:await issueChallenge({purpose:'reset',userId:owner!.user_id,email,ip:meta.ipAddress,payload:{passwordHash:user.password_hash}}),device};}
  return {result:await issueChallenge({purpose:'reset',email,ip:meta.ipAddress,payload:{dummy:true},deliver:false}),device};
 }
 if(body.action!=='verify')throw Error('Invalid verification action.');
 const token=boundEmailToken(req,body),row=checkChallengeCode(token,String(body.code||''),body.purpose),payload=JSON.parse(row.payload);
 if(row.purpose==='legacy'){
  const user=await getAuthUserFromRequest(req),session=await getAuthSessionFromRequest(req);if(!user||user.id!==row.user_id||!session||session.id!==payload.sessionId)throw Error('Sign in again to verify this email.');
  db.transaction(()=>{const current=emailAccount(user.id);if((current?.email||'')!==payload.previousEmail||(current?.verified_at||null)!==payload.previousVerifiedAt)throw Error('Your email changed. Request a new verification code.');if(current?.verified_at)assertSensitiveSessionUnlocked({userId:user.id,currentSessionId:session.id});consumeChallenge(row);saveEmail(user.id,row.email,true);})();return {result:{ok:true},device};
 }
 if(row.purpose==='register'){
  consumeChallenge(row);
  const result=await registerAccount({username:payload.username,password:'',verifiedPasswordHash:payload.passwordHash,email:row.email,emailVerified:true,grantEpoch:row.epoch,displayName:payload.displayName,previousInitialTheme:payload.previousInitialTheme,deviceContext:device,sessionMeta:meta});return {result:{...result,newAccount:true},device};
 }
 const user=db.prepare('SELECT id,username_lower,password_hash FROM users WHERE id=?').get(row.user_id) as {id:string;username_lower:string;password_hash:string}|undefined;
 if(!user||user.password_hash!==payload.passwordHash)throw Error('Account changed. Start verification again.');
 if(row.purpose==='login'){
  if(!payload.deviceHash||payload.deviceHash!==digest(device.token))throw Error('Continue sign-in from the same browser.');consumeChallenge(row);
  return {result:await loginAccount({username:user.username_lower,password:'',identityProof:{userId:user.id,passwordHash:user.password_hash},emailProof:true,deviceContext:device,sessionMeta:meta}),device};
 }
 assertPasswordOrThrow(String(body.password||''));if(body.password!==body.confirmPassword)throw Error('Passwords do not match.');const passwordHash=await hashPassword(body.password);
 await withDbTransaction(()=>{consumeChallenge(row);if(!db.prepare('UPDATE users SET password_hash=? WHERE id=? AND password_hash=?').run(passwordHash,user.id,payload.passwordHash).changes)throw Error('Account changed. Start again.');db.prepare('DELETE FROM sessions WHERE user_id=? AND id NOT IN (SELECT session_id FROM admin_delegations)').run(user.id);db.prepare('DELETE FROM email_devices WHERE user_id=?').run(user.id);db.prepare('DELETE FROM session_authority WHERE user_id=?').run(user.id);db.prepare('DELETE FROM identity_challenges WHERE user_id=?').run(user.id);});
 return {result:{ok:true,passwordReset:true},device};
}
