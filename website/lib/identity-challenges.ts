import {randomInt,timingSafeEqual} from 'node:crypto';
import {identityDb,authPolicy,digest,newOpaqueToken,rateLimit} from './identity-store';
import {sendIdentityCode} from './identity-mail';
export type ChallengePurpose='register'|'legacy'|'login'|'reset';
export type Challenge={token_hash:string;purpose:ChallengePurpose;user_id:string|null;email:string;payload:string;expires:number;resend_at:number;attempts:number;epoch:number;consumed:number;code_hash:string};
export function loadChallenge(token:string,forResend=false){if(!/^[A-Za-z0-9_-]{43}$/.test(token))throw Error('Invalid verification request.');const row=identityDb().prepare('SELECT * FROM identity_challenges WHERE token_hash=?').get(digest(token)) as Challenge|undefined;const p=authPolicy();if(!row||row.consumed||row.epoch!==p.epoch||p.national||row.expires+(forResend?600000:0)<Date.now()||row.attempts>=5)throw Error('Verification expired. Start again.');return row;}
export async function issueChallenge(input:{purpose:ChallengePurpose;userId?:string;email:string;payload:unknown;ip:string;deliver?:boolean}){
 const policy=authPolicy();if(policy.national)throw Error('Email verification is temporarily disabled in national mode.');
 rateLimit('email:'+input.email);rateLimit('email-ip:'+input.ip,20);
 const token=newOpaqueToken(),code=String(randomInt(1000000)).padStart(6,'0'),now=Date.now(),db=identityDb();
 db.prepare('DELETE FROM identity_challenges WHERE expires<?').run(now-86400000);
 // Store only a token-salted hash, never the code or a plaintext password.
 db.prepare('INSERT INTO identity_challenges(token_hash,purpose,user_id,email,code_hash,payload,expires,resend_at,epoch) VALUES(?,?,?,?,?,?,?,?,?)').run(digest(token),input.purpose,input.userId||null,input.email,digest(token+':'+code),JSON.stringify(input.payload),now+300000,now+60000,policy.epoch);
 try{if(input.deliver!==false)await sendIdentityCode(input.email,code,{purpose:input.purpose,username:input.userId?(db.prepare('SELECT username FROM users WHERE id=?').get(input.userId) as {username:string}|undefined)?.username:String((input.payload as {username?:string})?.username||'')});}catch(e){if(input.purpose!=='reset'){db.prepare('DELETE FROM identity_challenges WHERE token_hash=?').run(digest(token));throw e;}console.error('ChatBox recovery email delivery failed:',(e as {code?:string;responseCode?:number}).code||'SMTP_ERROR',(e as {responseCode?:number}).responseCode||'');/* The public recovery response never reveals account existence or SMTP status. */}
 if(authPolicy().epoch!==policy.epoch)throw Error('Sign-in policy changed. Start again.');
 return {emailChallenge:true as const,challengeToken:token,purpose:input.purpose,email:input.email.replace(/^(.).+(@.*)$/,'$1•••$2'),expiresAt:new Date(now+300000).toISOString(),resendAvailableAt:new Date(now+60000).toISOString()};
}
export async function resendChallenge(token:string,ip:string){
 const row=loadChallenge(token,true),db=identityDb();if(Date.now()<row.resend_at)throw Error('Wait 60 seconds before requesting another code.');
 // Claim before awaiting SMTP: two concurrent retries must not send two codes.
 if(!db.prepare('UPDATE identity_challenges SET consumed=1 WHERE token_hash=? AND consumed=0 AND resend_at<=?').run(row.token_hash,Date.now()).changes)throw Error('A new code is already being requested.');
 try{return await issueChallenge({purpose:row.purpose,userId:row.user_id||undefined,email:row.email,payload:JSON.parse(row.payload),ip,deliver:!(row.purpose==='reset'&&!row.user_id)});}
 catch(error){db.prepare('UPDATE identity_challenges SET consumed=0 WHERE token_hash=? AND epoch=? AND expires>?').run(row.token_hash,authPolicy().epoch,Date.now());throw error;}
}
export function checkChallengeCode(token:string,code:string,purpose?:ChallengePurpose){const db=identityDb(),row=loadChallenge(token);if(purpose&&row.purpose!==purpose)throw Error('This code belongs to a different verification request.');db.prepare('UPDATE identity_challenges SET attempts=attempts+1 WHERE token_hash=?').run(row.token_hash);if(!/^\d{6}$/.test(code)||!timingSafeEqual(Buffer.from(digest(token+':'+code),'hex'),Buffer.from(row.code_hash,'hex')))throw Error('Incorrect verification code.');return row;}
export function consumeChallenge(row:Challenge){const p=authPolicy();if(p.national||p.epoch!==row.epoch)throw Error('Sign-in policy changed. Start again.');const result=identityDb().prepare('UPDATE identity_challenges SET consumed=1 WHERE token_hash=? AND consumed=0 AND attempts<=5 AND expires>? AND epoch=?').run(row.token_hash,Date.now(),p.epoch);if(!result.changes)throw Error('This code was already used or expired.');}
