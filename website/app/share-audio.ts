// Only microphone + explicitly selected share audio enter this graph.
// Remote call playback is never a mixer input.
export async function mixShareAudio(microphone:MediaStream,share:MediaStream){
 const context=new AudioContext();await context.resume();
 const destination=context.createMediaStreamDestination();
 const sources=[context.createMediaStreamSource(microphone),context.createMediaStreamSource(new MediaStream(share.getAudioTracks()))];
 const limiter=context.createDynamicsCompressor();limiter.threshold.value=-6;limiter.ratio.value=8;limiter.connect(destination);
 sources.forEach(source=>source.connect(limiter));
 return {track:destination.stream.getAudioTracks()[0],close:()=>{sources.forEach(s=>s.disconnect());limiter.disconnect();destination.stream.getTracks().forEach(t=>t.stop());return context.close();}};
}
