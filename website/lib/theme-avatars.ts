// Keep the original order fixed: existing placeholder identities depend on it.
export const ORIGINAL_THEME_AVATARS = [
  { id: "amethyst", label: "Nova", fa: "نوا" },
  { id: "cyan", label: "Atlas", fa: "اطلس" },
  { id: "rose", label: "Aria", fa: "آریا" },
  { id: "orange", label: "Blaze", fa: "شعله" },
  { id: "green", label: "Lens", fa: "لنز" },
  { id: "aurora", label: "Flora", fa: "فلورا" },
  { id: "red", label: "Phoenix", fa: "ققنوس" },
  { id: "black_glass", label: "Onyx", fa: "اونیکس" },
  { id: "sunset", label: "Sol", fa: "سول" },
  { id: "ocean", label: "Marin", fa: "مارین" },
] as const;

export type AvatarFamily = typeof ORIGINAL_THEME_AVATARS[number]['id'];
export type ThemeAvatar = {id:string;label:string;fa:string;family:AvatarFamily;variant:'original'|'companion'};
const COMPANION_AVATARS = [
  {id:'amethyst_riff',family:'amethyst',label:'Riff',fa:'ریف'},
  {id:'cyan_glide',family:'cyan',label:'Glide',fa:'گلاید'},
  {id:'rose_pixel',family:'rose',label:'Pixel',fa:'پیکسل'},
  {id:'orange_mochi',family:'orange',label:'Mochi',fa:'موچی'},
  {id:'green_sprout',family:'green',label:'Sprout',fa:'جوانه'},
  {id:'aurora_twirl',family:'aurora',label:'Twirl',fa:'چرخک'},
  {id:'red_ember',family:'red',label:'Ember',fa:'اخگر'},
  {id:'black_glass_mist',family:'black_glass',label:'Mist',fa:'مه'},
  {id:'sunset_scout',family:'sunset',label:'Scout',fa:'کاوش'},
  {id:'ocean_ripple',family:'ocean',label:'Ripple',fa:'موجک'},
] as const;
export const THEME_AVATARS: readonly ThemeAvatar[] = ORIGINAL_THEME_AVATARS.flatMap<ThemeAvatar>(original=>[
  {...original,family:original.id,variant:'original'},
  ...COMPANION_AVATARS.filter(avatar=>avatar.family===original.id).map(avatar=>({...avatar,variant:'companion' as const})),
]);

/** Five distinct color families per visit, stable until the editor closes. */
export function suggestedThemeAvatars(random:()=>number=Math.random,previousIds:readonly string[]=[]):ThemeAvatar[]{
  const families:AvatarFamily[]=ORIGINAL_THEME_AVATARS.map(avatar=>avatar.id);
  for(let i=families.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[families[i],families[j]]=[families[j],families[i]];}
  const pick=(family:AvatarFamily)=>{const candidates=THEME_AVATARS.filter(avatar=>avatar.family===family);return candidates[Math.floor(random()*candidates.length)];};
  const choices=families.slice(0,5).map(pick);
  if(previousIds.length===5&&choices.map(v=>v.id).sort().join('|')===[...previousIds].sort().join('|'))choices[4]=pick(families[5]);
  return choices;
}

export function themeAvatarUrl(id: string, full = false) {
  if (!THEME_AVATARS.some(avatar => avatar.id === id)) throw new Error("Unknown theme avatar.");
  return `/avatars/themes/${id}${full ? ".png" : "-small.webp"}`;
}

export function fullAvatarUrl(url: string) {
  return url.replace(/(\/avatars\/themes\/[a-z_]+)-small\.webp$/, "$1.png");
}

export function placeholderAvatarUrl(identity: string, source?: string) {
  const preset = source?.match(/\/avatars\/themes\/([a-z_]+)(?:-small\.webp|\.png)$/)?.[1];
  let hash = 0;
  for (let i = 0; i < identity.length; i++) hash = (Math.imul(hash, 31) + identity.charCodeAt(i)) >>> 0;
  const id = THEME_AVATARS.find(item => item.id === preset)?.id ?? ORIGINAL_THEME_AVATARS[hash % ORIGINAL_THEME_AVATARS.length].id;
  return `/avatars/placeholders/${id}.webp`;
}
