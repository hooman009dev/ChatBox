import {experimentalThemeTokens,type ExperimentalTheme} from './experimental-theme';
/** Modern palettes; Classic uses the original stylesheet colors. */
const palette=(name:string,primary:string,secondary:string,background:string,surface:string,surfaceRaised:string,surfaceHover:string,outgoing:string,incoming:string,actionText='#ffffff'):ExperimentalTheme&{actionText:string}=>({format:'chatbox.theme',version:1,name,actionText,colors:{primary,secondary,background,surface,surfaceRaised,surfaceHover,outgoing,incoming,text:'#f8faff',textSecondary:'#d4ddeb',textMuted:'#a4afc3',messageText:'#ffffff'}});
export const VIVID_THEMES={
 amethyst:palette('Amethyst','#a020ff','#2468dc','#070a15','#111529','#191f35','#242d46','#6921ba','#182540'),
 cyan:palette('Cyan','#00e5ff','#0066ff','#000a10','#01121c','#041f2b','#073448','#005c99','#062837'),
 rose:palette('Rose','#ff1985','#a300ff','#10000a','#1e0616','#300a26','#4c103e','#a40e63','#321029'),
 orange:palette('Orange','#ffbb00','#ff4000','#120700','#000000','#050200','#100800','#ff6500','#100a04','#ffffff'),
 green:palette('Green','#20d81a','#8dff00','#020900','#061305','#0b2108','#14370d','#0d6816','#102c0c','#031a02'),
 aurora:palette('Aurora','#00efbd','#ffce00','#000e12','#001a20','#002932','#03404a','#007664','#063137','#00201a'),
 black_glass:palette('Black Glass','#d7e5f2','#7e91a6','#030507','#080b10','#11161e','#202832','#263440','#141c24','#07101c'),
 sunset:palette('Red','#ff4b00','#ff007a','#130006','#24080e','#380d19','#531329','#bb234d','#3b1227'),
 vice_sunset:palette('Vice Sunset','#af68ff','#54caff','#100c24','#211433','#312248','#403255','#65349a','#202947','#160e26'),
 ocean:palette('Ocean','#0400ff','#020080','#05070d','#080f1c','#101b2e','#1a2a42','#172b85','#111f34'),
};
export type VividThemeId=keyof typeof VIVID_THEMES;
export function vividThemeCss(){return Object.entries(VIVID_THEMES).map(([id,theme])=>{
 const tokens={...experimentalThemeTokens(theme),'--on-saved':'#080b10','--accent-amethyst-300':`color-mix(in srgb, ${theme.colors.primary} 65%, #ffffff)`,'--accent-blue-400':`color-mix(in srgb, ${theme.colors.secondary} 55%, #ffffff)`,'--vivid-primary':theme.colors.primary,'--vivid-secondary':theme.colors.secondary,'--vivid-action-text':theme.actionText,'--vivid-incoming':theme.colors.incoming,'--control-gradient':`linear-gradient(135deg, ${theme.colors.primary}, ${theme.colors.secondary})`};
 if(id==='black_glass'){tokens['--surface-1']='rgba(8,11,16,.66)';tokens['--surface-2']='rgba(20,26,34,.62)';tokens['--surface-3']='rgba(38,48,60,.58)';}
 if(id==='vice_sunset'){tokens['--accent-amethyst-300']='#ffe292';tokens['--control-gradient']='linear-gradient(115deg,#c298ff 0%,#77d2ff 60%,#ffe292 100%)';}
 if(id==='orange'){tokens['--accent-amethyst-300']='#ffb64a';tokens['--accent-blue-400']='#ffb44b';tokens['--control-gradient']='linear-gradient(145deg,#ff9500,#ff7600)';}
 return `[data-theme-scope="welcome"][data-color-theme="${id}"],html:not([data-theme-edition="classic"]) [data-color-theme="${id}"],html[data-color-theme="${id}"]:not([data-theme-edition="classic"]){${Object.entries(tokens).map(([k,v])=>`${k}:${v}!important`).join(';')}}`;
 }).join('\n');}
