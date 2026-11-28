"use client";
import {BrandedVideo} from './BrandedVideo';
import {PhotoSurface} from "./PhotoSurface";
import type { CSSProperties } from "react";
import type { MessageView } from "../lib/types";
export function formatFileSize(bytes:number,fa=false):string {
 const count=Number.isFinite(bytes)?Math.max(0,bytes):0,unit=count>=1073741824?3:count>=1048576?2:count>=1024?1:0,value=count/Math.pow(1024,unit);
 return value.toLocaleString(fa?'fa-IR':'en-US',{maximumFractionDigits:unit?(value>=100?0:1):0})+' '+(fa?['بایت','کیلوبایت','مگابایت','گیگابایت']:['B','KB','MB','GB'])[unit];
}

export function MediaAlbum({messages,onOpen,onMenu,transfer,fa,downloads,onDownload,onCancel,onRevealed,motion}:{messages:MessageView[];onOpen:(message:MessageView)=>void;onMenu:(message:MessageView,x:number,y:number,single?:boolean)=>void;transfer:(id:string)=>{progress:number;status:string;fileSize?:number}|undefined;fa:boolean;downloads:(id:string)=>{status:string;progress:number;objectUrl?:string;fresh?:boolean}|undefined;onDownload:(m:MessageView)=>void;onCancel:(id:string)=>void;onRevealed:(id:string)=>void;motion:boolean}) {
  return <div className={`mediaAlbumGrid mediaAlbumCount${Math.min(messages.length,5)}`} data-album-id={messages[0].albumId}>
    {messages.map(message => {const pending=transfer(message.id),dl=downloads(message.id),ready=dl?.status==='ready',downloading=dl?.status==='downloading';return <div className="mediaAlbumCell" key={message.id} data-message-id={message.id} onContextMenu={event=>{event.preventDefault();event.stopPropagation();onMenu(message,event.clientX,event.clientY);}}>
      <span className="albumMediaType">{message.kind==='video'?(fa?'ویدیو':'Video'):(fa?'عکس':'Image')}</span>
      {((message.kind==='image'||message.kind==='video'&&!ready)&&!message.isMine&&!pending)?<PhotoSurface preview={message.previewUrl} src={ready?(dl?.objectUrl||message.fileUrl):undefined} ready={ready} fresh={dl?.fresh} motion={motion} width={message.previewWidth} height={message.previewHeight} alt={message.fileName??'Photo'} onOpen={()=>onOpen(message)} onMissing={()=>{}} onRevealed={()=>onRevealed(message.id)}>
        <button type="button" className={`mediaDownloadButton ${downloading?'downloading':''}`} style={{'--download-progress':`${dl?.progress??0}%`} as CSSProperties} aria-label={downloading?(fa?'لغو دانلود':'Cancel download'):(fa?(message.kind==='video'?'دانلود ویدیو':'دانلود عکس'):(message.kind==='video'?'Download video':'Download photo'))} onClick={()=>downloading?onCancel(message.id):onDownload(message)}>
          <span className="mediaDownloadRing" aria-hidden="true"/><span className="mediaDownloadIcon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={downloading?'M6 6l12 12M18 6L6 18':'M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14'}/></svg></span>
        </button>
        <small className="mediaTransferMeta">{message.fileSize!==undefined?<span className="mediaTransferSize" dir="ltr">{formatFileSize(message.fileSize,fa)}</span>:null}{downloading?<span>{dl?.progress??0}%</span>:null}</small>
      </PhotoSurface>:<button type="button" className="albumOpen" aria-label={`${message.kind === "video" ? "Video" : "Photo"}: ${message.fileName ?? ""}`} onClick={()=>onOpen(message)}>
        {message.kind === "video" ? <>{message.previewUrl ? <img src={message.previewUrl} alt="" loading="lazy"/> : <BrandedVideo src={dl?.objectUrl||message.fileUrl} controls={false} muted playsInline/>}<span className="albumVideoBadge">▶</span></> : <img src={message.previewUrl || message.fileUrl} alt={message.fileName ?? "Photo"} loading="lazy"/>}
        {(pending?.fileSize ?? message.fileSize) !== undefined && <span className="albumFileSize mediaTransferSize" dir="ltr">{formatFileSize((pending?.fileSize ?? message.fileSize)!,fa)}</span>}
        {pending && <span className={`albumTransfer ${pending.status === "failed" ? "failed" : ""}`}>{pending.status === "failed" ? fa ? "ارسال ناموفق" : "Failed" : `${pending.progress}%`}</span>}
      </button>}
      {!pending && <button type="button" className="albumCellMore" aria-label={`${fa ? "گزینه‌های" : "Options for"} ${message.fileName ?? "media"}`} onTouchStart={event=>event.stopPropagation()} onMouseDown={event=>event.stopPropagation()} onClick={event=>{event.stopPropagation();const box=event.currentTarget.getBoundingClientRect();onMenu(message,box.left,box.top,true);}}>⋯</button>}
    </div>;})}
  </div>;
}
