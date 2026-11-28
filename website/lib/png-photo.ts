/** True-color PNG: preserve every channel; never quantize photos into a small palette. */
export async function encodePhotoPng(canvas:HTMLCanvasElement):Promise<Blob|null> {
  if(typeof CompressionStream==='undefined')return null;
  const context=canvas.getContext('2d');if(!context)return null;
  const {width,height}=canvas,rgba=context.getImageData(0,0,width,height).data;
  const stride=width*4,pixels=new Uint8Array((stride+1)*height);
  const paeth=(left:number,up:number,upperLeft:number)=>{
    const p=left+up-upperLeft,a=Math.abs(p-left),b=Math.abs(p-up),c=Math.abs(p-upperLeft);
    return a<=b&&a<=c?left:b<=c?up:upperLeft;
  };
  // PNG prediction improves deflate compression without changing any pixel.
  for(let y=0;y<height;y++){
    const row=y*(stride+1);pixels[row]=4;
    for(let x=0;x<stride;x++){
      const i=y*stride+x,left=x>=4?rgba[i-4]:0,up=y>0?rgba[i-stride]:0,upperLeft=y>0&&x>=4?rgba[i-stride-4]:0;
      pixels[row+x+1]=(rgba[i]-paeth(left,up,upperLeft)+256)&255;
    }
  }
  const compressed=new Uint8Array(await new Response(new Blob([pixels]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const header=new Uint8Array(13),view=new DataView(header.buffer);view.setUint32(0,width);view.setUint32(4,height);header[8]=8;header[9]=6;
  function chunk(type:string,data:Uint8Array){const out=new Uint8Array(data.length+12),view=new DataView(out.buffer);view.setUint32(0,data.length);out.set(new TextEncoder().encode(type),4);out.set(data,8);let crc=0xffffffff;for(const byte of out.subarray(4,8+data.length)){crc^=byte;for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}view.setUint32(8+data.length,(crc^0xffffffff)>>>0);return out;}
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',compressed),chunk('IEND',new Uint8Array())],{type:'image/png'});
}
