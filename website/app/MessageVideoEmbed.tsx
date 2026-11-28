"use client";
import {useState} from "react";
import {messageWebLinks} from "./message-links";
import {splitTextWithCodeBlocks} from "./message-code";

function videoForLink(href:string) {
 const url=new URL(href);
 if(url.port)return null;
 const host=url.hostname.toLowerCase().replace(/^www\./,"");
 const path=url.pathname.split("/").filter(Boolean);
 if(["youtube.com","m.youtube.com","youtu.be"].includes(host)){
  const id=host==="youtu.be"?path[0]:path[0]==="watch"?url.searchParams.get("v"):["shorts","live","embed"].includes(path[0])?path[1]:null;
  if(id&&/^[a-zA-Z0-9_-]{11}$/.test(id))return {href,provider:"YouTube",embed:`https://www.youtube-nocookie.com/embed/${id}?autoplay=1`,poster:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`};
 }
 if(host==="instagram.com"&&["p","reel","tv"].includes(path[0])&&/^[a-zA-Z0-9_-]{5,32}$/.test(path[1]??"")){
  return {href,provider:"Instagram",embed:`https://www.instagram.com/${path[0]}/${path[1]}/embed/`};
 }
 if(host==="aparat.com"&&path[0]==="v"&&/^[a-zA-Z0-9]{3,32}$/.test(path[1]??"")){
  return {href,provider:"Aparat",embed:`https://www.aparat.com/video/video/embed/videohash/${path[1]}/vt/frame`};
 }
 return null;
}

type Video=NonNullable<ReturnType<typeof videoForLink>>;
function VideoCard({video,fa}:{video:Video;fa:boolean}) {
 const [playing,setPlaying]=useState(false);
 const [posterFailed,setPosterFailed]=useState(false);
 const title=fa?`پخش ویدیو در ${video.provider}`:`Play ${video.provider} video`;
 return <div className="messageVideoEmbed">
  {playing?<iframe title={title} src={video.embed} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen sandbox="allow-scripts allow-same-origin allow-presentation" referrerPolicy="strict-origin-when-cross-origin"/>:
   <button type="button" aria-label={title} onClick={()=>setPlaying(true)}>
    {video.poster&&!posterFailed&&<img src={video.poster} onError={()=>setPosterFailed(true)} alt="" loading="lazy"/>}
    <span aria-hidden="true">▶</span>
   </button>}
  <div className="embedTools">
   {video.provider==="YouTube"&&<a data-chatbox-link href={video.href} target="_blank" rel="noopener noreferrer">{fa?"ورود در یوتیوب":"Sign in on YouTube"}</a>}
   {playing&&<button type="button" aria-label={fa?"توقف ویدیو":"Stop video"} onClick={()=>setPlaying(false)}>■</button>}
  </div>
 </div>;
}

export function MessageVideoEmbed({text,fa}:{text:string;fa:boolean}) {
 const links=splitTextWithCodeBlocks(text).flatMap(part=>part.type==="text"?messageWebLinks(part.content):[]);
 const video=links.flatMap(link=>link.href?[videoForLink(link.href)]:[]).find(item=>item!==null);
 return video?<VideoCard key={video.embed} video={video} fa={fa}/>:null;
}
