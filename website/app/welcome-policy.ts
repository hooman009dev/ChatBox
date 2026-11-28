export const WELCOME_MIN_MS = 12000;
export const WELCOME_MAX_MS = 20000;
export const WELCOME_FADE_MS = 1000;
export const accountThemeKey = (userId: string) => `chatbox_color_theme:${userId}`;
export const THEME_OWNER_KEY = "chatbox_color_theme_owner";
export const LAST_SIGNUP_THEME_KEY = "chatbox_last_signup_theme";

export function welcomeDuration(random = Math.random) {
  return WELCOME_MIN_MS + Math.floor(Math.min(.999999999, Math.max(0, random())) * (WELCOME_MAX_MS - WELCOME_MIN_MS + 1));
}

export type AccountPreparation = {
  userId: string | null;
  resolve: () => void;
  reject: (error: Error) => void;
  progress?: (value: number) => void;
};

// Time shapes the presentation; completed data stages cap its actual progress.
export function welcomeProgress(elapsed: number, duration: number, prepared: number) {
  const stops = [[0,.02],[.12,.12],[.26,.13],[.34,.46],[.53,.50],[.69,.74],[.83,.75],[1,.94]];
  const t=Math.min(1,Math.max(0,elapsed/duration));
  const index=stops.findIndex((stop,i)=>i>0&&t<=stop[0]);
  const [a,b]=[stops[Math.max(0,index-1)],stops[index<0?stops.length-1:index]];
  const blend=b[0]===a[0]?1:(t-a[0])/(b[0]-a[0]);
  return Math.min(a[1]+(b[1]-a[1])*(blend*blend*(3-2*blend)),Math.max(.04,prepared));
}

/** One event coordinates preparation with the mounted account workspace. */
export function prepareAccount(userId: string | null, progress?: (value:number)=>void): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Account preparation timed out.")), 20000);
    window.dispatchEvent(new CustomEvent<AccountPreparation>("chatbox:account-prepare", { detail: {
      userId,
      progress,
      resolve: () => { clearTimeout(timer); resolve(); },
      reject: error => { clearTimeout(timer); reject(error); }
    }}));
  });
}
