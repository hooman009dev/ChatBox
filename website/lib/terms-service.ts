import {randomBytes,createHash} from 'node:crypto';
import type {NextRequest} from 'next/server';
import {getDbConnection} from './db';
import {TERMS_VERSION} from './terms-content';
const ready=new WeakSet<object>(),hash=(s:string)=>createHash('sha256').update(s).digest('hex');
function db(){const d=getDbConnection();if(!ready.has(d)){d.exec(`CREATE TABLE IF NOT EXISTS terms_acceptance_grants(token_hash TEXT PRIMARY KEY,version TEXT NOT NULL,accepted_at TEXT NOT NULL,expires INTEGER NOT NULL);CREATE TABLE IF NOT EXISTS account_terms_acceptance(user_id TEXT NOT NULL,version TEXT NOT NULL,accepted_at TEXT NOT NULL,PRIMARY KEY(user_id,version));`);ready.add(d);}return d;}
export function acceptedTerms(req:NextRequest){const token=req.cookies.get('chatbox_terms')?.value;if(!token||token.length>100)return false;return Boolean(db().prepare('SELECT 1 FROM terms_acceptance_grants WHERE token_hash=? AND version=? AND expires>?').get(hash(token),TERMS_VERSION,Date.now()));}
export function assertTermsAccepted(req:NextRequest){if(!acceptedTerms(req))throw Object.assign(Error('Review and accept the CupTalk terms before creating an account.'),{code:'TERMS_REQUIRED'});}
export function issueTermsGrant(){const token=randomBytes(32).toString('base64url'),now=Date.now();db().prepare('DELETE FROM terms_acceptance_grants WHERE expires<=?').run(now);db().prepare('INSERT INTO terms_acceptance_grants VALUES(?,?,?,?)').run(hash(token),TERMS_VERSION,new Date(now).toISOString(),now+365*86400000);return token;}
export function bindTermsAcceptance(req:NextRequest,userId:string){if(!acceptedTerms(req))return;const row=db().prepare('SELECT accepted_at FROM terms_acceptance_grants WHERE token_hash=?').get(hash(req.cookies.get('chatbox_terms')!.value)) as {accepted_at:string};db().prepare('INSERT OR IGNORE INTO account_terms_acceptance VALUES(?,?,?)').run(userId,TERMS_VERSION,row.accepted_at);}
