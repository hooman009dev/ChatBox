/** The renderer never receives an account token or unrestricted native API. */
export type NativeAction='connection'|'openExternal'|'openGoogle'|'cancelGoogle'|'getGoogleResult'|'saveFile'|'selectScreen'|'systemAudio'|'setBackground'|'getBackground'|'getVersion'|'checkUpdate'|'update'|'migrateLegacy'|'call'|'media'|'applicationSettings'|'getNetworkSettings'|'setNetworkSettings'|'exitApp';
export type NativeConfig={platform:'windows'|'android';publicOrigin:string;version:string;androidApiLevel?:number;development?:boolean;capabilities:Record<string,boolean>};
export interface NativeAdapter {request(action:NativeAction,args?:Record<string,unknown>):Promise<unknown>;onEvent(listener:(event:{type:string;data:unknown})=>void):()=>void;}
declare global {interface Window {__CHATBOX_NATIVE__?:NativeConfig;chatboxNative?:NativeAdapter;}}
export function nativeConfig(){return typeof window==='undefined'?undefined:window.__CHATBOX_NATIVE__;}
export function publicOrigin(){return nativeConfig()?.publicOrigin||(typeof location==='undefined'?'https://chatbox.hooman009.ir':location.origin);}
export function callSocketURL(){const url=new URL('/call-live',publicOrigin());url.protocol=url.protocol==='https:'?'wss:':'ws:';return url.href;}
export async function openNativeExternal(url:string){if(!window.chatboxNative)return false;await window.chatboxNative.request('openExternal',{url});return true;}
