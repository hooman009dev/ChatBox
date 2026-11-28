import {getDbConnection} from './db';
type DB=ReturnType<typeof getDbConnection>;
const ready=new WeakSet<DB>();
export function ensureUserFeatures(db:DB){if(ready.has(db))return;db.exec('CREATE TABLE IF NOT EXISTS user_features(user_id TEXT PRIMARY KEY,premium INTEGER NOT NULL DEFAULT 0,profile_locked INTEGER NOT NULL DEFAULT 0)');ready.add(db);}
export function userFeatures(id:string,db=getDbConnection()){ensureUserFeatures(db);const row=db.prepare('SELECT premium,profile_locked FROM user_features WHERE user_id=?').get(id) as {premium:number;profile_locked:number}|undefined;return {premium:!!row?.premium,profileLocked:!!row?.profile_locked};}
export function requirePremiumCall(ids:string[]){if(ids.length<2||ids.some(id=>!userFeatures(id).premium))throw Error('Both participants must be Premium to call.');}
