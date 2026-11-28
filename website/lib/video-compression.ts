import {promises as fs, existsSync} from "fs";
import {spawn} from "child_process";
import {availableParallelism} from 'os';

export function ffmpegPath() {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  // PM2 may have a smaller PATH than an interactive SSH shell.
  if (process.platform !== "win32") for (const candidate of ["/usr/bin/ffmpeg","/usr/local/bin/ffmpeg"]) if (existsSync(candidate)) return candidate;
  return "ffmpeg";
}
/** Keep the original unless conversion succeeds and is genuinely smaller. */
export async function compressVideo(input:string):Promise<string> {
  const output=input+".optimized.mp4";
  try {
    await new Promise<void>((resolve,reject)=>{
      const threads=String(Math.max(1,Math.min(4,Math.floor(availableParallelism()/2))));
      const child=spawn(ffmpegPath(),["-hide_banner","-loglevel","error","-nostdin","-y","-i",input,"-map","0:v:0","-map","0:a:0?","-vf","scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2","-filter_threads","1","-c:v","libx264","-preset","superfast","-crf","23","-maxrate","1800k","-bufsize","3600k","-fpsmax","30","-pix_fmt","yuv420p","-c:a","aac","-b:a","96k","-movflags","+faststart","-threads",threads,output],{stdio:["ignore","ignore","pipe"],windowsHide:true});
      let stderr="",timedOut=false,settled=false;
      let forceKill:ReturnType<typeof setTimeout>|undefined;
      const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);clearTimeout(forceKill);error?reject(error):resolve();};
      const timer=setTimeout(()=>{timedOut=true;child.kill();forceKill=setTimeout(()=>child.kill("SIGKILL"),5000);},120000);
      child.stderr.on("data",chunk=>{stderr=(stderr+String(chunk)).slice(-8192);});
      child.once("error",()=>finish(new Error("Video compression is unavailable on the server. FFmpeg must be installed. You can send original quality.")));
      child.once("close",code=>{
        if(timedOut){finish(new Error("Video compression timed out. Try sending original quality."));return;}
        if(code===0){finish();return;}
        const reason=/Unknown encoder|Encoder .* not found/i.test(stderr)
          ? "The server video encoder is unavailable. Install FFmpeg with H.264 support, or send original quality."
          : "Cannot decode or compress this video. Try sending original quality.";
        finish(new Error(reason));
      });
    });
    const [original,converted]=await Promise.all([fs.stat(input),fs.stat(output)]);
    if(converted.size>0&&converted.size<original.size){await fs.unlink(input);return output;}
    await fs.unlink(output);return input;
  } catch(error){await fs.unlink(output).catch(()=>undefined);throw error;}
}
