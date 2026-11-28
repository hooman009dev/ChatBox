'use strict';
// Cache small, aligned ranges. Seeking cancels in-flight work, retaining completed
// blocks so moving back never requires a sequential read of earlier media.
self.ChatBoxRangeReader=function(url,size,{blockSize=1024*1024,maxBlocks=8}={}){
 const cache=new Map(),pending=new Map(),controllers=new Set();
 async function block(index){
  if(cache.has(index)){const value=cache.get(index);cache.delete(index);cache.set(index,value);return value;}
  if(pending.has(index))return pending.get(index);
  const start=index*blockSize,end=Math.min(size-1,start+blockSize-1),controller=new AbortController();controllers.add(controller);
  const task=(async()=>{const response=await fetch(url,{headers:{Range:`bytes=${start}-${end}`},signal:controller.signal});if(response.status!==206)throw Error('The video server does not support seeking.');const range=response.headers.get('content-range');if(range&&range!==`bytes ${start}-${end}/${size}`)throw Error('The video server returned a different range.');if(!range&&response.type!=='cors')throw Error('The video server did not identify the requested range.');const data=new Uint8Array(await response.arrayBuffer());if(controller.signal.aborted)throw Error('Media range canceled.');if(data.length!==end-start+1)throw Error('The video range was incomplete.');cache.set(index,data);while(cache.size>maxBlocks)cache.delete(cache.keys().next().value);return data;})();pending.set(index,task);
  try{return await task;}finally{if(pending.get(index)===task)pending.delete(index);controllers.delete(controller);}
 }
 async function read(position,length){if(!Number.isSafeInteger(position)||!Number.isSafeInteger(length)||position<0||position>=size||length<1||length>4*1024*1024)throw Error('Invalid media range.');const end=Math.min(size,position+length),first=Math.floor(position/blockSize),last=Math.floor((end-1)/blockSize),blocks=await Promise.all(Array.from({length:last-first+1},(_,i)=>block(first+i))),result=new Uint8Array(end-position);let offset=0;for(let i=0;i<blocks.length;i++){const base=(first+i)*blockSize,from=Math.max(position-base,0),to=Math.min(end-base,blocks[i].length),part=blocks[i].subarray(from,to);result.set(part,offset);offset+=part.length;}return result;}
 return{read,cancel(){for(const controller of controllers)controller.abort();pending.clear();},clear(){for(const controller of controllers)controller.abort();pending.clear();cache.clear();}};
};
