// One browser download avoids the browser blocking the rest of an album.
const crcTable=Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export async function createDownloadZip(entries:{name:string;blob:Blob}[]):Promise<Blob>{
 if(entries.length>65535)throw Error('Too many files for one download.');
 const parts:BlobPart[]=[],central:BlobPart[]=[];let offset=0,centralSize=0;const used=new Set<string>(),encoder=new TextEncoder();
 for(const entry of entries){
  const base=entry.name.replace(/[\\/\x00-\x1f]/g,'_').slice(0,180)||'file';let name=base;
  for(let n=2;used.has(name);n++)name=`${n}-${base}`;used.add(name);const bytes=encoder.encode(name),size=entry.blob.size;
  if(size>0xffffffff||offset+30+bytes.length+size>0xffffffff)throw Error('This download exceeds the ZIP size limit. Download the files individually.');
  let crc=0xffffffff;const reader=entry.blob.stream().getReader();try{while(true){const {done,value}=await reader.read();if(done)break;for(const byte of value)crc=crcTable[(crc^byte)&255]^(crc>>>8);}}finally{reader.releaseLock();}crc=(crc^0xffffffff)>>>0;
  const local=new Uint8Array(30+bytes.length),l=new DataView(local.buffer);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,size,true);l.setUint32(22,size,true);l.setUint16(26,bytes.length,true);local.set(bytes,30);
  parts.push(local,entry.blob);
  const directory=new Uint8Array(46+bytes.length),d=new DataView(directory.buffer);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,size,true);d.setUint32(24,size,true);d.setUint16(28,bytes.length,true);d.setUint32(42,offset,true);directory.set(bytes,46);central.push(directory);centralSize+=directory.length;offset+=local.length+size;
 }
 if(offset+centralSize>0xffffffff)throw Error('This download exceeds the ZIP size limit. Download the files individually.');
 const end=new Uint8Array(22),e=new DataView(end.buffer);e.setUint32(0,0x06054b50,true);e.setUint16(8,entries.length,true);e.setUint16(10,entries.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 return new Blob([...parts,...central,end],{type:'application/zip'});
}
