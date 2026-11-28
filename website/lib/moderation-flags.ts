export type ReviewFlag={start:number;end:number;kind:'threat'|'insult'};
// Review hints only. Bounded, local pattern matching; no model or external call.
const rules:ReadonlyArray<{kind:ReviewFlag['kind'];pattern:RegExp}>=[
  {kind:'threat',pattern:/(?<![\p{L}\p{N}])(?:می[\s‌]*کشمت|خواه?م\s+کشتت|سرت\s*(?:رو|را)\s*می[\s‌]*برم|آتیشت\s*می[\s‌]*زنم|(?:i\s*(?:will|'ll)\s+)?(?:kill|murder|stab|shoot)\s+you)(?![\p{L}\p{N}])/gu},
  {kind:'insult',pattern:/(?<![\p{L}\p{N}])(?:کسکش|کصکش|جاکش|کونی|بی[\s‌]*شعور|احمق|عوضی|(?:fuck\s+you|asshole|bitch|motherfucker|idiot))(?![\p{L}\p{N}])/gu},
];
export function moderationFlags(text:string):ReviewFlag[]{
  // These substitutions preserve original UTF-16 offsets used by the renderer.
  const input=text.slice(0,16000).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[A-Z]/g,c=>c.toLowerCase());
  const flags:ReviewFlag[]=[];
  for(const rule of rules){rule.pattern.lastIndex=0;for(const match of input.matchAll(rule.pattern)){
    flags.push({start:match.index!,end:match.index!+match[0].length,kind:rule.kind});
    if(flags.length>=100)break;
  }}
  return flags.sort((a,b)=>a.start-b.start||b.end-a.end).filter((flag,index,all)=>!all.slice(0,index).some(previous=>previous.end>flag.start));
}
