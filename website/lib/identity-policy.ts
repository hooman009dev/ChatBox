import domains from '../server/data/disposable-email/domains.json';
import {domainToASCII} from 'node:url';
import {getDbConnection} from './db';
const disposable=new Set(domains),ready=new WeakSet<object>();
type Db=ReturnType<typeof getDbConnection>;
export function identityPolicyDb(db:Db=getDbConnection()){
 if(!ready.has(db)){db.exec(`CREATE TABLE IF NOT EXISTS identity_domain_rules(domain TEXT PRIMARY KEY,mode TEXT NOT NULL CHECK(mode IN ('allow','deny')));
 CREATE TABLE IF NOT EXISTS username_blacklist(username TEXT PRIMARY KEY,error_mode TEXT NOT NULL CHECK(error_mode IN ('taken','unacceptable')));`);ready.add(db);}return db;
}
export function normalizedDomain(input:string){const domain=domainToASCII(input.trim().toLowerCase().replace(/\.$/,''));if(domain.length>253||!domain.includes('.')||!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(domain)||domain.split('.').some(x=>!x||x.length>63||x.startsWith('-')||x.endsWith('-')))throw Error('Enter a valid email domain.');return domain;}
export function isDisposableEmail(email:string){
 const domain=normalizedDomain(email.slice(email.lastIndexOf('@')+1)),db=identityPolicyDb(),parts=domain.split('.');
 // The most specific explicit rule wins; an allowed parent may correct a
 // historical false positive, without matching unrelated suffix lookalikes.
 for(let i=0;i<parts.length-1;i++){const rule=db.prepare('SELECT mode FROM identity_domain_rules WHERE domain=?').get(parts.slice(i).join('.')) as {mode:string}|undefined;if(rule)return rule.mode==='deny';}
 return parts.some((_,i)=>i<parts.length-1&&disposable.has(parts.slice(i).join('.')));
}
export function assertPermanentEmail(email:string){if(isDisposableEmail(email))throw Object.assign(Error('Use a permanent email address. Temporary email addresses are not accepted.'),{code:'DISPOSABLE_EMAIL'});}
export function assertSelectableUsername(username:string,db:Db=getDbConnection()){
 const rule=identityPolicyDb(db).prepare('SELECT error_mode FROM username_blacklist WHERE username=?').get(username.trim().replace(/^@+/, '').toLowerCase()) as {error_mode:string}|undefined;
 if(rule)throw Object.assign(Error(rule.error_mode==='taken'?'This username is already taken.':'This username is not allowed.'),{code:rule.error_mode==='taken'?'USERNAME_TAKEN':'USERNAME_NOT_ALLOWED'});
}
