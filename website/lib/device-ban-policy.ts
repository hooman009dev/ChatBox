/** Scores are moderation rules, not probabilities or proof of physical identity. */
export const DEVICE_RULES=[
  {key:'gpu',label:'مدل گرافیک',weight:15}, {key:'ram',label:'رم تقریبی',weight:5},
  {key:'cores',label:'هسته‌های قابل مشاهده',weight:5}, {key:'renderer',label:'رابط گرافیکی',weight:5},
  {key:'os',label:'سیستم‌عامل',weight:5}, {key:'browser',label:'مرورگر',weight:3},
  {key:'screen',label:'ابعاد صفحه',weight:2}, {key:'dpr',label:'تراکم پیکسل',weight:2},
  {key:'network',label:'شبکهٔ یکسان',weight:3}
] as const;
export type DeviceKey=typeof DEVICE_RULES[number]['key'];
export type DeviceSignals=Partial<Record<DeviceKey,string|number>>;
export const DEVICE_POLICY={version:2,suspect:20,high:35,usernameWeight:4,maxScore:49};
export function normalizeUsernameStem(value:string){return value.normalize('NFKC').toLowerCase().replace(/^@/,'').replace(/[\s_.-]+/g,'').replace(/[0-9]+$/,'').slice(0,32);}
export function usernameSimilarity(a:string,b:string){
  const left=normalizeUsernameStem(a),right=normalizeUsernameStem(b);
  if(left.length<4||right.length<4)return {points:0,kind:'none'};
  if(left===right)return {points:4,kind:'same_stem'};
  const row=Array.from({length:right.length+1},(_,i)=>i);
  for(let i=1;i<=left.length;i++){let previous=row[0];row[0]=i;for(let j=1;j<=right.length;j++){const old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,previous+(left[i-1]===right[j-1]?0:1));previous=old;}}
  return row[right.length]===1&&Math.min(left.length,right.length)>=5?{points:2,kind:'one_edit'}:{points:0,kind:'none'};
}
export function cleanDeviceSignals(value:unknown):DeviceSignals{
  if(!value||typeof value!=='object'||Array.isArray(value))return {};
  const input=value as Record<string,unknown>,output:DeviceSignals={};
  for(const {key} of DEVICE_RULES){
    if(key==='network')continue; // Only the server may supply the network signal.
    const raw=input[key];
    if(['ram','cores','dpr'].includes(key)){
      if(typeof raw!=='number'||!Number.isFinite(raw)||raw<=0)continue;
      if(key==='ram'&&raw>4096||key==='cores'&&(!Number.isInteger(raw)||raw>1024)||key==='dpr'&&raw>16)continue;
      output[key]=raw;
    }else if(typeof raw==='string'&&raw.length<=240){
      let text=raw.trim().toLowerCase().replace(/\s+/g,' ');
      if(!text||['unknown','unknown browser','unknown ip','generic','angle','webkit webgl','n/a'].includes(text))continue;
      if(key==='screen'){const match=/^(\d{2,5})x(\d{2,5})$/.exec(text);if(!match)continue;text=[Number(match[1]),Number(match[2])].sort((a,b)=>a-b).join('x');}
      output[key]=text;
    }
  }
  return output;
}
export function scoreDeviceMatch(previous:DeviceSignals,current:DeviceSignals,oldName:string,newName:string){
  let score=0,available=0;
  const evidence=DEVICE_RULES.map(rule=>{
    const before=previous[rule.key],after=current[rule.key],known=before!==undefined&&after!==undefined;
    if(known)available++;
    const match=known&&before===after,points=match?rule.weight:0;score+=points;
    return {...rule,before:rule.key==='network'?before?'ثبت شده':null:before??null,after:rule.key==='network'?after?'ثبت شده':null:after??null,state:!known?'unknown':match?'match':'different',points};
  });
  const username=usernameSimilarity(oldName,newName);score+=username.points;
  // GPU and renderer belong to the same family; require another hardware
  // family for automatic enforcement and enough measured data overall.
  const matched=new Set(evidence.filter(row=>row.state==='match').map(row=>row.key));
  const hardwareFamilies=Number(matched.has('gpu')||matched.has('renderer'))+Number(matched.has('ram'))+Number(matched.has('cores'));
  const high=score>=DEVICE_POLICY.high&&available>=6&&hardwareFamilies>=2;
  return {score,available,hardwareFamilies,evidence,username,level:high?'high':score>=DEVICE_POLICY.suspect?'suspect':'weak'} as const;
}
