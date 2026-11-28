const PAGES = ['chats','search','channels','friends','requests','settings','appearance','application','editProfile','privacy','help'] as const;
const SECTIONS = ['main','reported-devices','trusted-users','sessions','password','alerts','blocked-users'] as const;
export function workspaceLocationKey(userId:string){return `chatbox:workspace-location:v1:${userId}`;}
export function parseWorkspaceLocation(raw:string|null){
  try {
    const value=JSON.parse(raw||'null');
    if(!value||typeof value!=='object')return null;
    const page=value.page==='profile'?'editProfile':value.page;
    if(!PAGES.includes(page))return null;
    const privacySection=SECTIONS.includes(value.privacySection)?value.privacySection:'main';
    return {page:page as typeof PAGES[number],privacySection:privacySection as typeof SECTIONS[number]};
  }catch{return null;}
}
