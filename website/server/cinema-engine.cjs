'use strict';
const {randomUUID}=require('node:crypto');
const {performance}=require('node:perf_hooks');
const now=()=>performance.timeOrigin+performance.now();
const STATES=new Set(['unselected','checking','different','preparing','ready','error','disconnected','advertising']);
class Cinema {
 constructor(saved=null,clock=now){
  this.clock=clock;this.generation=randomUUID();this.sourceGeneration=randomUUID();this.source=null;this.sourceLink='';this.revision=0;this.playbackRevision=0;this.members=new Map();this.ids=new Map();this.mode='paused';this.position=0;this.executeAt=clock();this.commandId=null;this.resumeAfterBuffer=false;
  if(saved?.source&&(saved.source.kind!=='local'||Number.isFinite(saved.source.duration))){this.source=saved.source;this.position=Math.max(0,Number(saved.position)||0);}
 }
 time(at=this.clock()){return this.position+(this.mode==='playing'?Math.max(0,at-this.executeAt)/1000:0);}
 snapshot(){return {generation:this.generation,sourceGeneration:this.sourceGeneration,source:this.source,sourceLink:this.sourceLink,revision:this.revision,playbackRevision:this.playbackRevision,mode:this.mode,position:this.position,executeAt:this.executeAt,commandId:this.commandId,serverTime:this.clock(),members:[...this.members].map(([userId,m])=>({userId,...m})),waiting:this.waiting()};}
 setLink(uid,b,canSource){if(!canSource)throw Error('Source permission required.');this.checkEnvelope(b);if(!this.members.has(uid))throw Error('Enter Cinema first.');if(typeof b.link!=='string'||b.link.length>4096)throw Error('Invalid source link.');this.sourceLink=b.link;this.revision++;if(!b.link.trim())this.setSource(uid,{...b,source:null},true);}
 waiting(){return [...this.members].filter(([,m])=>!m.background&&m.state!=='ready').map(([userId,m])=>({userId,state:m.state}));}
 hold(resume=false){if(this.mode!=='playing')return false;this.resumeAfterBuffer=resume;this.position=this.time();this.mode='waiting';this.executeAt=this.clock();this.playbackRevision++;this.commandId=randomUUID();return true;}
 join(uid,visible=true){if(this.members.has(uid)){this.visibility(uid,visible);return;}this.members.set(uid,{state:'unselected',...(!visible?{background:true}:{})});if(this.source&&visible)this.hold();this.revision++;}
 visibility(uid,visible){const member=this.members.get(uid);if(!member)throw Error('Enter Cinema first.');if(!!member.background===!visible)return;const next={...member};if(visible)delete next.background;else next.background=true;this.members.set(uid,next);if(visible&&this.source&&member.state!=='ready')this.hold(true);if(!visible&&this.mode==='waiting'&&!this.waiting().length)this.resumeAfterBuffer=true;this.resumeBuffered();this.revision++;}
 leave(uid){if(this.members.delete(uid)){this.resumeBuffered();this.revision++;}}
 resumeBuffered(){if(this.mode!=='waiting'||!this.resumeAfterBuffer||this.waiting().length||!this.members.size)return;this.resumeAfterBuffer=false;this.mode='playing';this.executeAt=this.clock()+700;this.playbackRevision++;this.commandId=randomUUID();}
 disconnected(uid,canControl=false){if(!this.members.has(uid))return;if(canControl){this.position=this.time();this.mode='paused';this.resumeAfterBuffer=false;this.executeAt=this.clock();this.playbackRevision++;this.commandId=randomUUID();}this.members.delete(uid);this.resumeBuffered();this.revision++;}
 checkEnvelope(b){if(b.generation!==this.generation||b.sourceGeneration!==this.sourceGeneration)throw Error('This source has changed.');}
 report(uid,b){this.checkEnvelope(b);if(!this.members.has(uid))throw Error('Enter Cinema first.');if(!STATES.has(b.state))throw Error('Invalid readiness.');if(b.playbackRevision!==undefined&&b.playbackRevision!==this.playbackRevision)return false;let state=b.state;
  if(this.source?.kind==='local'&&state==='ready'&&(!Number.isFinite(b.duration)||Math.abs(b.duration-this.source.duration)>1))state='different';
  if(this.source?.kind==='youtube'&&state==='ready'&&b.videoId!==this.source.videoId)state='different';
  if(this.source?.kind==='direct'&&state==='ready'&&b.url!==this.source.url)state='different';
  if(!this.source&&state==='ready')state='unselected';
  if(state==='ready'&&b.playerReady!==true)state='preparing';
  const duration=this.source&&Number.isFinite(b.duration)&&b.duration>0&&b.duration<=864000?b.duration:undefined;
  const buffered=Array.isArray(b.buffered)?b.buffered.slice(0,32).filter(r=>Array.isArray(r)&&r.length===2&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=r[0]&&r[1]<=864000).map(r=>r.map(n=>Math.round(n*10)/10)):[];
  const next={state,...(this.members.get(uid).background?{background:true}:{}),...(duration===undefined?{}:{duration}),buffered};
  if(JSON.stringify(this.members.get(uid))===JSON.stringify(next))return false;
  this.members.set(uid,next);if(state!=='ready'&&this.source&&!next.background)this.hold(state==='preparing'||state==='advertising');
  this.resumeBuffered();
  this.revision++;return true;
 }
 setSource(uid,b,canSource){if(!canSource)throw Error('Source permission required.');this.checkEnvelope(b);if(!this.members.has(uid))throw Error('Enter Cinema first.');
  if(b.link!==undefined&&b.link!==this.sourceLink)throw Error('Movie link has changed.');
  let source;if(b.source?.kind==='local'&&Number.isFinite(b.source.duration)&&b.source.duration>0&&b.source.duration<=864000)source={kind:'local',duration:b.source.duration};
  else if(b.source===null)source=null;
  else if(b.source?.kind==='direct'&&typeof b.source.url==='string'&&b.source.url.length<=4096){let u;try{u=new URL(b.source.url);}catch{throw Error('Invalid media URL.');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Use an HTTP or HTTPS media URL.');source={kind:'direct',url:u.href,label:typeof b.source.label==='string'?b.source.label.slice(0,120):'',provider:b.source.provider==='aparat'?'aparat':'direct'};}
  else if(b.source?.kind==='youtube'&&/^[\w-]{11}$/.test(b.source.videoId))source={kind:'youtube',videoId:b.source.videoId};else throw Error('Unsupported source.');
  this.resumeAfterBuffer=false;this.source=source;this.sourceGeneration=randomUUID();this.mode='paused';this.position=0;this.executeAt=this.clock();this.playbackRevision++;this.commandId=randomUUID();this.ids.clear();for(const uid of this.members.keys())this.members.set(uid,{state:'unselected',...(this.members.get(uid).background?{background:true}:{})});this.revision++;
 }
 command(uid,b,canControl){if(!canControl)throw Error('Playback permission required.');this.checkEnvelope(b);if(!this.members.has(uid))throw Error('Enter Cinema first.');
  if(typeof b.commandId!=='string'||!/^[\w-]{16,100}$/.test(b.commandId))throw Error('Invalid command ID.');if(this.ids.has(b.commandId))return false;
  if(b.playbackRevision!==this.playbackRevision)throw Error('Playback changed. Please try again.');
  if(!['play','pause','seek','stop'].includes(b.action)||!this.source)throw Error('Choose a source first.');
  if(b.action==='play'&&(!this.members.size||this.waiting().length))throw Error('Waiting for all Cinema participants.');
  const pos=b.action==='stop'?0:b.action==='seek'?Number(b.position):this.time(this.clock()+Math.min(1000,Math.max(500,Number(b.lead)||700)));
  if(!Number.isFinite(pos)||pos<0||pos>864000)throw Error('Invalid position.');
  this.resumeAfterBuffer=false;
  this.position=pos;this.executeAt=this.clock()+Math.min(1000,Math.max(500,Number(b.lead)||700));
  this.mode=b.action==='play'?'playing':b.action==='pause'||b.action==='stop'?'paused':this.mode==='playing'?'playing':'paused';
  if(b.action==='seek'){
   // Old readiness belongs to the previous playhead. Each member must confirm
   // the new position before an in-progress movie resumes.
   this.resumeAfterBuffer=this.mode==='playing';if(this.resumeAfterBuffer)this.mode='waiting';
   for(const [id,m] of this.members)this.members.set(id,{...m,state:m.state==='ready'?'preparing':m.state});
  }
  this.playbackRevision++;this.revision++;this.commandId=b.commandId;this.ids.set(b.commandId,true);if(this.ids.size>256)this.ids.delete(this.ids.keys().next().value);return true;
 }
}
module.exports={Cinema,now};
