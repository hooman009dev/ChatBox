export function youtubeId(value:string){
 if(/^[\w-]{11}$/.test(value.trim()))return value.trim();try{const u=new URL(value);if(!['www.youtube.com','youtube.com','youtu.be','m.youtube.com'].includes(u.hostname)||u.protocol!=='https:')return null;const id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v')||u.pathname.match(/^\/(?:embed|shorts)\/([\w-]{11})/)?.[1];return id&&/^[\w-]{11}$/.test(id)?id:null;}catch{return null;}
}
export function srtToVtt(raw:string){
 if(raw.length>2_000_000)throw Error('Subtitle is too large.');
 // Drop all markup, including WebVTT cue markup. Never insert subtitle HTML.
 return 'WEBVTT\n\n'+raw.replace(/^\uFEFF/,'').replace(/\r/g,'').replace(/<[^>]*>/g,'').replace(/&(?!amp;|lt;|gt;)/g,'&amp;').replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g,'$1.$2');
}
export type CinemaSource={kind:'local';duration:number}|{kind:'youtube';videoId:string}|{kind:'direct';url:string;label?:string;provider?:'direct'|'aparat'};
export type CinemaSnapshot={generation:string;sourceGeneration:string;source:CinemaSource|null;sourceLink?:string;revision:number;playbackRevision:number;mode:'paused'|'playing'|'waiting';position:number;executeAt:number;commandId:string|null;members:{userId:string;state:string;background?:boolean;duration?:number;buffered?:[number,number][]}[];waiting:{userId:string;state:string}[]};
export interface MoviePlayer {time():number;duration():number;volume(value:number):void;seek(time:number):void;play():Promise<void>;pause():void;destroy():void;}
export function targetTime(s:CinemaSnapshot,now:number){return s.position+(s.mode==='playing'?Math.max(0,now-s.executeAt)/1000:0);}
let ytPromise:Promise<any>|null=null;
export function youtubeAPI():Promise<any>{
 const w=window as any;if(w.YT?.Player)return Promise.resolve(w.YT);
 if(!ytPromise)ytPromise=new Promise((resolve,reject)=>{const old=w.onYouTubeIframeAPIReady;w.onYouTubeIframeAPIReady=()=>{old?.();resolve(w.YT);};const tag=document.createElement('script');tag.src='https://www.youtube.com/iframe_api';tag.onerror=()=>{ytPromise=null;reject(Error('YouTube is unavailable.'));};document.head.appendChild(tag);setTimeout(()=>{if(!w.YT?.Player){ytPromise=null;reject(Error('YouTube did not respond.'));}},15000);});return ytPromise;
}

export function onlineSource(value:string):CinemaSource|{kind:'aparat';id:string}{
 const youtube=youtubeId(value);if(youtube)return {kind:'youtube',videoId:youtube};
 let url:URL;try{url=new URL(value.trim());}catch{throw Error('Enter a valid video URL.');}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.href.length>4096)throw Error('Use an HTTP or HTTPS media URL.');
 if(['aparat.com','www.aparat.com'].includes(url.hostname)){
  const id=url.pathname.match(/^\/v\/([a-zA-Z0-9_-]{3,32})(?:\/|$)/)?.[1];if(!id)throw Error('Enter a valid Aparat video URL.');return {kind:'aparat',id};
 }
 return {kind:'direct',url:url.href,provider:'direct'};
}
export type SubtitleCue={start:number;end:number;text:string};
export function subtitleCues(raw:string):SubtitleCue[]{
 if(raw.length>2_000_000)throw Error('Subtitle is too large.');
 const seconds=(s:string)=>s.replace(',','.').split(':').reduce((n,v)=>n*60+Number(v),0);
 const cues:SubtitleCue[]=[];
 for(const block of raw.replace(/^\uFEFF/,'').replace(/\r/g,'').split(/\n\s*\n/)){
  const lines=block.split('\n'),index=lines.findIndex(line=>line.includes('-->'));if(index<0)continue;
  const range=lines[index].match(/((?:\d{1,3}:)?\d{2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d{1,3}:)?\d{2}:\d{2}[.,]\d{1,3})/);if(!range)continue;
  const start=seconds(range[1]),end=seconds(range[2]),text=lines.slice(index+1).join('\n').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
  if(Number.isFinite(start)&&Number.isFinite(end)&&end>start&&start>=0&&text)cues.push({start,end,text});
 }
 if(!cues.length)throw Error('No readable subtitle cues were found.');return cues.sort((a,b)=>a.start-b.start);
}
