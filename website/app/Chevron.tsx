export function Chevron({open=false}:{open?:boolean}) {
  return <svg className="cbChevron" data-open={open} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>;
}
