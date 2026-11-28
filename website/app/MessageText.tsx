"use client";
import { Fragment } from 'react';
import {messageWebLinks} from './message-links';
import { EmojiText } from './EmojiText';
import { AvatarImage } from './AvatarImage';
import type { MessageReference } from '@/lib/types';
export function MessageText({text,references=[],offset=0,onReference}:{text:string;references?:MessageReference[];offset?:number;onReference:(r:MessageReference)=>void}) {
  function plain(value:string){return messageWebLinks(value).map((piece,i)=>piece.href?<a data-chatbox-link key={i} href={piece.href} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}><EmojiText text={piece.text}/></a>:<EmojiText key={i} text={piece.text}/>);}

  // Only references persisted at send time can become interactive. Never resolve
  // arbitrary old @text against today's username or chat membership.
  let cursor=0;
  return <>{references.filter(r=>r.start>=offset&&r.start+r.length<=offset+text.length).map((ref,i)=>{
    const start=ref.start-offset;if(start<cursor||text.slice(start,start+ref.length)!==ref.text)return null;
    const before=text.slice(cursor,start);cursor=start+ref.length;
    return <Fragment key={i}>{plain(before)}<button type="button" className={`messageReference ${ref.kind}`} onClick={e=>{e.stopPropagation();onReference(ref);}}>{ref.kind==='contact'&&<span><AvatarImage src={ref.avatarUrl} identity={ref.userId} alt=""/></span>}<bdi>{ref.text}</bdi></button></Fragment>;
  })}{plain(text.slice(cursor))}</>;
}
