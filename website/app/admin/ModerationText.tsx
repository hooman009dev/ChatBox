import type {ReviewFlag} from '@/lib/moderation-flags';
export function ModerationText({text,flags=[]}:{text:string;flags?:ReviewFlag[]}){
  const parts:React.ReactNode[]=[];let cursor=0;
  for(const flag of flags){
    if(flag.start<cursor||flag.end>text.length||flag.end<=flag.start)continue;
    parts.push(text.slice(cursor,flag.start));
    parts.push(<mark className="modReviewHint" key={`${flag.start}:${flag.end}`} title={flag.kind==='threat'?'نشانهٔ احتمالی تهدید؛ نیازمند بررسی متن':'نشانهٔ احتمالی توهین؛ نیازمند بررسی متن'}>{text.slice(flag.start,flag.end)}</mark>);
    cursor=flag.end;
  }
  parts.push(text.slice(cursor));return <>{parts}</>;
}
