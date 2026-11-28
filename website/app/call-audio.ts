let current:HTMLAudioElement|null=null;
/** Original supplied call cues, served only by ChatBox. */
export function playCallCue(cue:'connect'|'end'|'busy'){
 if(typeof Audio==='undefined')return;
 if(current){current.pause();current.removeAttribute('src');current.load();}
 const audio=new Audio(`/audio/calls/call_${cue}.mp3`);current=audio;audio.volume=.6;
 audio.onended=()=>{if(current===audio)current=null;audio.removeAttribute('src');audio.load();};
 void audio.play().catch(()=>{if(current===audio)current=null;});
}
