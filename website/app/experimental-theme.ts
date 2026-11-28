import {nativeConfig} from "../packages/chatbox-client/runtime";
import {accentForeground} from './contrast-color';
export const EXPERIMENTAL_THEME_VERSION=1;
export const DEFAULT_EXPERIMENTAL_THEME={format:'chatbox.theme' as const,version:1 as const,name:'تم من',colors:{primary:'#7e56d9',secondary:'#74a8f7',background:'#070914',surface:'#101528',surfaceRaised:'#171d33',surfaceHover:'#1f2741',text:'#f4f7ff',textSecondary:'#c8d0e8',textMuted:'#93a1c4',outgoing:'#6a56cf',incoming:'#26344f',messageText:'#ffffff'}};
export type ExperimentalTheme=typeof DEFAULT_EXPERIMENTAL_THEME;
export type ThemeColor=keyof ExperimentalTheme['colors'];
export const THEME_COLOR_KEYS=Object.keys(DEFAULT_EXPERIMENTAL_THEME.colors) as ThemeColor[];
export function isLocalThemeHost(host:string){if(nativeConfig())return false;return ['localhost','127.0.0.1','::1','[::1]'].includes(host.toLowerCase());}
export function parseExperimentalTheme(raw:string):ExperimentalTheme{
 if(raw.length>16000)throw Error('Theme text is too long.');
 const parsed=JSON.parse(raw);if(!parsed||parsed.format!=='chatbox.theme'||parsed.version!==1||typeof parsed.name!=='string'||!parsed.name.trim()||parsed.name.length>80||!parsed.colors||typeof parsed.colors!=='object')throw Error('Invalid ChatBox theme.');
 const colors={...DEFAULT_EXPERIMENTAL_THEME.colors};for(const key of THEME_COLOR_KEYS){if(typeof parsed.colors[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(parsed.colors[key]))throw Error('Invalid color: '+key);colors[key]=parsed.colors[key].toLowerCase();}
 return {format:'chatbox.theme',version:1,name:parsed.name.trim(),colors};
}
export function themeFromPalette(raw:string,current:ExperimentalTheme):ExperimentalTheme{
 if(raw.trim().startsWith('{'))return parseExperimentalTheme(raw);
 if(raw.length>16000)throw Error('Palette is too long.');
 const codes=raw.match(/#[a-f0-9]{6}\b/gi);if(!codes||codes.length<2||codes.length>THEME_COLOR_KEYS.length)throw Error('Paste 2–12 hex colors or a ChatBox theme JSON.');
 const colors={...current.colors};codes.forEach((color,i)=>{colors[THEME_COLOR_KEYS[i]]=color.toLowerCase();});
 const blend=(a:string,b:string,weight:number)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*weight+parseInt(b.slice(i,i+2),16)*(1-weight)).toString(16).padStart(2,'0')).join('');
 if(codes.length<10)colors.outgoing=blend(colors.primary,colors.background,.85);
 if(codes.length<11)colors.incoming=blend(colors.secondary,colors.surface,.25);
 return {...current,colors};
}
/** Only validated hex values enter the stylesheet. Export contains portable source colors. */
export function experimentalThemeTokens(theme:ExperimentalTheme){const c=theme.colors,lightPrimary='#'+[1,3,5].map(i=>Math.round(parseInt(c.primary.slice(i,i+2),16)*.65+255*.35).toString(16).padStart(2,'0')).join(''),mix=(a:string,b:string,n:number)=>`color-mix(in srgb, ${a} ${n}%, ${b})`;return {
 '--surface-0':c.background,'--surface-1':c.surface,'--surface-2':c.surfaceRaised,'--surface-3':c.surfaceHover,
 '--accent-amethyst-300':mix(c.primary,'#ffffff',65),'--accent-amethyst-400':c.primary,'--accent-amethyst-500':c.primary,'--accent-amethyst-600':mix(c.primary,'#000000',78),
 '--accent-blue-400':c.secondary,'--accent-blue-500':c.secondary,'--accent-blue-600':mix(c.secondary,'#000000',78),
 '--text-primary':c.text,'--text-secondary':c.textSecondary,'--text-muted':c.textMuted,'--tg-own':c.outgoing,'--experimental-incoming':c.incoming,'--experimental-message-text':c.messageText,
 '--tg-primary':c.primary,'--tg-primary-dark':mix(c.primary,'#000000',78),'--tg-bg-0':c.background,'--tg-bg-1':c.surface,'--tg-bg-2':c.surfaceRaised,'--tg-bg-3':c.surfaceHover,'--tg-text':c.text,'--tg-muted':c.textMuted,
 '--text':c.text,'--muted':c.textMuted,'--accent':c.primary,'--accent2':c.secondary,
 '--cb-room-accent':c.primary,'--cb-room-bg':c.background,'--cb-room-panel':c.surface,
 '--on-accent':accentForeground(c.primary),'--on-secondary':accentForeground(c.secondary),'--on-control':accentForeground(c.primary,c.secondary),'--on-saved':accentForeground(lightPrimary,c.secondary),
 };}
