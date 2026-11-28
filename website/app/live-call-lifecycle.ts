export type LivePhase='ringing'|'connecting'|'connected'|'reconnecting';
type Session={members:{user_id:string;state:string;audio_state?:string}[];invites:{state:string}[]};
export function livePhase(call:Session,uid:string,mediaReady:boolean,audioBlocked:boolean,receivedAudio:boolean,started:boolean):LivePhase{
 const peers=call.members.filter(m=>m.user_id!==uid);
 if(!started&&!peers.length&&call.invites.some(i=>i.state==='ringing'))return 'ringing';
 if(mediaReady&&!audioBlocked&&peers.some(m=>m.state==='connected')&&(receivedAudio||started||peers.every(m=>m.audio_state==='muted')))return 'connected';
 return started?'reconnecting':'connecting';
}
export function livePhaseLabel(phase:LivePhase,fa:boolean,audioPreparing=false){if(phase==='connecting'&&audioPreparing)return fa?'در حال آماده‌کردن صدا…':'Preparing audio…';return ({ringing:['در حال زنگ خوردن…','Ringing…'],connecting:['در حال وصل‌شدن تماس…','Connecting call…'],reconnecting:['در حال وصل‌شدن دوباره…','Reconnecting…'],connected:['تماس برقرار است','Connected']} as const)[phase][fa?0:1];}
