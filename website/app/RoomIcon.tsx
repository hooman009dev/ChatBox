import {CallIcon} from './CallIcon';

export type RoomIconName='phone'|'mic'|'micOff'|'video'|'videoOff'|'end'|'screen'|'minimize'|'speaker'|'play'|'pause'|'back'|'forward'|'expand'|'more'|'close'|'chevron'|'cinema'|'chat'|'invite'|'settings'|'check'|'file'|'subtitle'|'muted'|'stop'|'rotate'|'host'|'remove';
export function RoomIcon({name}:{name:RoomIconName}) {
 if(['phone','mic','micOff','video','videoOff','end','screen','minimize','speaker','rotate'].includes(name))return <CallIcon name={name as 'phone'|'mic'|'micOff'|'video'|'videoOff'|'end'|'screen'|'minimize'|'speaker'|'rotate'}/>;
 return <svg className="cbRoomIcon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
  {name==='play'&&<path d="m9 5 10 7-10 7Z" fill="currentColor" stroke="none"/>}
  {name==='pause'&&<><rect x="6" y="4.5" width="4.5" height="15" rx="1.5" fill="currentColor" stroke="none"/><rect x="13.5" y="4.5" width="4.5" height="15" rx="1.5" fill="currentColor" stroke="none"/></>}
  {(name==='back'||name==='forward')&&<><g transform={name==='forward'?'translate(24 0) scale(-1 1)':undefined}><path d="M5 8a8 8 0 1 1-1 8M5 3v5h5"/></g><path d="M9 11v6m3-5c0-1 4-1 4 0v4c0 1-4 1-4 0Z" strokeWidth="1.4"/></>}
  {name==='expand'&&<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5"/>}
  {name==='more'&&[5,12,19].map(cx=><circle key={cx} cx={cx} cy="12" r="1.8" fill="currentColor" stroke="none"/>)}
  {name==='close'&&<path d="m6 6 12 12M6 18 18 6"/>}
  {name==='chevron'&&<path d="m8 5 7 7-7 7"/>}
  {name==='cinema'&&<><path fill="currentColor" stroke="none" d="M3 10h18v9a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Zm0-2-.5-3a2 2 0 0 1 1.6-2.3L18.8.3a1.8 1.8 0 0 1 2.1 1.5l.4 2.7-4.2.7-2.6-2.5-3.6.6 2.6 2.5-4 .7L6.9 4l-2.3.4L7.2 7Z"/><path d="m10 13 5 3-5 3Z" fill="var(--cb-room-panel,#171d33)" stroke="none"/></>}
  {name==='chat'&&<path d="M21 11a8.5 8.5 0 0 1-9 8H5l-3 2 1-6a8 8 0 0 1-1-4 9.5 9.5 0 0 1 19 0ZM7 10h10M7 14h6"/>}
  {name==='invite'&&<><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 13-3m4-6v10m-5-5h10"/></>}
  {name==='settings'&&<><path d="M4 6h16M4 12h16M4 18h16"/><circle cx="9" cy="6" r="2" fill="var(--cb-room-panel, #171d33)"/><circle cx="16" cy="12" r="2" fill="var(--cb-room-panel, #171d33)"/><circle cx="8" cy="18" r="2" fill="var(--cb-room-panel, #171d33)"/></>}
  {name==='check'&&<path d="m5 12 4 4L19 6"/>}
  {name==='host'&&<><path d="m3 6 4 4 5-7 5 7 4-4-2 13H5Z"/><path d="M6 22h12"/></>}
  {name==='remove'&&<><circle cx="9" cy="7" r="4"/><path d="M2 21v-2a7 7 0 0 1 12-5m3 1 6 6m0-6-6 6"/></>}
  {name==='file'&&<><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Zm0 0v6h6"/><path d="m10 12 5 3-5 3Z"/></>}
  {name==='subtitle'&&<><rect x="2" y="5" width="20" height="15" rx="3"/><path d="M6 11h4m4 0h4M6 15h3m4 0h5"/></>}
  {name==='muted'&&<><path d="M10 5 6 9H3v6h3l4 4Zm5 4 6 6m0-6-6 6"/></>}
  {name==='stop'&&<rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" stroke="none"/>}
 </svg>;
}
