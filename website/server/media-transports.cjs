'use strict';
// Legacy clients keep one send and one combined receive transport. Native
// Android can split audio (service lifetime) and display video (UI lifetime).
function transportRole(transports,direction,role){
 if(!['send','recv'].includes(direction))throw Error('Invalid transport direction.');
 if(direction==='send'&&role!==undefined&&role!=='screen-audio')throw Error('Invalid send role.');
 if(direction==='recv'&&role!==undefined&&!['audio','display'].includes(role))throw Error('Invalid receive role.');
 const selected=direction==='send'?(role||'send'):(role||'combined'),existing=[...transports.values()];
 if(existing.some(t=>t.appData.direction===direction&&t.appData.role===selected))throw Error('Media transport already exists.');
 const receives=existing.filter(t=>t.appData.direction==='recv');
 if(direction==='recv'&&receives.some(t=>!role||t.appData.role==='combined'))throw Error('Cannot mix combined and split receive transports.');
 // At most two send transports (main and isolated playback capture) and two
 // receive transports (native audio and disposable UI video).
 if(existing.length>=4)throw Error('Media transport limit reached.');
 return {direction,role:selected};
}
function acceptsMedia(transport,kind){return transport?.appData.direction==='recv'&&(transport.appData.role==='combined'||transport.appData.role==='audio'&&kind==='audio'||transport.appData.role==='display'&&kind==='video');}
module.exports={transportRole,acceptsMedia};
