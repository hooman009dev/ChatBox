export type WebTextPart={text:string;href?:string};
export function messageWebLinks(text:string):WebTextPart[]{
 const parts:WebTextPart[]=[];let cursor=0;
 for(const match of text.matchAll(/(?:https?:\/\/|www\.)[^\s<>"`،؛؟\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gi)){
  const start=match.index!;let label=match[0];
  if (start > 0 && /[\p{L}\p{N}_@/]/u.test(text[start-1])) continue;
  label=label.replace(/[.,;!?،؛؟]+$/u,'');
  for(const [open,close] of [['(',')'],['[',']'],['{','}']])while(label.endsWith(close)&&label.split(close).length>label.split(open).length)label=label.slice(0,-1);
  const href=/^www\./i.test(label)?'https://'+label:label;
  if (label.length > 2048) continue;
  try{const parsed=new URL(href);if(!/^https?:$/.test(parsed.protocol)||!parsed.hostname.includes('.')||parsed.username||parsed.password)continue;}catch{continue;}
  if(start>cursor)parts.push({text:text.slice(cursor,start)});parts.push({text:label,href});cursor=start+label.length;
 }
 if(cursor<text.length)parts.push({text:text.slice(cursor)});return parts.length?parts:[{text}];
}
export function internalChatBoxLink(href:string,origin:string){
 try{const url=new URL(href,origin);if(!/^https?:$/.test(url.protocol)||url.username||url.password)return false;if(url.origin===new URL(origin).origin)return true;return url.protocol==='https:'&&!url.port&&['chatbox.hooman009.ir','chatbox.abresabz.ir'].includes(url.hostname);}catch{return false;}
}
