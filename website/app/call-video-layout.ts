/** Fit the received image to the available stage, regardless of RTP resolution. */
export function fittedVideoSize(width:number,height:number,aspect:number){
 if(width<=0||height<=0||!Number.isFinite(aspect)||aspect<=0)return {width:0,height:0};
 const fittedWidth=Math.min(width,height*aspect);
 return {width:fittedWidth,height:fittedWidth/aspect};
}
export function fitCallVideo(video:HTMLVideoElement,frame:HTMLElement,container:HTMLElement){
 let aspect=16/9;
 const update=()=>{
  if(video.videoWidth>0&&video.videoHeight>0)aspect=video.videoWidth/video.videoHeight;
  const size=fittedVideoSize(container.clientWidth,container.clientHeight,aspect);
  frame.style.width=`${size.width}px`;frame.style.height=`${size.height}px`;
 };
 const observer=new ResizeObserver(update);observer.observe(container);
 video.addEventListener('resize',update);video.addEventListener('loadedmetadata',update);update();
 return()=>{observer.disconnect();video.removeEventListener('resize',update);video.removeEventListener('loadedmetadata',update);};
}
