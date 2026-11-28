import type { getDbConnection } from './db';
import { cleanDeviceSignals, scoreDeviceMatch } from './device-ban-policy';
type DB=ReturnType<typeof getDbConnection>;

/** Similarity is a protective guard, never proof for banning another user. */
export function sessionDeviceRelation(db:DB,userId:string,currentId:string,targetId:string) {
  if(currentId===targetId)return {sameDeviceAsCurrent:true,highDeviceSimilarity:false};
  if(!db.prepare("SELECT 1 FROM sqlite_master WHERE name='device_session_bindings'").get())return {sameDeviceAsCurrent:false,highDeviceSimilarity:false};
  const rows=db.prepare(`SELECT b.session_id,b.device_id,o.signals_json FROM device_session_bindings b LEFT JOIN device_observations o ON o.user_id=b.user_id AND o.device_id=b.device_id WHERE b.user_id=? AND b.session_id IN (?,?)`).all(userId,currentId,targetId) as {session_id:string;device_id:string;signals_json:string|null}[];
  const current=rows.find(r=>r.session_id===currentId),target=rows.find(r=>r.session_id===targetId);
  const parse=(raw:string|null)=>{try{return cleanDeviceSignals(JSON.parse(raw||'{}'));}catch{return {};}};
  const sameDeviceAsCurrent=Boolean(current&&target&&current.device_id===target.device_id);
  const highDeviceSimilarity=Boolean(current&&target&&!sameDeviceAsCurrent&&scoreDeviceMatch(parse(current.signals_json),parse(target.signals_json),'','').level==='high');
  return {sameDeviceAsCurrent,highDeviceSimilarity};
}
