import fs from 'node:fs';
import path from 'node:path';

export type LiveKitConfig={enabled:boolean;canaryUserIds:string[];url:string;internalUrl:string;apiKey:string;apiSecret:string};
/** Private runtime configuration, never imported by the client bundle. */
export function liveKitConfig():LiveKitConfig {
 let privateConfig:Partial<LiveKitConfig>={};
 const ops=path.join(process.cwd(),'.chatbox-ops'),file=path.join(ops,'livekit.json');
 if(fs.existsSync(file)){
  if(fs.lstatSync(ops).isSymbolicLink()||fs.lstatSync(file).isSymbolicLink())throw Error('Linked LiveKit configuration.');
  if(fs.statSync(file).size>8192)throw Error('Invalid LiveKit configuration.');
  privateConfig=JSON.parse(fs.readFileSync(file,'utf8'));
 }
 const value={enabled:process.env.CHATBOX_LIVEKIT_ENABLED===undefined?privateConfig.enabled===true:process.env.CHATBOX_LIVEKIT_ENABLED==='1',
  canaryUserIds:privateConfig.canaryUserIds??[],
  url:process.env.CHATBOX_LIVEKIT_URL||privateConfig.url||'wss://rtc.chatbox.hooman009.ir',
  internalUrl:process.env.CHATBOX_LIVEKIT_INTERNAL_URL||privateConfig.internalUrl||'http://127.0.0.1:7880',
  apiKey:process.env.CHATBOX_LIVEKIT_API_KEY||privateConfig.apiKey||'',
  apiSecret:process.env.CHATBOX_LIVEKIT_API_SECRET||privateConfig.apiSecret||''};
 const publicURL=new URL(value.url),internalURL=new URL(value.internalUrl);
 const qaLoopback=process.env.CHATBOX_QA_LIVEKIT==='1'&&publicURL.protocol==='ws:'&&publicURL.hostname==='127.0.0.1';
 if((publicURL.protocol!=='wss:'&&!qaLoopback)||publicURL.username||publicURL.password||publicURL.pathname!=='/'||publicURL.search||publicURL.hash)throw Error('Invalid LiveKit public URL.');
 if(internalURL.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(internalURL.hostname)||internalURL.username||internalURL.password||internalURL.pathname!=='/'||internalURL.search||internalURL.hash)throw Error('LiveKit API must remain loopback.');
 if(!Array.isArray(value.canaryUserIds)||value.canaryUserIds.length>32||value.canaryUserIds.some(id=>typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(id)))throw Error('Invalid LiveKit test account list.');
 if((value.enabled||value.canaryUserIds.length>0)&&(!value.apiKey||value.apiSecret.length<32))throw Error('LiveKit signing keys are not configured.');
 return value;
}

/** A private server allowlist permits live validation before public rollout. */
export function liveKitEnabledForCall(config:LiveKitConfig,participants:string[]){return config.enabled||(participants.length>0&&participants.every(id=>config.canaryUserIds.includes(id)));}
