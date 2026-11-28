/** Solid silhouettes with deliberate negative space, shared by the navigation rail. */
const shapes = {
  chats: "M5 4a2 2 0 0 0-2 2v15l5-4h11a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H5Z",
  search: "M10.5 3a7.5 7.5 0 1 0 4.38 13.59l4.77 4.77a1.3 1.3 0 0 0 1.84-1.84l-4.77-4.77A7.5 7.5 0 0 0 10.5 3Zm0 2.6a4.9 4.9 0 1 1 0 9.8 4.9 4.9 0 0 1 0-9.8Z",
  users: "M9 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm7 0a4 4 0 0 1 0 8h-1.4a6 6 0 0 0 0-8H16ZM2 18a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3H2v-3Zm14-5h1a5 5 0 0 1 5 5v3h-4v-3a7 7 0 0 0-2-5Z",
  channel: "M14 4a1 1 0 0 1 1.5.86v14.28A1 1 0 0 1 14 20L7 16H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h3l7-4ZM6 17h3l2 5H8l-2-5ZM18 7a1 1 0 0 1 1.5-1.3 9.4 9.4 0 0 1 0 12.6A1 1 0 0 1 18 17a7.4 7.4 0 0 0 0-10Z",
  settings: "M10 2h4l.6 2.5 2 1.2L19 5l2 3.5-1.8 1.8v2.4l1.8 1.8-2 3.5-2.4-.7-2 1.2L14 21h-4l-.6-2.5-2-1.2L5 18l-2-3.5 1.8-1.8v-2.4L3 8.5 5 5l2.4.7 2-1.2L10 2Zm2 6a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z",
  bookmark: "M7 3a2 2 0 0 0-2 2v16l7-4 7 4V5a2 2 0 0 0-2-2H7Zm2 4h6v2H9V7Z",
  logout: "M5 3h6v3H6v12h5v3H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Zm10 3 7 6-7 6v-4H9v-4h6V6Z"
} as const;
export function RailIcon({ name }: { name: keyof typeof shapes }) {
  return <svg className="railSolidIcon" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true"><path fillRule="evenodd" clipRule="evenodd" d={shapes[name]} /></svg>;
}
