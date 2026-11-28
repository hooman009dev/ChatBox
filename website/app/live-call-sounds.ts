export type CallSound='incoming'|'outgoing'|'connect'|'busy'|'end';
/** Reuse the original call recordings. One loop and one cue per call surface. */
export class LiveCallSounds{
 private buffers=new Map<CallSound,Promise<AudioBuffer>>();
 private loopKind:CallSound|null=null;
 private loopNode:AudioBufferSourceNode|null=null;
 private cueNode:AudioBufferSourceNode|null=null;
 private fallback:HTMLAudioElement|null=null;
 private loopVersion=0;private cueVersion=0;private closed=false;private loadingLoop=-1;
 constructor(private getContext:()=>AudioContext|null){}
 private warmed=false;
 unlock(){const ctx=this.getContext();if(ctx){
  // iOS requires a source to be started inside the actual touch/click gesture;
  // resuming a context alone may leave a later incoming recording inaudible.
  if(!this.warmed||ctx.state!=='running')try{const source=ctx.createBufferSource();source.buffer=ctx.createBuffer(1,1,ctx.sampleRate);source.connect(ctx.destination);source.onended=()=>source.disconnect();source.start(0);this.warmed=true;}catch{}
  if(ctx.state!=='running'&&ctx.state!=='closed')void ctx.resume().then(()=>{if(this.loopKind&&!this.loopNode)this.startLoop(this.loopKind,this.loopVersion);}).catch(()=>{});
  else if(ctx.state==='running'&&this.loopKind&&!this.loopNode)this.startLoop(this.loopKind,this.loopVersion);
  if(this.warmed)for(const kind of ['incoming','outgoing'] as const)void this.buffer(kind,ctx).catch(()=>{});
 }if(this.fallback?.paused)void this.fallback.play().catch(()=>{});}
 private buffer(kind:CallSound,ctx:AudioContext){let pending=this.buffers.get(kind);if(!pending){pending=fetch(`/audio/calls/call_${kind}.mp3`,{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Call sound unavailable');return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b)).catch(e=>{this.buffers.delete(kind);throw e;});this.buffers.set(kind,pending);}return pending;}
 private async node(kind:CallSound,loop:boolean,valid:()=>boolean){const ctx=this.getContext();if(!ctx){if(!valid())return null;this.fallback?.pause();const a=new Audio(`/audio/calls/call_${kind}.mp3`);a.loop=loop;a.volume=.6;this.fallback=a;void a.play().catch(()=>{});return null;}try{const b=await this.buffer(kind,ctx);if(!valid()||ctx.state!=='running')return null;const node=ctx.createBufferSource(),gain=ctx.createGain();node.buffer=b;node.loop=loop;gain.gain.value=.6;node.connect(gain);gain.connect(ctx.destination);node.onended=()=>{node.disconnect();gain.disconnect();};node.start();return node;}catch{return null;}}
 private startLoop(kind:CallSound,version:number){if(this.loadingLoop===version||this.loopNode)return;this.loadingLoop=version;void this.node(kind,true,()=>!this.closed&&this.loopVersion===version&&this.loopKind===kind).then(node=>{if(this.loopVersion===version&&!this.closed){this.loopNode?.stop();this.loopNode=node;}else node?.stop();}).finally(()=>{if(this.loadingLoop===version)this.loadingLoop=-1;});}
 loop(kind:'incoming'|'outgoing'|null){if(this.loopKind===kind)return;this.loopKind=kind;const version=++this.loopVersion;this.loopNode?.stop();this.loopNode=null;this.fallback?.pause();this.fallback=null;if(kind){this.cueVersion++;this.cueNode?.stop();this.cueNode=null;this.startLoop(kind,version);}}
 cue(kind:'connect'|'busy'|'end'){this.loop(null);const version=++this.cueVersion;this.cueNode?.stop();this.cueNode=null;void this.node(kind,false,()=>!this.closed&&this.cueVersion===version).then(node=>{if(this.cueVersion===version&&!this.closed)this.cueNode=node;else node?.stop();});}
 dispose(){this.closed=true;this.loop(null);this.cueVersion++;this.cueNode?.stop();this.cueNode=null;this.fallback?.pause();this.fallback=null;}
}
