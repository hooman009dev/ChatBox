import {PremiumAvatar} from './PremiumStar';
import {FriendPresence} from './FriendPresence';
import type { ReactNode } from "react";
import { EmojiText } from "./EmojiText";
import { UiIcon } from "./UiIcon";

/** Render-only row, shared with the isolated onboarding workspace. */
export function ChatRowContents({ avatar, title, preview, time, pinned, muted=false, premium=false, friend=false, online=false, draft, fa=false, unread = 0 }: {
  friend?:boolean;online?:boolean;premium?:boolean;avatar: ReactNode; title: string; preview: string; time: string; pinned?: boolean; muted?:boolean; draft?:string; fa?:boolean; unread?: number;
}) {
  return <><PremiumAvatar premium={premium}>{avatar}</PremiumAvatar><div className="chatMeta">
    <div className="chatTop"><strong className="friendName"><bdi>{title}</bdi>{friend&&<FriendPresence online={online} fa={fa}/>}</strong><span className="chatTopTrail">
      {pinned && <span className="chatPinBadge" aria-label="Pinned chat"><UiIcon name="bookmark" /></span>}
      {muted&&<span className="chatMutedBadge" aria-label={fa?'بی‌صدا':'Muted'}><UiIcon name="bellOff"/></span>}
      <time>{time}</time>
    </span></div>
    <div className="chatPreviewRow"><p>{draft?<><span className="chatDraftLabel">{fa?'پیش‌نویس: ':'Draft: '}</span><EmojiText text={draft}/></>:<EmojiText text={preview}/>}</p>
      {unread > 0 && <span className="chatUnreadBadge" aria-label={`${unread} unread messages`}>{unread > 99 ? "99+" : unread}</span>}
    </div>
  </div></>;
}
