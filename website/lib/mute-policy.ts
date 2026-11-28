export const MUTE_MINUTES=[1,30,60,90,180] as const;
export function isChatMuted(until?:string|null,now=Date.now()) {return until==='forever'||Boolean(until&&Date.parse(until)>now);}
