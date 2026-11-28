"use client";
import { useId, useState } from "react";
import { placeholderAvatarUrl } from "@/lib/theme-avatars";
import { CUP_DOTS, CUP_OUTLINE } from "./cuptalk-geometry";

const decodedAvatars=new Set<string>();
/** Keep a lightweight silhouette visible until the requested image decodes. */
export function AvatarImage({ src, identity, alt = "", className = "" }: {
  src?: string; identity: string; alt?: string; className?: string;
}) {
  const [loaded, setLoaded] = useState("");
  const [failed, setFailed] = useState("");
  const filterId = `avatar-silhouette-${useId().replace(/:/g, "")}`;
  const fallback = placeholderAvatarUrl(identity, src);
  if(['/icons/cuptalk-mark.png','/icons/cuptalk-support.svg','/icons/chatbox-brand-hires.png','/icons/chatbox-support-black.svg'].includes(src?.split('?')[0]||''))return <span className={`avatarImageFrame adminBrandAvatar ${className}`}><svg className="avatarImageActual supportBrandMark" viewBox="0 0 1080 1080" role="img" aria-label={alt}><g fill="currentColor"><path d={CUP_OUTLINE} fill="none" stroke="currentColor" strokeWidth="61" strokeLinecap="round" strokeLinejoin="round"/>{CUP_DOTS.map((dot,index)=><circle key={index} cx={dot.x} cy={dot.y} r={dot.r}/>)}</g></svg></span>;
  return <span className={`avatarImageFrame ${className}`}>
    {(!src || failed === src || (loaded !== src && !decodedAvatars.has(src))) && <svg className="avatarImagePlaceholder" viewBox="0 0 192 192" role={!src || failed === src ? "img" : undefined} aria-label={!src || failed === src ? alt : undefined} aria-hidden={src && failed !== src ? true : undefined}>
      <defs><filter id={filterId} colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" result="silhouette" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -4 0 0 0 4"/><feFlood floodColor="var(--avatar-placeholder-ink)"/><feComposite in2="silhouette" operator="in"/></filter></defs>
      <image href={fallback} width="192" height="192" filter={`url(#${filterId})`} />
    </svg>}
    {src && failed !== src && <img key={src} src={src} alt={alt} className="avatarImageActual"
      style={{ opacity: loaded === src||decodedAvatars.has(src) ? 1 : 0 }}
      onLoad={() => {decodedAvatars.add(src);while(decodedAvatars.size>512)decodedAvatars.delete(decodedAvatars.values().next().value!);setLoaded(src);}} onError={() => setFailed(src)} />}
  </span>;
}
