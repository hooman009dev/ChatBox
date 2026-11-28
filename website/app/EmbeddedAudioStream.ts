export function embeddedAudioMime(codec:string){return 'audio/mp4; codecs="'+({aac:'mp4a.40.2',opus:'opus',mp3:'mp4a.6B',flac:'flac',ac3:'ac-3',eac3:'ec-3'}[codec]||codec)+'"';}
/** Fragmented MP4 audio is buffered independently of the native movie track. */
export class EmbeddedAudioStream{
 readonly media=new MediaSource();readonly url=URL.createObjectURL(this.media);
 private buffer:SourceBuffer|null=null;private chunks:Uint8Array[]=[];private ended=false;private closed=false;private keepFrom=0;
 constructor(private audio:HTMLAudioElement,mime:string,duration:number,private fail:(message:string)=>void){
  this.media.addEventListener('sourceopen',()=>{if(this.closed)return;try{this.media.duration=duration;this.buffer=this.media.addSourceBuffer(mime);this.buffer.addEventListener('updateend',()=>this.pump());this.buffer.addEventListener('error',()=>this.fail('Unable to decode the selected audio track.'));this.pump();}catch{this.fail('This audio track is not supported on this device.');}},{once:true});
  audio.src=this.url;audio.load();
 }
 append(data:Uint8Array){if(this.closed)return;this.chunks.push(data);this.pump();}
 finish(){this.ended=true;this.pump();}
 has(time:number){const b=this.buffer?.buffered;if(!b)return false;for(let i=0;i<b.length;i++)if(time>=b.start(i)-.1&&time<=b.end(i)-.1)return true;return false;}
 keep(time:number){this.keepFrom=Math.max(0,time-20);}
 private pump(){const b=this.buffer;if(this.closed||!b||b.updating||this.media.readyState!=='open')return;
  try{if(b.buffered.length&&this.keepFrom>b.buffered.start(0)+15){b.remove(b.buffered.start(0),this.keepFrom);return;}const data=this.chunks.shift();if(data){b.appendBuffer(new Uint8Array(data).buffer);return;}if(this.ended)this.media.endOfStream();}catch{this.fail('Unable to buffer the selected audio track.');}
 }
 close(){this.closed=true;this.chunks=[];URL.revokeObjectURL(this.url);}
}
