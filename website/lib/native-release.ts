import {releaseURL} from './release-upstream';
import {createHash} from 'crypto';
import {createReadStream, openSync, constants, promises as fs} from 'fs';
import path from 'path';

export const RELEASE_PLATFORMS=['windows','android'] as const;
export type ReleasePlatform=typeof RELEASE_PLATFORMS[number];
export type ReleaseArtifact={buildNumber?:number;downloadUrl?:string;source?:'remote';signatureOnly?:boolean;releaseId?:string;file:string;size:number;sha256:string;version:string;minimumVersion:string;security:boolean;changelog:string[];changelogPremium?:string[]};
export type NativeRelease={version:string;publishedAt:string;campaign:string;files:Record<ReleasePlatform,ReleaseArtifact>};
export function validReleaseVersion(value:unknown):value is string{return typeof value==='string'&&/^(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})\.(0|[1-9]\d{0,4})$/.test(value);}
const verified=new Map<string,{stamp:string;sha256:string}>();
const hashing=new Map<string,{stamp:string;promise:Promise<{size:number;sha256:string}>}>();

// No configurable public path, arbitrary filename or followed operation links.
async function privatePath(root:string,relative:string){
  let current=root;
  if((await fs.lstat(root)).isSymbolicLink())throw Error('Linked source');
  for(const segment of relative.split('/')){
    if(!segment||segment==='.'||segment==='..')throw Error('Invalid release path');
    current=path.join(current,segment);
    if((await fs.lstat(current)).isSymbolicLink())throw Error('Linked release path');
  }
  return current;
}
async function checksum(file:string){
  const stat=await fs.stat(file);if(!stat.isFile())throw Error('Not a release file');
  const stamp=[stat.size,stat.mtimeMs,stat.ctimeMs,stat.ino].join(':');
  const cached=verified.get(file);if(cached?.stamp===stamp)return {size:stat.size,sha256:cached.sha256};
  const active=hashing.get(file);if(active?.stamp===stamp)return active.promise;
  const promise=(async()=>{
    const hash=createHash('sha256');
    for await(const chunk of createReadStream(file,{fd:openSync(file,constants.O_RDONLY|(constants.O_NOFOLLOW||0)),autoClose:true}))hash.update(chunk);
    const after=await fs.stat(file);if([after.size,after.mtimeMs,after.ctimeMs,after.ino].join(':')!==stamp)throw Error('Release changed during verification');
    const sha256=hash.digest('hex');verified.set(file,{stamp,sha256});return {size:stat.size,sha256};
  })();
  hashing.set(file,{stamp,promise});try{return await promise;}finally{if(hashing.get(file)?.promise===promise)hashing.delete(file);}
}
export function artifactMetadata(platform:ReleasePlatform,expected:any,fallback:unknown):ReleaseArtifact|null{
 const version=expected?.version??fallback,minimumVersion=expected?.minimumVersion??'0.0.0',file=expected?.file;
 const signatureOnly=expected?.source==='remote'&&expected?.signatureOnly===true;
 if(!validReleaseVersion(version)||!validReleaseVersion(minimumVersion)||typeof file!=='string'||!(platform==='windows'?/^ChatBox-Setup-\d+\.\d+\.\d+(?:-[a-f0-9]{12})?-x64\.exe$/:/^ChatBox-\d+\.\d+\.\d+(?:-[a-f0-9]{12})?\.apk$/).test(file)||!Number.isSafeInteger(expected.size)||expected.size<(signatureOnly?0:4)||expected.size>1073741824||!(signatureOnly&&expected.sha256===''||/^([a-f0-9]{64})$/.test(expected.sha256)))return null;
 for(const notes of [expected.changelog,expected.changelogPremium])if(notes!==undefined&&(!Array.isArray(notes)||notes.length>100||notes.some((line:unknown)=>typeof line!=='string'||line.length>2000)))return null;
 if(expected.buildNumber!==undefined&&(!Number.isSafeInteger(expected.buildNumber)||expected.buildNumber<1||expected.buildNumber>2147483647))return null;
 let remote={};if(expected.source==='remote'){try{remote={source:'remote',downloadUrl:releaseURL(expected.downloadUrl)};}catch{return null;}}
 const result={...remote,...(signatureOnly?{signatureOnly:true}:{}),...(expected.buildNumber?{buildNumber:expected.buildNumber}:{}),file,size:expected.size,sha256:expected.sha256,version,minimumVersion,security:expected.security===true,changelog:expected.changelog||[],...(expected.changelogPremium!==undefined?{changelogPremium:expected.changelogPremium}:{})};
 return {...result,releaseId:releaseIdentity(result)};
}
export function releaseIdentity(item:Pick<ReleaseArtifact,'version'|'buildNumber'|'downloadUrl'|'sha256'|'file'>){return createHash('sha256').update(JSON.stringify([item.version,item.buildNumber||0,item.downloadUrl||item.file,item.sha256||''])).digest('hex');}
export function legacyReleaseCompatible(item:ReleaseArtifact){return item.size>=4&&/^[a-f0-9]{64}$/.test(item.sha256);}
export async function nativeReleaseInventory(root=process.cwd()){
 const files:Partial<Record<ReleasePlatform,ReleaseArtifact&{verified:boolean}>>={},issues:Partial<Record<ReleasePlatform,string>>={};
 try{const manifest=await privatePath(root,'.chatbox-ops/app-releases/manifest.json');if((await fs.stat(manifest)).size>65536)throw Error('Invalid manifest');const input=JSON.parse(await fs.readFile(manifest,'utf8'));
  for(const platform of RELEASE_PLATFORMS){if(!input.files?.[platform])continue;const item=artifactMetadata(platform,input.files[platform],input.version);if(!item){issues[platform]='مشخصات این نسخه معتبر نیست؛ فایل این پلتفرم رو دوباره آپلود کن.';continue;}files[platform]={...item,verified:false};if(item.source==='remote'){files[platform]!.verified=true;continue;}try{const actual=await checksum(await privatePath(root,`.chatbox-ops/app-releases/${platform}/${item.file}`));if(actual.size!==item.size||actual.sha256!==item.sha256)throw Error('Checksum mismatch');files[platform]!.verified=true;}catch{issues[platform]='فایل این نسخه پیدا نشد یا بررسی سلامت رو پاس نکرد؛ دوباره آپلودش کن.';}}
  return {files,issues,publishedAt:typeof input.publishedAt==='string'?input.publishedAt:null};
 }catch(error){return {files,issues,publishedAt:null,error:(error as NodeJS.ErrnoException).code==='ENOENT'?null:'فهرست انتشار خونده نشد؛ فایل‌های انتشار و مشخصاتشون رو بررسی کن.'};}
}
export async function nativeRelease(root=process.cwd()):Promise<NativeRelease|null>{
  try{
    const manifest=await privatePath(root,'.chatbox-ops/app-releases/manifest.json');
    if((await fs.stat(manifest)).size>65536)return null;
    const input=JSON.parse(await fs.readFile(manifest,'utf8'));
    if(input.enabled!==true||!validReleaseVersion(input.version)||!Number.isFinite(Date.parse(input.publishedAt))||Date.parse(input.publishedAt)>Date.now())return null;
    const files={} as NativeRelease['files'];
    for(const platform of RELEASE_PLATFORMS){
      const item=artifactMetadata(platform,input.files?.[platform],input.version);if(!item)return null;
      if(item.source!=='remote'){const actual=await checksum(await privatePath(root,`.chatbox-ops/app-releases/${platform}/${item.file}`));
      if(actual.size!==item.size||actual.sha256!==item.sha256)return null;}
      files[platform]=item;
    }
    return {version:input.version,publishedAt:input.publishedAt,campaign:'native-1.1.0',files};
  }catch{return null;}
}
export async function releaseFile(release:NativeRelease,platform:ReleasePlatform){return privatePath(process.cwd(),`.chatbox-ops/app-releases/${platform}/${release.files[platform].file}`);}

export function byteRange(value:string|null,size:number):{start:number;end:number}|null|'invalid'{
  if(!value)return null;
  const match=/^bytes=(\d*)-(\d*)$/.exec(value);if(!match||(!match[1]&&!match[2]))return 'invalid';
  let start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]));
  let end=match[1]?(match[2]?Math.min(size-1,Number(match[2])):size-1):size-1;
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return 'invalid';
  return {start,end};
}

/** Premium notes fall back to the public list for legacy releases or an empty premium editor. */
export function releaseChangelog(item:ReleaseArtifact,premium:boolean){return premium&&item.changelogPremium?.length?item.changelogPremium:item.changelog;}
