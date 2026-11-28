import {askGalleryPermission} from "./ExportPermissionGate";
import {nativeConfig} from '../packages/chatbox-client/runtime';
import type {ExportFile} from './download-queue';
type Pickers={showSaveFilePicker?:(options:{suggestedName:string})=>Promise<FileSystemFileHandle>;showDirectoryPicker?:()=>Promise<FileSystemDirectoryHandle>};
/** Ask for destinations in the click path, before waiting for any media bytes. */
export async function prepareExportFiles(files:ExportFile[]){
 const config=nativeConfig(),pickers=window as unknown as Pickers,result:ExportFile[]=[];
 try {
 if(config?.platform==='android'&&config.androidApiLevel!==undefined&&config.androidApiLevel<29&&files.some(f=>['image','video'].includes(f.kind||''))){if(!await askGalleryPermission())return [];const permission=await fetch('/__native/files/prepare',{method:'POST',headers:{'X-ChatBox-Gallery':'1'},body:''});if(!permission.ok)throw Error('Gallery permission was not granted.');}
 if(!config&&files.length>1&&pickers.showDirectoryPicker){const directory=await pickers.showDirectoryPicker();const names=new Set<string>();for(const file of files){let name=file.name.replace(/[\\/\x00-\x1f]/g,'_')||'download';const base=name;let n=1;let exists=true;while(true){try{await directory.getFileHandle(name);exists=true;}catch(e){if(e instanceof DOMException&&e.name==='NotFoundError')exists=false;else if(e instanceof DOMException&&e.name==='TypeMismatchError')exists=true;else throw e;}if(!exists&&!names.has(name.toLowerCase()))break;if(n>1000)throw Error('Choose another download folder.');const dot=base.lastIndexOf('.');name=dot>0?base.slice(0,dot)+' ('+(n++)+')'+base.slice(dot):base+' ('+(n++)+')';}names.add(name.toLowerCase());result.push({...file,destination:{handle:await directory.getFileHandle(name,{create:true})}});}return result;}
 for(const file of files){if(config){if(config.platform==='android'&&['image','video'].includes(file.kind||'')){result.push({...file,destination:{}});continue;}const response=await fetch('/__native/files/prepare',{method:'POST',headers:{'X-ChatBox-Filename':encodeURIComponent(file.name),'Content-Type':'application/octet-stream'},body:''});if(!response.ok)throw Error('Could not choose a download destination.');const destination=await response.json();if(destination.cancelled)continue;result.push({...file,destination:{nativeId:destination.exportId}});}else if(files.length===1&&pickers.showSaveFilePicker){result.push({...file,destination:{handle:await pickers.showSaveFilePicker({suggestedName:file.name})}});}else result.push({...file,destination:{browser:true}});}
 return result;
 } catch(error) {await Promise.all(result.map(discardExportDestination));throw error;}
}
export async function discardExportDestination(file:ExportFile){if(file.destination?.nativeId)await fetch('/__native/files/discard',{method:'POST',headers:{'X-ChatBox-Export-Id':file.destination.nativeId},body:'',keepalive:true}).catch(()=>{});}
