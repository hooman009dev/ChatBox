import type { ReactNode } from "react";

const paths = {
  pencil: "m4 16-1 5 5-1L20 8l-4-4L4 16Zm9-9 4 4",
  userMinus: "M15 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0M3 21v-2a6 6 0 0 1 6-6h2M16 16h6",
  crown: "m3 7 5 4 4-7 4 7 5-4-2 11H5L3 7Zm3 14h12",
  download: "M12 3v12M7 10l5 5 5-5M4 17v4h16v-4",
  folder: "M3 7V5h7l2 3h9v12H3V7M3 9h18",
  power: "M12 2v10M6 5a9 9 0 1 0 12 0",
  storage: "M3 4h18v6H3V4M3 14h18v6H3v-6M6 7h.01M6 17h.01M10 7h8M10 17h8",
  back: "M15 5l-7 7 7 7",
  mail: "M3 5h18v14H3V5M3 6l9 7 9-7",
  desktop: "M3 4h18v12H3V4M8 21h8M12 16v5M2 21h3",
  flag: "M5 21V3m0 1c5-4 9 4 14 0v10c-5 4-9-4-14 0",
  signal: "M3 9a15 15 0 0 1 18 0M6 13a10 10 0 0 1 12 0M9 17a5 5 0 0 1 6 0M12 21h.01",
  pin: "M8 3h8l-1 6 4 4v2H5v-2l4-4-1-6M12 15v7",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7",
  appearance: "M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6",
  editProfile: "M14 9a4 4 0 1 0-8 0a4 4 0 0 0 8 0M3 21v-2a5 5 0 0 1 5-5h3M16 14l3-3 3 3-6 6-4 1 1-4 3-3M18 12l3 3",
  user: "M16 8a4 4 0 1 0-8 0a4 4 0 0 0 8 0M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2",
  users: "M15 8a4 4 0 1 0-8 0a4 4 0 0 0 8 0M3 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2M18 4a4 4 0 0 1 0 8M22 21v-2a6 6 0 0 0-3-5.2",
  shield: "M12 3l8 3v6c0 5-8 9-8 9s-8-4-8-9V6l8-3M8.5 12l2.5 2.5 4.5-5",
  help: "M21 12a9 9 0 1 0-18 0a9 9 0 0 0 18 0M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4M12 17h.01",
  settings: "M4 7h9m4 0h3M4 17h3m4 0h9M13 4v6M7 14v6",
  name: "M4 5h16v14H4V5M8 9h8M8 13h5",
  at: "M16 8v6a2 2 0 0 0 4 0v-2a8 8 0 1 0-3 6M16 12a4 4 0 1 1-8 0a4 4 0 0 1 8 0",
  bio: "M4 5h16M4 10h16M4 15h10M4 20h7",
  search: "M17 10a7 7 0 1 0-14 0a7 7 0 0 0 14 0M15 15l6 6",
  channel: "M3 10v4h4l9 4V6l-9 4H3M7 14l2 7h3l-2-6M20 8a7 7 0 0 1 0 8",
  hash: "M9 3L7 21M17 3l-2 18M4 8h17M3 16h17",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  lock: "M7 10V7a5 5 0 0 1 10 0v3M5 10h14v11H5V10M12 14v3",
  message: "M21 11a8 8 0 0 1-8 8H7l-5 3 1.5-6A8 8 0 1 1 21 11M7 10h10M7 14h6",
  reaction: "M21 12a9 9 0 1 0-18 0a9 9 0 0 0 18 0M8 14a5 5 0 0 0 8 0M8 9h.01M16 9h.01",
  quality: "M4 20v-5M10 20V9M16 20V4M22 20V1",
  theme: "M12 3a9 9 0 1 0 0 18V3M12 3a9 9 0 0 1 0 18M12 7v10",
  overview: "M3 3h7v7H3V3M14 3h7v7h-7V3M3 14h7v7H3v-7M14 14h7v7h-7v-7",
  bell: "M18 8a6 6 0 0 0-12 0v5l-3 4h18l-3-4V8M10 21h4",
  bellOff: "M3 3l18 18M6 8v5l-3 4h14M10 21h4M10 3a6 6 0 0 1 8 5v5l3 4h-1",
  image: "M3 3h18v18H3V3M3 16l6-6 5 5 3-3 4 4M15 7h.01",
  logout: "M10 4H4v16h6M14 8l4 4-4 4M8 12h12",
  copy: "M9 9h12v12H9V9M15 5V3H3v12h2",
  refresh: "M20 7a9 9 0 0 0-15-2L2 8M2 3v5h5M4 17a9 9 0 0 0 15 2l3-3M22 21v-5h-5",
  save: "M4 3h13l4 4v14H3V3h1M7 3v6h10V3M7 21v-7h10v7",
  close: "M6 6l12 12M18 6L6 18",
  check: "M5 12l4 4L19 6",
  plus: "M12 5v14M5 12h14",
  ban: "M21 12a9 9 0 1 0-18 0a9 9 0 0 0 18 0M6 6l12 12",
  chats: "M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2M7 9h10M7 13h6",
  bookmark: "M7 3h10a2 2 0 0 1 2 2v16l-7-4-7 4V5a2 2 0 0 1 2-2M9 7h6",
} as const;

export type UiIconName = keyof typeof paths;
export function UiIcon({ name, className = "" }: { name: UiIconName; className?: string }) {
  return <svg className={`uiIcon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}
export function IconLabel({ icon, children }: { icon: UiIconName; children: ReactNode }) {
  return <span className="iconLabel"><UiIcon name={icon} />{children}</span>;
}
export function channelOptionIcon(key: string): UiIconName {
  if (/private/i.test(key)) return "lock";
  if (/admin|manage/i.test(key)) return "shield";
  if (/react/i.test(key)) return "reaction";
  if (/link|copy|invite/i.test(key)) return "link";
  if (/member|users/i.test(key) && !/message/i.test(key)) return "users";
  return "message";
}
