export type ExportFile={id:string;url:string;name:string;size?:number;kind?:string;destination?:{nativeId?:string;handle?:FileSystemFileHandle;browser?:boolean}};
export type ExportJob=ExportFile&{status:'queued'|'downloading'|'saving'|'saved'|'handed-off'|'failed'|'cancelled';bytes:number;progress:number;error?:string};
export class DownloadQueue{
 private jobs=new Map<string,ExportJob>();private controllers=new Map<string,AbortController>();private listeners=new Set<()=>void>();private running=0;private disposed=false;
 constructor(private transfer:(job:ExportFile,signal:AbortSignal,progress:(pct:number)=>void,saving:()=>void)=>Promise<void|'handed-off'>,private discard:(job:ExportFile)=>Promise<void>=async()=>{}){}
 snapshot=()=>Array.from(this.jobs.values()).map(j=>({...j}));
 subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};
 private emit(){for(const fn of this.listeners)fn();}
 enqueue(files:ExportFile[]){if(this.disposed)return;if(this.running===0&&![...this.jobs.values()].some(j=>j.status==='failed'||j.status==='queued'))this.jobs.clear();for(const file of files){const old=this.jobs.get(file.id);if(old&&['queued','downloading','saving'].includes(old.status))continue;this.jobs.set(file.id,{...file,status:'queued',bytes:0,progress:0});}this.emit();this.pump();}
 cancel(){for(const j of this.jobs.values()){if(['queued','downloading','saving'].includes(j.status)){if(j.status==='queued')void this.discard(j).catch(()=>{});j.status='cancelled';this.controllers.get(j.id)?.abort();}}this.emit();}
 retry(){if(this.disposed)return;for(const j of this.jobs.values())if(j.status==='failed'){j.status='queued';j.progress=0;j.bytes=0;j.error=undefined;}this.emit();this.pump();}
 dismiss(){if(this.running)return;this.jobs.clear();this.emit();}
 dispose(){this.disposed=true;this.cancel();this.listeners.clear();}
 private pump(){if(this.disposed)return;while(this.running<2){const j=[...this.jobs.values()].find(j=>j.status==='queued');if(!j)break;this.running++;j.status='downloading';const controller=new AbortController();this.controllers.set(j.id,controller);this.emit();void this.transfer(j,controller.signal,pct=>{if(controller.signal.aborted)return;j.progress=Math.min(99,Math.max(0,pct));j.bytes=Math.round((j.size||0)*j.progress/100);this.emit();},()=>{if(!controller.signal.aborted){j.status='saving';this.emit();}}).then(result=>{if(controller.signal.aborted){j.status='cancelled';return;}j.status=result==='handed-off'?'handed-off':'saved';j.progress=100;j.bytes=result==='handed-off'?0:j.size||0;}).catch(e=>{j.status=controller.signal.aborted?'cancelled':'failed';j.error=e instanceof Error?e.message:'Download failed.';}).finally(()=>{this.controllers.delete(j.id);this.running--;this.emit();this.pump();});}}
}
