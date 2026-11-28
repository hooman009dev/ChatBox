'use client';
import {useEffect,useRef,useState} from 'react';
import type {MoviePlayer,SubtitleCue} from './cinema-media';
import {EmbeddedAudioStream,embeddedAudioMime} from './EmbeddedAudioStream';
type Track={id:string;label:string;language?:string;codec?:string};
export function useEmbeddedMovie(){
 const worker=useRef<Worker|null>(null),audio=useRef<HTMLAudioElement|null>(null),url=useRef(''),choice=useRef(''),total=useRef(0),epoch=useRef(0),video=useRef<HTMLVideoElement|null>(null),waiting=useRef(false);
 const [audioTracks,setAudioTracks]=useState<Track[]>([]),[textTracks,setTextTracks]=useState<Track[]>([]),[captions,setCaptions]=useState<Record<string,SubtitleCue[]>>({}),[pending,setPending]=useState(false),[error,setError]=useState('');
 const stream=useRef<EmbeddedAudioStream|null>(null),audioRequest=useRef(0),trackList=useRef<Track[]>([]);trackList.current=audioTracks;
 function clear(){epoch.current++;audioRequest.current++;stream.current?.close();stream.current=null;worker.current?.terminate();worker.current=null;audio.current?.pause();if(audio.current){audio.current.removeAttribute('src');audio.current.load();}if(url.current)URL.revokeObjectURL(url.current);url.current='';choice.current='';if(video.current)video.current.muted=false;}
 useEffect(()=>()=>clear(),[]);
 function inspect(file:File|string){
  clear();setAudioTracks([]);setTextTracks([]);setCaptions({});setPending(false);setError('');const token=epoch.current,w=new Worker('/cinema/embedded-worker.js');worker.current=w;
  return new Promise<number>((resolve,reject)=>{let resolved=false;const timer=setTimeout(()=>{if(!resolved){w.terminate();reject(Error('Movie metadata took too long to load.'));}},typeof file==='string'?60000:20000);
   const fail=(message:string)=>{if(token!==epoch.current)return;setError(message);setPending(false);if(!resolved){clearTimeout(timer);reject(Error(message));}};
   w.onerror=e=>fail(e.message||'Unable to inspect movie tracks.');
   w.onmessage=({data:b})=>{if(token!==epoch.current)return;
    if(b.type==='metadata'){clearTimeout(timer);resolved=true;total.current=b.duration;setAudioTracks(b.audio);setTextTracks(b.subtitles);resolve(b.duration);}
    else if(b.type==='captions')setCaptions(Object.fromEntries(b.tracks.map((t:{id:string;cues:SubtitleCue[]})=>[t.id,t.cues])));
    else if(b.type==='error')fail(b.message);
    else if(b.requestId===audioRequest.current&&b.id===choice.current&&b.type==='audio-start'){
     audio.current??=new Audio();const a=audio.current;a.pause();stream.current?.close();if(url.current)URL.revokeObjectURL(url.current);
     a.oncanplay=()=>{if(token!==epoch.current)return;if(video.current){if(Math.abs(a.currentTime-video.current.currentTime)>.1)a.currentTime=video.current.currentTime;a.volume=video.current.volume;video.current.muted=true;}waiting.current=false;setPending(false);};a.onerror=()=>fail('This audio codec cannot be played on this device.');
     stream.current=new EmbeddedAudioStream(a,embeddedAudioMime(trackList.current.find(t=>t.id===b.id)?.codec||'aac'),total.current,fail);url.current=stream.current.url;
    }
    else if(b.requestId===audioRequest.current&&b.type==='audio-chunk')stream.current?.append(b.data);
    else if(b.requestId===audioRequest.current&&b.type==='audio-end')stream.current?.finish();
    else if(b.type==='audio'&&b.id===choice.current&&b.requestId===audioRequest.current){audio.current??=new Audio();const a=audio.current;a.pause();if(url.current)URL.revokeObjectURL(url.current);url.current=URL.createObjectURL(b.blob);a.oncanplay=()=>{if(token!==epoch.current)return;if(video.current){a.currentTime=video.current.currentTime;a.volume=video.current.volume;video.current.muted=true;}setPending(false);};a.onerror=()=>fail('This audio codec cannot be played on this device.');a.src=url.current;a.preload='auto';a.load();}
   };w.postMessage(typeof file==='string'?{type:'init',url:file}:{type:'init',file});
  });
 }
 waiting.current=pending;
 function selectAudio(id:string,start=video.current?.currentTime||0){choice.current=id;waiting.current=true;setPending(true);setError('');video.current?.pause();audio.current?.pause();const mime=embeddedAudioMime(trackList.current.find(t=>t.id===id)?.codec||'aac'),streaming=typeof MediaSource!=='undefined'&&MediaSource.isTypeSupported(mime);worker.current?.postMessage({type:'audio',id,streaming,start,requestId:++audioRequest.current});}
 function wrap(v:HTMLVideoElement):MoviePlayer{
  video.current=v;
  const activeAudio=()=>url.current?audio.current:null;
  return {time:()=>v.currentTime,duration:()=>Number.isFinite(v.duration)?v.duration:total.current,
   volume:n=>{v.volume=n;if(audio.current)audio.current.volume=n;},
   seek:n=>{v.currentTime=n;if(!choice.current)worker.current?.postMessage({type:'seek',time:n});const a=activeAudio();if(stream.current&&!stream.current.has(n)&&choice.current){selectAudio(choice.current,n);return;}if(a&&a.readyState>=1)a.currentTime=n;},
   play:async()=>{const a=activeAudio();if(choice.current&&waiting.current)return;if(a){v.muted=true;a.currentTime=v.currentTime;a.volume=v.volume;await a.play();}try{await v.play();}catch(e){a?.pause();throw e;}},
   pause:()=>{v.pause();audio.current?.pause();},destroy:()=>{v.pause();audio.current?.pause();v.removeAttribute('src');v.load();}
  };
 }
 function synchronize(){const v=video.current,a=audio.current;if(v){worker.current?.postMessage({type:'time',time:v.currentTime});stream.current?.keep(v.currentTime);}if(!v||!a||!url.current||a.readyState<2)return;if(v.paused){if(!a.paused)a.pause();}else if(Math.abs(v.currentTime-a.currentTime)>.25)a.currentTime=v.currentTime;}
 return {inspect,selectAudio,wrap,synchronize,clear,audioTracks,textTracks,captions,pending,error,choice};
}
