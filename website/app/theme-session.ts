import {MODERN_THEME_IDS} from '../lib/site-themes';
import {accountThemeKey,THEME_OWNER_KEY} from './welcome-policy';
export const themeSessionKey=(uid:string)=>'chatbox:theme-session:v1:'+uid;
export const editionStorageKey=(uid:string)=>'chatbox:theme-edition:v1:'+uid;
export type LoginThemeSession={id:string;theme:string};
/** Seed a new account once. Logout, login and session rotation preserve choices. */
export function prepareThemeSession(storage:Pick<Storage,'getItem'|'setItem'>,uid:string,session?:LoginThemeSession){
 if(!session||!MODERN_THEME_IDS.includes(session.theme as typeof MODERN_THEME_IDS[number]))return false;
 if(storage.getItem(accountThemeKey(uid)))return false;
 storage.setItem(accountThemeKey(uid),session.theme);storage.setItem('chatbox_color_theme',session.theme);storage.setItem(THEME_OWNER_KEY,uid);
 storage.setItem(editionStorageKey(uid),'modern');storage.setItem(themeSessionKey(uid),session.id);return true;
}
