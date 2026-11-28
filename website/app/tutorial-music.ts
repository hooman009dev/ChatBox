/** Original 16-bar, 80 BPM instrumental. All sound is synthesized on this device. */
export const MUSIC_BPM = 80;
export const MUSIC_STEPS = 16 * 16;
export const MUSIC_STEP_SECONDS = 60 / MUSIC_BPM / 4;
type BeatEvent = { kind:"kick"|"snare"|"hat"|"bass"|"chord"|"key"; offset:number; notes:number[]; gain:number; length:number };
const chords = [[57,60,64,67,71], [53,57,60,64,67], [48,55,59,62,64], [55,59,62,64,69]];
export function beatEvents(step:number): BeatEvent[] {
  const bar = Math.floor(step / 16) % 16, tick = step % 16, chord = chords[Math.floor(bar / 2) % 4];
  const events: BeatEvent[] = [];
  if ([0,6,10].includes(tick) || (bar % 4 === 3 && tick === 14)) events.push({kind:"kick",offset:0,notes:[],gain:.36,length:.32});
  if (tick === 4 || tick === 12) events.push({kind:"snare",offset:.012,notes:[],gain:.12,length:.15});
  if (tick % 2 === 0 || (bar % 2 === 1 && tick === 15)) events.push({kind:"hat",offset:tick % 4 === 2 ? .025 : 0,notes:[],gain:tick % 4 === 0 ? .035 : .022,length:.055});
  if ([0,6,10].includes(tick)) events.push({kind:"bass",offset:.009,notes:[chord[0]-24+(tick===10?12:0)],gain:.13,length:tick===0?.72:.38});
  if (tick === 0) events.push({kind:"chord",offset:.018,notes:chord,gain:.028,length:2.65});
  if ([2,6,10,14].includes(bar) && [3,9].includes(tick)) events.push({kind:"key",offset:.02,notes:[chord[tick===3?2:3]+12],gain:.018,length:.7});
  return events;
}
const frequency = (midi:number) => 440 * 2 ** ((midi-69)/12);
export function createBeatNoise(context:BaseAudioContext) {
  const buffer = context.createBuffer(1,context.sampleRate*.5,context.sampleRate), data = buffer.getChannelData(0);
  let seed = 8421;
  for (let i=0;i<data.length;i++) { seed=(Math.imul(seed,1664525)+1013904223)>>>0; data[i]=seed/2147483648-1; }
  return buffer;
}
export function scheduleBeat(context:BaseAudioContext, output:AudioNode, noise:AudioBuffer, step:number, time:number) {
  for (const event of beatEvents(step)) {
    const at=time+event.offset, envelope=context.createGain();
    envelope.connect(output); envelope.gain.setValueAtTime(.00001,at);
    envelope.gain.exponentialRampToValueAtTime(event.gain,at+.012);
    envelope.gain.exponentialRampToValueAtTime(.00001,at+event.length);
    const nodes:AudioNode[]=[envelope]; let remaining=0;
    const end = () => { if (--remaining===0) nodes.forEach(node=>node.disconnect()); };
    if (event.kind==="hat"||event.kind==="snare") {
      const source=context.createBufferSource(),filter=context.createBiquadFilter();
      source.buffer=noise; filter.type=event.kind==="hat"?"highpass":"bandpass";
      filter.frequency.value=event.kind==="hat"?6500:1600;filter.Q.value=.65;
      source.connect(filter);filter.connect(envelope);nodes.push(source,filter);remaining++;
      source.onended=end;source.start(at);source.stop(at+event.length+.02);
    } else {
      const notes=event.kind==="kick"?[0]:event.notes;
      for (const note of notes) {
        const oscillator=context.createOscillator(),filter=context.createBiquadFilter();
        oscillator.type=event.kind==="chord"||event.kind==="key"?"triangle":"sine";
        if(event.kind==="kick") {oscillator.frequency.setValueAtTime(115,at);oscillator.frequency.exponentialRampToValueAtTime(42,at+.16);}
        else oscillator.frequency.value=frequency(note);
        filter.type="lowpass";filter.frequency.value=event.kind==="chord"?1050:event.kind==="key"?1750:600;
        oscillator.connect(filter);filter.connect(envelope);nodes.push(oscillator,filter);remaining++;
        oscillator.onended=end;oscillator.start(at);oscillator.stop(at+event.length+.025);
      }
    }
  }
}

export type MusicState = { status:"idle"|"playing"|"muted"|"paused"|"blocked"|"unavailable"; volume:number; muted:boolean };
const initial:MusicState={status:"idle",volume:.16,muted:false};
const preferenceKey="chatbox:tutorial-music";
class TutorialMusic {
  private state:MusicState=initial;
  private listeners=new Set<()=>void>();
  private engine:{context:AudioContext;master:GainNode;timer:ReturnType<typeof setInterval>|null;close:ReturnType<typeof setTimeout>|null;noise:AudioBuffer;step:number;at:number}|null=null;
  private prepared=false;
  private attachmentTimer:ReturnType<typeof setTimeout>|null=null;
  private consumers=0;
  private request=0;
  subscribe=(listener:()=>void) => {this.listeners.add(listener);return ()=>this.listeners.delete(listener);};
  snapshot=()=>this.state;
  serverSnapshot=()=>initial;
  private update(value:Partial<MusicState>) {this.state={...this.state,...value};this.listeners.forEach(listener=>listener());}
  prepare() {
    if(this.prepared)return;this.prepared=true;
    try {const value=JSON.parse(localStorage.getItem(preferenceKey)||"null");if(value)this.update({volume:typeof value.volume==="number"&&Number.isFinite(value.volume)?Math.max(0,Math.min(1,value.volume)):.16,muted:value.muted===true});}catch{/* Optional preference. */}
  }
  private persist() {try{localStorage.setItem(preferenceKey,JSON.stringify({volume:this.state.volume,muted:this.state.muted}));}catch{/* Optional preference. */}}
  private gain(value:number,seconds=.35) {
    const engine=this.engine;if(!engine||engine.context.state==="closed")return;
    const now=engine.context.currentTime, gain=engine.master.gain;
    gain.cancelScheduledValues(now);gain.setValueAtTime(gain.value,now);gain.linearRampToValueAtTime(value,now+seconds);
  }
  async start() {
    this.prepare();
    if(this.state.muted){this.update({status:"muted"});return;}
    if(this.state.status==="playing" && this.engine?.context.state==="running")return;
    const request=++this.request;
    try {
      if(this.engine?.close) {clearTimeout(this.engine.close);this.engine.close=null;}
      if(!this.engine) {
        if(typeof AudioContext==="undefined"){this.update({status:"unavailable"});return;}
        const context=new AudioContext(),master=context.createGain(),compressor=context.createDynamicsCompressor();
        master.gain.value=0;compressor.threshold.value=-16;compressor.ratio.value=3;compressor.attack.value=.008;compressor.release.value=.25;
        master.connect(compressor);compressor.connect(context.destination);
        this.engine={context,master,timer:null,close:null,noise:createBeatNoise(context),step:0,at:context.currentTime+.06};
      }
      const engine=this.engine;
      await engine.context.resume();
      if(request!==this.request||engine!==this.engine)return;
      if(engine.context.state!=="running"){this.update({status:"blocked"});return;}
      if(engine.at<engine.context.currentTime)engine.at=engine.context.currentTime+.06;
      if(!engine.timer) {
        const tick=()=>{if(engine.context.state!=="running")return;while(engine.at<engine.context.currentTime+.18){scheduleBeat(engine.context,engine.master,engine.noise,engine.step,engine.at);engine.step=(engine.step+1)%MUSIC_STEPS;engine.at+=MUSIC_STEP_SECONDS;}};
        tick();engine.timer=setInterval(tick,60);
      }
      this.gain(this.state.volume,.65);this.update({status:"playing"});
    } catch {if(request===this.request){this.stop();this.update({status:"blocked"});}}
  }
  setVolume(volume:number) {this.prepare();this.update({volume:Math.max(0,Math.min(1,volume))});this.persist();this.gain(this.state.muted?0:this.state.volume,.12);}
  toggle() {
    this.prepare();
    if(this.state.status==="playing") {this.update({muted:true,status:"muted"});this.persist();this.pause("muted");}
    else {this.update({muted:false});this.persist();void this.start();}
  }
  private pause(status:"paused"|"muted") {
    this.request++;const engine=this.engine;
    if(!engine){this.update({status});return;}
    if(engine.close)clearTimeout(engine.close);
    if(engine.timer)clearInterval(engine.timer);engine.timer=null;
    this.gain(0,.25);this.update({status});
    engine.close=setTimeout(()=>{engine.close=null;if(this.engine===engine)void engine.context.suspend().catch(()=>undefined);},280);
  }
  stop() {
    this.request++;const engine=this.engine;this.update({status:"idle"});
    if(!engine)return;
    if(engine.timer)clearInterval(engine.timer);engine.timer=null;
    if(engine.close)clearTimeout(engine.close);
    this.gain(0,.25);
    engine.close=setTimeout(()=>{if(this.engine===engine)this.engine=null;void engine.context.close().catch(()=>undefined);},300);
  }
  async fadeOut(milliseconds=1000) {
    const request=++this.request,engine=this.engine;
    this.gain(0,milliseconds/1000);
    await new Promise<void>(resolve=>setTimeout(resolve,milliseconds));
    if(request===this.request && engine===this.engine)this.stop();
  }
  attach() {
    this.prepare();this.consumers++;if(this.attachmentTimer)clearTimeout(this.attachmentTimer);
    const visibility=()=>{if(document.hidden&&this.state.status==="playing")this.pause("paused");else if(!document.hidden&&this.state.status==="paused"&&!this.state.muted)void this.start();};
    document.addEventListener("visibilitychange",visibility);
    return ()=>{document.removeEventListener("visibilitychange",visibility);this.consumers--;this.attachmentTimer=setTimeout(()=>{if(!this.consumers)this.stop();},0);};
  }
}
export const tutorialMusic=new TutorialMusic();
