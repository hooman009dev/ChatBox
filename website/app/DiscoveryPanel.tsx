"use client";
import { useEffect, useRef, useState } from "react";
import {cachedDiscovery,loadDiscovery} from './discovery-cache';
import {FriendPresence} from './FriendPresence';
import { AvatarImage } from "./AvatarImage";
import type { PublicUser, PublicChannel } from "@/lib/types";

export function DiscoveryPanel({ mode = "all", userId, fa, onUser, onChannel, friendStatus }: {
  userId:string;friendStatus?:(id:string)=>boolean|undefined;mode?: "all" | "users" | "channels"; fa: boolean;
  onUser: (user: PublicUser) => void; onChannel: (channel: PublicChannel) => void;
}) {
  const [query, setQuery] = useState("");
  const queryRef=useRef(query); queryRef.current=query;
  const [results, setResults] = useState<{ users: PublicUser[]; channels: PublicChannel[] }>(()=>cachedDiscovery(userId,mode,'')||{users:[],channels:[]});
  const [expanded, setExpanded] = useState({ users: false, channels: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    setExpanded({ users: false, channels: false });
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBusy(!cachedDiscovery(userId,mode,query)); setError(false);
      try {
        const value=await loadDiscovery(userId,mode,query);
        if(!controller.signal.aborted)setResults(value);
      } catch { if (!controller.signal.aborted) { setError(!cachedDiscovery(userId,mode,query)); } }
      finally { if (!controller.signal.aborted) setBusy(false); }
    }, query ? 220 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, mode,userId]);
  async function showAll(kind: "users" | "channels") {
    setExpanded(value => ({...value, [kind]: true}));
    const requestedQuery = query;
    const clean=query.trim().replace(/^[@#]+/, "");
    const term=mode === "channels" ? `#${clean}` : mode === "users" ? `@${clean}` : query.trim();
    try {
      const response=await fetch(clean ? `/api/users/search?q=${encodeURIComponent(term)}&scope=${mode}&all=1` : "/api/discovery?all=1", {credentials:"include",cache:"no-store"});
      if(!response.ok) return;
      const data=await response.json();
      if (queryRef.current !== requestedQuery) return;
      setResults({users:mode === "channels" ? [] : data.users ?? [],channels:mode === "users" ? [] : data.channels ?? []});
    } catch { /* Keep already loaded results visible when an expanded refresh fails. */ }
  }
  return <div className="discoveryPanel" data-mode={mode} dir={fa ? "rtl" : "ltr"}>
    <label className="discoveryInput"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="6" /><path d="m15 15 6 6" /></svg>{mode !== "all" && <span className="lockedSearchPrefix" aria-hidden="true">{mode === "channels" ? "#" : "@"}</span>}<input value={query} onChange={event => setQuery(mode === "all" ? event.target.value : event.target.value.replace(/^[@#]+/, ""))} dir="auto" placeholder={fa ? mode === "channels" ? "جست‌وجوی کانال" : mode === "users" ? "پیدا کردن دوست" : "کاربر، کانال یا لینک" : mode === "channels" ? "Search channels" : mode === "users" ? "Find a friend" : "Find a user, channel or link"} aria-label={fa ? "جست‌وجو" : "Search"} /></label>
    {busy && <p role="status">{fa ? "در حال جست‌وجو…" : "Searching…"}</p>}
    {error && <p role="alert">{fa ? "جست‌وجو انجام نشد. دوباره امتحان کن." : "Search failed. Please try again."}</p>}
    <div className="discoveryResults" aria-live="polite">
      {results.channels.length > 0 && <section className="discoveryChannels" dir={fa ? "rtl" : "ltr"}><h4>{fa ? query ? "کانال‌ها" : "کانال‌های برتر" : query ? "Channels" : "Popular channels"}</h4><div className="discoveryCards">{(expanded.channels ? results.channels : results.channels.slice(0, 4)).map(channel => <button key={channel.id} className="discoveryResult" onClick={() => onChannel(channel)}>{channel.avatarUrl ? <img src={channel.avatarUrl} alt="" /> : <span className="discoveryAvatar">#</span>}<span><strong dir="auto">{channel.title}</strong><small dir="ltr">#{channel.channelId} · {channel.memberCount} {fa ? "عضو" : "members"}</small></span><b>{channel.isMember ? fa ? "باز کردن" : "Open" : fa ? "مشاهده" : "View"}</b></button>)}</div>{results.channels.length > 4 && !expanded.channels && <button className="discoveryMore" onClick={() => showAll("channels")}>{fa ? "دیدن همه" : "Show more"}</button>}</section>}
      {results.users.length > 0 && <section className="discoveryUsers" dir={fa ? "rtl" : "ltr"}><h4>{fa ? query ? "کاربران" : "کاربران فعال" : query ? "People" : "Active people"}</h4><div className="discoveryCards">{(expanded.users ? results.users : results.users.slice(0, 4)).map(user => <button key={user.id} className="discoveryResult" onClick={() => onUser(user)}><AvatarImage src={user.avatarUrl} identity={user.id} className="discoveryAvatar" /><span><strong className="friendName"><bdi>{user.displayName}</bdi>{friendStatus?.(user.id)!==undefined&&<FriendPresence online={friendStatus?.(user.id)===true} fa={fa}/>}</strong><small dir="ltr">{user.username}</small></span></button>)}</div>{results.users.length > 4 && !expanded.users && <button className="discoveryMore" onClick={() => showAll("users")}>{fa ? "دیدن همه" : "Show more"}</button>}</section>}
      {!busy && !error && query && !results.users.length && !results.channels.length && <p>{fa ? "نتیجه‌ای پیدا نشد." : "No results found."}</p>}
    </div>
  </div>;
}

export function FloatingSettingsPanel({ title, children, onClose, fa }: { title: string; children: React.ReactNode; onClose: () => void; fa: boolean }) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    return () => previous?.focus();
  }, []);
  return <div className="floatingSettingsBack" onClick={onClose}><section ref={panel} tabIndex={-1} className="floatingSettingsPanel" role="dialog" aria-modal="true" aria-label={title} dir={fa ? "rtl" : "ltr"} onClick={event => event.stopPropagation()} onKeyDown={event => {
    if (event.key === "Escape") onClose();
    if (event.key === "Tab") {
      const items = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)")];
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
  }}><header><h3>{title}</h3><button className="iconCircle" aria-label={fa ? "بستن پنجره" : "Close panel"} onClick={onClose}>×</button></header><div className="floatingSettingsBody">{children}</div></section></div>;
}
