import {randomUUID} from 'node:crypto';
import type {getDbConnection} from './db';
type DB=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<DB>();
function schema(db:DB){if(ready.has(db))return;db.exec('CREATE TABLE IF NOT EXISTS channel_invite_limits(channel_id TEXT NOT NULL,recipient_user_id TEXT NOT NULL,next_allowed_at INTEGER NOT NULL DEFAULT 0,lease_until INTEGER NOT NULL DEFAULT 0,claim TEXT,PRIMARY KEY(channel_id,recipient_user_id))');ready.add(db);}
export function channelInviteCooldowns(db:DB,id:string,now=Date.now()):Record<string,string>{schema(db);return Object.fromEntries((db.prepare('SELECT recipient_user_id,next_allowed_at FROM channel_invite_limits WHERE channel_id=? AND next_allowed_at>?').all(id,now) as {recipient_user_id:string;next_allowed_at:number}[]).map(r=>[r.recipient_user_id,new Date(r.next_allowed_at).toISOString()]));}
// A short lease serializes concurrent sends without holding the DB write lock
// while createMessage obtains that same lock. Only successful sends start 30 min.
export function claimChannelInvite(db:DB,id:string,recipient:string,now=Date.now()){
 schema(db);const token=randomUUID();const result=db.prepare('INSERT INTO channel_invite_limits(channel_id,recipient_user_id,lease_until,claim) VALUES(?,?,?,?) ON CONFLICT(channel_id,recipient_user_id) DO UPDATE SET lease_until=excluded.lease_until,claim=excluded.claim WHERE channel_invite_limits.next_allowed_at<=? AND channel_invite_limits.lease_until<=?').run(id,recipient,now+60000,token,now,now);return result.changes?token:null;
}
export function finishChannelInvite(db:DB,id:string,recipient:string,token:string,sent:boolean,now=Date.now()){
 schema(db);db.prepare('UPDATE channel_invite_limits SET next_allowed_at=?,lease_until=0,claim=NULL WHERE channel_id=? AND recipient_user_id=? AND claim=?').run(sent?now+30*60000:0,id,recipient,token);
}
