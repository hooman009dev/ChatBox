import {execFile} from "node:child_process";
import {ffmpegPath} from "./video-compression";

const cache = new Map<string, Promise<Buffer | null>>();
const lanes: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
let nextLane = 0;

export function musicCover(filePath: string, revision: string): Promise<Buffer | null> {
 const key = filePath + "\0" + revision;
 const existing = cache.get(key);
 if (existing) return existing;
 const lane = nextLane++ % lanes.length;
 const job = lanes[lane].then(() => new Promise<Buffer | null>(resolve => {
  execFile(ffmpegPath(), [
   "-hide_banner","-loglevel","error","-nostdin","-protocol_whitelist","file,pipe",
   "-max_alloc","33554432","-probesize","4194304","-threads","1","-i",filePath,
   "-map","0:v:0","-frames:v","1","-filter_threads","1","-vf","scale=160:160:force_original_aspect_ratio=decrease",
   "-c:v","mjpeg","-threads","1","-f","image2pipe","pipe:1",
  ], {encoding:"buffer",maxBuffer:131072,timeout:5000,windowsHide:true}, (error, bytes) => {
   resolve(error || bytes.length === 0 ? null : bytes);
  });
 }));
 lanes[lane] = job;
 if(cache.size>=64) {
  const oldest = cache.keys().next().value;
  if(oldest)cache.delete(oldest);
 }
 cache.set(key,job);
 return job;
}
