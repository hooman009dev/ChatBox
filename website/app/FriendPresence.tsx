/** Geometry preserved from the original Flutter _FriendPresencePainter. */
export function FriendPresence({online,fa=false}:{online:boolean;fa?:boolean}){
 const label=fa?(online?'دوست · آنلاین':'دوست · آفلاین'):(online?'Friend · online':'Friend · offline');
 return <svg className={`friendPresence ${online?'online':'offline'}`} viewBox="0 0 22 22" role="img" aria-label={label}><circle cx="11" cy="11" r="9.1"/><circle cx="8.7" cy="9" r="2.15"/><circle cx="13.8" cy="9.4" r="1.95"/><path d="M11.4 15Q12.1 12.7 14 12.7Q16 12.7 16.8 15ZM5.2 15Q6.2 12.3 8.8 12.3Q11.4 12.3 12.5 15Z"/></svg>;
}
