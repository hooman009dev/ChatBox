export type VideoRecoveryState = 'loading' | 'recovering' | 'offline' | 'ready' | 'unavailable';

/** Owns one source's recovery lifetime; never shares timers between messages. */
export function recoverVideo(video: HTMLVideoElement, options: {
  src: string; fallbackSrc?: string; onState: (state: VideoRecoveryState) => void; shouldResume?: () => boolean;
}) {
  let disposed=false, timer:ReturnType<typeof setTimeout>|undefined, probe:AbortController|undefined;
  let attempts=0, source=options.src, resume=video.autoplay, position=0, lastProgress=video.currentTime;
  let buffering=true, stalledAt=Date.now(), terminal=false;
  const clear=()=>{if(timer)clearTimeout(timer);timer=undefined;};
  const available=()=>navigator.onLine&&document.visibilityState!=='hidden';
  const state=(value:VideoRecoveryState)=>{if(!disposed)options.onState(value);};
  const schedule=()=>{
    if(disposed||terminal||timer||probe)return;
    if(!navigator.onLine){state('offline');return;}
    state('recovering');if(!available())return;
    timer=setTimeout(()=>{timer=undefined;void reload();},[700,1500,3000,6000,12000][attempts]??30000);
  };
  async function reload(){
    if(disposed||terminal||!available())return;
    attempts++;
    // A revoked in-memory preview must recover using the message's durable URL.
    if(source.startsWith('blob:')&&options.fallbackSrc)source=options.fallbackSrc;
    let next=source;
    try{
      const url=new URL(source,location.href);
      if(url.origin===location.origin&&/^https?:$/.test(url.protocol)){
        url.searchParams.set('_cb_playback',String(attempts));next=url.href;
        probe=new AbortController();const timeout=setTimeout(()=>probe?.abort(),8000);
        let response:Response;
        try{response=await fetch(next,{method:'HEAD',credentials:'same-origin',cache:'no-store',signal:probe.signal});}
        finally{clearTimeout(timeout);}
        if(disposed)return;
        if([401,403,410].includes(response.status)){terminal=true;state('unavailable');return;}
        if(!response.ok&&response.status!==405){probe=undefined;schedule();return;}
        if([3,4].includes(video.error?.code??0)&&attempts>=3){terminal=true;state('unavailable');return;}
      }
      if(disposed)return;
      video.src=next;video.load();buffering=true;stalledAt=Date.now();
    }catch{if(!disposed){probe=undefined;schedule();}}
    finally{probe=undefined;}
  }
  const failure=()=>{if(Number.isFinite(video.currentTime)&&video.currentTime>0)position=video.currentTime;resume=resume||!video.paused;buffering=true;schedule();};
  const ready=()=>{
    clear();buffering=false;state('ready');
    if(position>0&&Number.isFinite(video.duration)){video.currentTime=Math.min(position,Math.max(0,video.duration-.05));position=0;}
    if(options.shouldResume?.()??resume){resume=false;void video.play().catch(()=>{/* Autoplay permission still belongs to the browser. */});}
  };
  const waiting=()=>{buffering=true;stalledAt=Date.now();};
  const play=()=>{resume=true;};
  const pause=()=>{if(!buffering&&!video.error)resume=false;};
  const progress=()=>{if(video.currentTime!==lastProgress){lastProgress=video.currentTime;stalledAt=Date.now();attempts=0;buffering=false;}};
  const wake=()=>{if(!available()){clear();probe?.abort();return;}if(video.error||buffering)schedule();};
  const events={error:failure,loadeddata:ready,canplay:ready,waiting,stalled:waiting,play,pause,timeupdate:progress};
  for(const [name,handler] of Object.entries(events))video.addEventListener(name,handler);
  window.addEventListener('online',wake);window.addEventListener('offline',wake);document.addEventListener('visibilitychange',wake);
  const watchdog=setInterval(()=>{if(available()&&buffering&&(!video.paused||video.readyState<2)&&Date.now()-stalledAt>15000)failure();},3000);
  state('loading');if(video.readyState>=2)ready();else if(video.error)failure();
  return ()=>{disposed=true;clear();probe?.abort();clearInterval(watchdog);for(const [name,handler] of Object.entries(events))video.removeEventListener(name,handler);window.removeEventListener('online',wake);window.removeEventListener('offline',wake);document.removeEventListener('visibilitychange',wake);};
}
