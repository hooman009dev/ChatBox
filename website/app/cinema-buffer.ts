export type BufferRange=[number,number];
export function mediaBuffer(media:HTMLMediaElement|null):BufferRange[]{
 if(!media)return [];const ranges:BufferRange[]=[];
 for(let i=0;i<Math.min(32,media.buffered.length);i++)ranges.push([media.buffered.start(i),media.buffered.end(i)]);
 return ranges;
}
export function hasPlaybackBuffer(ranges:BufferRange[],position:number,duration:number,seconds=2){
 const required=Math.min(seconds,Math.max(0,duration-position));
 return duration>0&&ranges.some(([start,end])=>start<=position+.1&&end>=position+required-.05);
}
// The mean shows the share of participants with data at each point, including
// gaps after seeking; it never treats the furthest downloaded point as a range.
export function bufferLayers(members:{buffered?:BufferRange[]}[],duration:number){
 if(!(duration>0)||!members.length)return [];
 const points=[...new Set([0,duration,...members.flatMap(m=>(m.buffered||[]).flat().map(n=>Math.max(0,Math.min(duration,n))))])].sort((a,b)=>a-b);
 return points.slice(0,-1).map((start,i)=>{const end=points[i+1],mid=(start+end)/2,count=members.filter(m=>m.buffered?.some(([a,b])=>a<=mid&&b>=mid)).length;return {start,end,share:count/members.length};}).filter(r=>r.share>0&&r.end>r.start);
}

// Presentation only: cached, disconnected time ranges remain untouched.
export function connectedBuffer(ranges:BufferRange[],position:number):BufferRange[]{
 const sorted=ranges.filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)&&b>a).slice().sort((a,b)=>a[0]-b[0]);
 let end=position,found=false;
 for(const [a,b] of sorted){if(!found&&a<=position+.1&&b>=position-.1){found=true;end=Math.max(end,b);}else if(found&&a<=end+.1)end=Math.max(end,b);}
 return found&&end>position?[[Math.max(0,position),end]]:[];
}
