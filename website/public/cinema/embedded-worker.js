'use strict';
// File slices stay on this device. Demux in a worker, one MiB at a time;
// never copy the full movie into the WASM heap or upload it to the server.
self.LibAV={base:'/cinema/libav'};
importScripts('/cinema/embedded-range.js','/cinema/libav/libav-6.10.9.0-webcodecs.js');
let rangeReader;let lib,format,streams=[],packet,file,version=0,queue=Promise.resolve(),remote=false,playhead=0,stage='init';
const cues=new Map(),decoder=new TextDecoder();let cueRevision=0,sentCueRevision=-1,lastCaptionAt=0;
const number=(lo,hi=0)=>LibAV.i64tof64(lo||0,hi||0);
function send(type,data){postMessage({type,...data});}
function clean(text){return text.replace(/\{[^}]*\}/g,'').replace(/<[^>]*>/g,'').replace(/\\[Nn]/g,'\n').replace(/\\h/g,' ');}
function cue(stream,p){
 let data=p.data,text='';
 if(stream.codec==='mov_text'){if(data.length<2)return;const size=data[0]*256+data[1];text=decoder.decode(data.subarray(2,2+size));}
 else{text=decoder.decode(data);if(stream.codec==='ass'||stream.codec==='ssa')text=text.split(',').slice(8).join(',');}
 text=clean(text).trim();if(!text)return;
 const scale=stream.time_base_num/stream.time_base_den,start=number(p.pts,p.ptshi)*scale,duration=number(p.duration,p.durationhi)*scale;
 if(!Number.isFinite(start)||start<0)return;
 const end=start+Math.max(.1,duration||4),key=start+':'+text;
 const map=cues.get(stream.index);if(map&&!map.has(key)&&map.size<100000){map.set(key,{start,end,text});cueRevision++;}
}
function captions(){sentCueRevision=cueRevision;lastCaptionAt=Date.now();send('captions',{tracks:streams.filter(s=>cues.has(s.index)).map(s=>({id:'embedded:'+s.index,label:s.label,cues:[...cues.get(s.index).values()].sort((a,b)=>a.start-b.start)}))});}
async function rewind(time=0){const [lo,hi]=LibAV.f64toi64(Math.max(0,time-1)*1000000);await lib.av_seek_frame(format,-1,lo,hi,1);}
async function read(token,audioIndex=-1,streaming=false,start=0,requestId=0){
 const audio=streams.find(s=>s.index===audioIndex&&s.codec_type===1);let mux,pb,bytes=0,chunks=[];
 function flush(){if(!chunks.length)return;const data=new Uint8Array(chunks.reduce((n,c)=>n+c.length,0));let offset=0;for(const c of chunks){data.set(c,offset);offset+=c.length;}chunks=[];postMessage({type:'audio-chunk',id:'embedded:'+audio.index,requestId,data},[data.buffer]);}
 try{
  stage='seek';await rewind(start);
  if(audio){
   if(streaming){lib.onwrite=(_name,_pos,data)=>chunks.push(new Uint8Array(data));send('audio-start',{id:'embedded:'+audio.index,requestId});}
   stage='mux';[mux,,pb]=await lib.ff_init_muxer({format_name:'mp4',filename:'audio.m4a',open:true,codecpars:true,device:streaming},[[audio.codecpar,audio.time_base_num,audio.time_base_den]]);
   stage='options';let options=0;if(streaming){let dict=await lib.av_dict_set_js(0,'movflags','empty_moov+default_base_moof',0);dict=await lib.av_dict_set_js(dict,'frag_duration','1000000',0);dict=await lib.av_dict_set_js(dict,'use_editlist','0',0);options=await lib.ff_malloc_int32_list([dict]);}
   stage='header';await lib.avformat_write_header(mux,options);if(streaming){stage='free-options';await lib.av_dict_free(options);await lib.free(options);flush();}stage='packets';
  }
  while(token===version){
   const [result,packets]=await lib.ff_read_frame_multi(format,packet,{limit:1024*1024});
   for(const stream of streams){const list=packets[stream.index]||[];if(cues.has(stream.index))for(const p of list)cue(stream,p);}
   if(audio&&packets[audio.index]){
    const list=packets[audio.index];for(const p of list){bytes+=p.data.length;p.stream_index=0;}
    if(!streaming&&bytes>160*1024*1024)throw Error('This audio track exceeds the device memory limit.');
    await lib.ff_write_multi(mux,packet,list);if(streaming)flush();
   }
   if(cueRevision!==sentCueRevision&&(remote||streaming||Date.now()-lastCaptionAt>=250))captions();
   if(remote&&!audio||streaming){const last=Math.max(0,...streams.flatMap(s=>(packets[s.index]||[]).map(p=>number(p.pts,p.ptshi)*s.time_base_num/s.time_base_den)));while(token===version&&last>playhead+40)await new Promise(resolve=>setTimeout(resolve,120));}
   if(result===lib.AVERROR_EOF)break;
   if(result<0&&result!==-lib.EAGAIN)throw Error('The movie could not be read.');
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  captions();
  if(audio&&token===version){await lib.av_write_trailer(mux);if(streaming){flush();send('audio-end',{id:'embedded:'+audio.index,requestId});}else{const data=await lib.readFile('audio.m4a');send('audio',{id:'embedded:'+audio.index,requestId,blob:new Blob([data],{type:'audio/mp4'})});}}
 }finally{if(mux)await lib.ff_free_muxer(mux,pb);if(audio)await lib.unlink('audio.m4a').catch(()=>{});}
}
async function init(input,token){
 file=input;remote=typeof input==='string';lib=await LibAV.LibAV({noworker:true,nothreads:true,wasmurl:'/cinema/libav/libav-6.10.9.0-webcodecs.wasm.wasm'});
 if(remote){const response=await fetch(input,{method:'HEAD'}),size=Number(response.headers.get('content-length'));if(!response.ok)throw Error(response.headers.get('X-ChatBox-Media-Error')||'The movie server is unavailable.');if(!Number.isSafeInteger(size)||size<=0)throw Error('The video server must support file size and byte ranges.');await lib.mkblockreaderdev('movie',size);rangeReader=self.ChatBoxRangeReader(input,size);lib.onblockread=(_name,pos,length)=>{void rangeReader.read(pos,length).then(data=>lib.ff_block_reader_dev_send('movie',pos,data)).catch(()=>lib.ff_block_reader_dev_send('movie',pos,null,{errorCode:5}));};}
 else await lib.mkreadaheadfile('movie',file);
 [format,streams]=await lib.ff_init_demuxer_file('movie');packet=await lib.av_packet_alloc();
 for(const s of streams){s.codec=await lib.avcodec_get_name(s.codec_id);s.label=s.metadata?.language||s.metadata?.title||s.codec;const title=s.metadata?.title;if(title&&title!==s.label)s.label+=' · '+title;if(s.codec_type===3&&['ass','ssa','subrip','webvtt','mov_text','text'].includes(s.codec))cues.set(s.index,new Map());}
 const duration=number(await lib.AVFormatContext_duration(format),await lib.AVFormatContext_durationhi(format))/1000000;
 send('metadata',{duration,audio:streams.filter(s=>s.codec_type===1).map(s=>({id:'embedded:'+s.index,label:s.label,language:s.metadata?.language,codec:s.codec})),subtitles:streams.filter(s=>cues.has(s.index)).map(s=>({id:'embedded:'+s.index,label:s.label,language:s.metadata?.language}))});
 await read(token);
}
onmessage=event=>{const b=event.data;if(b.type==='time'){playhead=Number(b.time)||0;return;}const token=++version;rangeReader?.cancel();queue=queue.catch(()=>{}).then(async()=>{if(token!==version)return;if(b.type==='init')await init(b.file||b.url,token);else if(b.type==='seek'&&lib)await read(token,-1,false,Number(b.time)||0);else if(b.type==='audio'&&lib)await read(token,Number(b.id.split(':')[1]),!!b.streaming,Number(b.start)||0,b.requestId||0);}).catch(error=>{if(token===version)send('error',{message:stage+': '+(error.message||'Unable to read embedded tracks.')});});};
