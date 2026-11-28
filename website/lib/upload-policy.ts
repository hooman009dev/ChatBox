import {stageUpload,uploadFileKey,discardResumableUpload} from "./transfer-client";
import { encodePhotoPng } from "./png-photo";
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;
export const FILE_TOO_LARGE_MESSAGE = "Files larger than 30 MB cannot be uploaded.";
export const TOTAL_TOO_LARGE_MESSAGE = "The total upload size cannot exceed 30 MB.";
export function uploadLimitBytes(account?:{premium?:boolean;chatModeration?:boolean}|null){return account?.chatModeration?Infinity:account?.premium?80*1024*1024:MAX_UPLOAD_BYTES;}
export function uploadSizeError(bytes:number,limit:number,total=false){return bytes>limit?(total?`The total upload size cannot exceed ${limit/1024/1024} MB.`:`Files larger than ${limit/1024/1024} MB cannot be uploaded.`):null;}
export function isArchiveFile(file:Pick<File,'name'>){return /\.(zip|rar|7z|tar|gz|bz2|xz)$/i.test(file.name);}

/** Preserve documents and animated images. Only keep an encoded result if smaller. */
export async function compressPhoto(file: File): Promise<File> {
  if (isArchiveFile(file)||!/^image\/(jpeg|png|webp|bmp)$/i.test(file.type)) return file;
  if (file.type === "image/png" || file.type === "image/webp") {
    const header = new TextDecoder("latin1").decode(await file.slice(0,65536).arrayBuffer());
    if (header.includes("acTL") || header.includes("ANIM")) return file;
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(1, 1280 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Image compression is unavailable.");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const rgba = ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let transparent = false;
    for(let i=3;i<rgba.length;i+=4)if(rgba[i]!==255){transparent=true;break;}
    const mime = transparent ? "image/png" : "image/jpeg";
    const blob = transparent
      ? await encodePhotoPng(canvas) ?? await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Cannot compress this image.")),mime))
      : await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error("Cannot compress this image.")),mime,.87));
    // Small, already-efficient images are never made larger just to re-encode them.
    if(file.size<=blob.size)return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + (mime === "image/jpeg" ? ".jpg" : ".png"), {type:mime,lastModified:file.lastModified});
  } finally { URL.revokeObjectURL(url); }
}

export type PreparedVideoUpload = {token:string;originalBytes:number;bytes:number;fileName:string;mimeType:string};
export async function prepareVideo(file:File,signal:AbortSignal,onProgress?:(phase:'uploading'|'compressing',percent:number)=>void):Promise<PreparedVideoUpload> {
  const key="prepare:"+uploadFileKey(file);
  try{
    onProgress?.('uploading',0);
    const token=await stageUpload(file,key,signal,n=>onProgress?.('uploading',n));
    onProgress?.('compressing',100);
    const form=new FormData();form.set("resumableUploadToken",token);
    const response=await fetch("/api/uploads/prepare",{method:"POST",credentials:"include",body:form,signal});
    const data=await response.json() as {prepared?:PreparedVideoUpload;error?:string};
    if(!response.ok||!data.prepared)throw new Error(data.error||"Cannot prepare this video.");
    void discardResumableUpload(key);return data.prepared;
  }catch(error){if(signal.aborted)void discardResumableUpload(key);throw error;}
}
export async function discardPreparedVideo(token:string) {
  try{await fetch(`/api/uploads/prepare?token=${encodeURIComponent(token)}`,{method:"DELETE",credentials:"include",keepalive:true});}catch{}
}
