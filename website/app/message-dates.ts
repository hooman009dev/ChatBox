export function messageDayLabel(iso:string,fa:boolean,now=new Date()) {
  const date=new Date(iso);if(!Number.isFinite(date.getTime()))return '';
  const day=(d:Date)=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate());
  const difference=(day(now)-day(date))/86400000;
  if(difference===0)return fa?'امروز':'Today';
  if(difference===1)return fa?'یک روز پیش':'1 day ago';
  return new Intl.DateTimeFormat(fa?'fa-IR-u-ca-gregory':'en',{month:'long',day:'numeric',...(date.getFullYear()!==now.getFullYear()?{year:'numeric' as const}:{})}).format(date);
}
