import {createHash} from 'node:crypto';
import {MODERN_THEME_IDS} from './site-themes';
/** Account identity and saved creation palette survive every session rotation. */
export function loginTheme(userId:string,_sessionId:string,initialTheme?:string){
 const digest=createHash('sha256').update('chatbox-account-theme-v2\0'+userId).digest();
 const theme=initialTheme==='red'?'sunset':initialTheme;
 return {id:digest.toString('hex').slice(0,24),theme:MODERN_THEME_IDS.includes(theme as typeof MODERN_THEME_IDS[number])?theme!:MODERN_THEME_IDS[digest.readUInt32BE(0)%MODERN_THEME_IDS.length]};
}
