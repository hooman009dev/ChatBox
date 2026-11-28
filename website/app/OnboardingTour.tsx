"use client";
import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AvatarImage } from "./AvatarImage";
import { ChatRowContents } from "./ChatRowContents";
import { EmojiText } from "./EmojiText";
import { PresenceIcon } from "./PresenceMenu";
import {Chevron} from './Chevron';
import { RailIcon } from "./RailIcon";
import { UiIcon, type UiIconName } from "./UiIcon";
import { BrandMark } from "./VisualEffects";
import { orderChats } from "../lib/chat-order";
import { createDemoData, TOUR_STEPS, type GuidePose } from "./onboarding-data";
import guideFrames from "./guide-frames.json";
import { TutorialMusicControls } from "./TutorialMusicControls";
import { NotificationBell } from "./NotificationCenter";

export function GuideCharacter({ pose, question = false }: { pose: GuidePose; question?: boolean }) {
  const [failed, setFailed] = useState<string | null>(null);
  return <div className="guideCharacter" data-pose={pose} aria-hidden="true">
    <div className="guideSprite" key={pose}>
      {guideFrames[pose].map((frame, index) => <span className="guideFrame" key={index} style={{
        left:`${frame.left}%`, top:`${frame.top}%`, width:`${frame.width}%`, height:`${frame.height}%`,
        backgroundImage:`url('/onboarding/${pose}.png')`, backgroundSize:`${frame.backgroundSize}% 100%`, backgroundPosition:`${frame.backgroundPosition}% 0`,
      }} />)}
      <img src={`/onboarding/${pose}.png`} alt="" decoding="async" onError={() => setFailed(pose)} />
      {failed === pose && <img className="guideFallback" src="/avatars/themes/amethyst.png" alt="" />}
    </div>
    {question && <span className="guideQuestion">?</span>}
  </div>;
}

function DemoAvatar({ src, title }: { src: string; title: string }) {
  return <span className="avatar"><AvatarImage src={src} identity={title} alt={title} /></span>;
}
function DemoSetting({ icon, label, value, children }: { icon: UiIconName; label: string; value?: string; children?: ReactNode }) {
  return <div className="settingsMeta demoSetting"><UiIcon name={icon} /><div><strong>{label}</strong>{value && <small>{value}</small>}{children}</div></div>;
}

/** No fetch, real account props or persistence: this workspace is exclusively presentation. */
export function OnboardingTour({ fa, quality, stepIndex, onStep, onFinish, onExit=onFinish, extra, nextDisabled=false, finishLabel }: {
  fa: boolean; quality: string; stepIndex: number; onStep: (step: number) => void; onFinish: () => void; onExit?:()=>void; extra?:ReactNode; nextDisabled?:boolean; finishLabel?:string;
}) {
  const step = TOUR_STEPS[stepIndex], index = fa ? 1 : 0;
  const demo = useMemo(() => createDemoData(fa), [fa]);
  const root = useRef<HTMLDivElement>(null), content = useRef<HTMLElement>(null), title = useRef<HTMLHeadingElement>(null);
  const speech = useRef<HTMLDivElement>(null);
  const maskId = `tour-mask-${useId().replace(/:/g, "")}`;
  const [anchors, setAnchors] = useState<{left:number;top:number;width:number;height:number}[]>([]);
  const [arrived, setArrived] = useState(false);
  const [spot, setSpot] = useState<{ left:number; top:number; width:number; height:number } | null>(null);
  const t = (en: string, persian: string) => fa ? persian : en;
  useLayoutEffect(() => {
    const update = () => root.current?.style.setProperty("--tour-guide-height", `${Math.ceil(speech.current?.getBoundingClientRect().height ?? 280)+24}px`);
    const observer = new ResizeObserver(update);
    if (speech.current) observer.observe(speech.current);
    update();
    return () => observer.disconnect();
  }, []);
  useLayoutEffect(() => {
    const target = root.current?.querySelector<HTMLElement>(`[data-tour-target="${step.target}"]`);
    if (!target) { setSpot(null); return; }
    setArrived(false);
    // Only the demo's own scroll container may move; never scroll the authenticated workspace.
    const scroller = target.closest<HTMLElement>(".demoContent,.demoSidebar");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const align = () => { if (scroller && scroller !== target) {
      const rect = target.getBoundingClientRect(), viewport = scroller.getBoundingClientRect();
      scroller.scrollTo({top:Math.max(0,scroller.scrollTop+rect.top-viewport.top-10),behavior:reduced?"instant" as ScrollBehavior:"smooth"});
    } };
    align();
    const update = () => {
      const r = target.getBoundingClientRect(), c = root.current!.getBoundingClientRect();
      const viewport = scroller?.getBoundingClientRect();
      const top = Math.max(r.top, viewport?.top ?? c.top);
      const bottom = Math.min(r.bottom, viewport?.bottom ?? c.bottom);
      setSpot({ left:r.left-c.left, top:top-c.top, width:r.width, height:Math.max(0,bottom-top) });
      setAnchors(Array.from(root.current!.querySelectorAll<HTMLElement>('.tourWorkspaceHeader,.demoNav.active')).map(node=>{
        const a=node.getBoundingClientRect();return {left:a.left-c.left,top:a.top-c.top,width:a.width,height:a.height};
      }));
    };
    update(); const observer = new ResizeObserver(()=>{align();update();}); observer.observe(target); observer.observe(root.current!);
    if(scroller)observer.observe(scroller);
    const resize = () => {align();update();};
    window.addEventListener("resize", resize); root.current?.addEventListener("scroll", update, true);
    title.current?.focus({ preventScroll:true });
    const timer = setTimeout(()=>{update();setArrived(true);},reduced?0:360);
    // Very small windows may need two views of a section. Reveal its end automatically.
    const revealTimer = setTimeout(()=>{
      if(!scroller)return;
      const r=target.getBoundingClientRect(),viewport=scroller.getBoundingClientRect();
      if(target===scroller&&scroller.scrollHeight>scroller.clientHeight)scroller.scrollTo({top:scroller.scrollHeight,behavior:reduced?"instant" as ScrollBehavior:"smooth"});
      else if(r.height>viewport.height-20)scroller.scrollTo({top:scroller.scrollTop+r.bottom-viewport.bottom+10,behavior:reduced?"instant" as ScrollBehavior:"smooth"});
    },1800);
    const currentRoot = root.current;
    return () => { clearTimeout(timer);clearTimeout(revealTimer);observer.disconnect(); window.removeEventListener("resize", resize); currentRoot?.removeEventListener("scroll", update, true); };
  }, [step, fa]);
  const sidebarChats = orderChats(demo.chats, demo.pins);
  const selection = step.page === "chats" ? "chats" : step.page === "editProfile" || step.page === "privacy" ? "settings" : step.page;
  const pageTitle = {chats:t("Chats","چت‌ها"),search:t("Search","جست‌وجو"),friends:t("Friends","دوستان"),channels:t("Channels & groups","کانال‌ها و گروه‌ها"),settings:t("Settings","تنظیمات"),editProfile:t("Account","حساب"),privacy:t("Privacy & Security","حریم خصوصی و امنیت")}[step.page];
  return <div ref={root} className="onboardingTour" data-step={step.id} data-page={step.page}>
    <div className="tourWorkspace tgShell" data-onboarding-demo="true" data-render-quality={quality} data-site-language={fa ? "fa" : "en"}>
      <header className="tourWorkspaceHeader" key={step.page} dir={fa ? "rtl" : "ltr"}><div><UiIcon name={step.page === "privacy" ? "shield" : step.page === "editProfile" ? "editProfile" : selection === "channels" ? "channel" : selection === "friends" ? "users" : selection} /><h2>{pageTitle}</h2></div></header>
      <nav className="tgAppRail demoRail" aria-label={t("Demo navigation", "منوی نمونه")}>
        <div className="tgRailBrand"><BrandMark crisp colors={["#16cfea", "#e744db"]} /></div>
        <div className="tgRailPrimary">{([
          ["chats", "chats", t("Chats", "چت‌ها")], ["search", "search", t("Search", "جست‌وجو")],
          ["friends", "users", t("Friends", "دوستان")], ["channels", "channel", t("Channels", "کانال‌ها")],
          ["settings", "settings", t("Settings", "تنظیمات")],
        ] as const).map(([page, icon, label]) => <div key={page} className={`demoNav ${selection === page ? "active" : ""}`} aria-current={selection === page ? "page" : undefined}><RailIcon name={icon} /><span className="tgRailLabel">{label}</span></div>)}</div>
        <div className="demoOwnAvatar"><DemoAvatar src="/avatars/themes/amethyst-small.webp" title="Amethyst" /></div>
      </nav>
      {step.page === "chats" && <aside className="tgSide demoSidebar" data-tour-target="chat-list">
        <div className="demoSideHeader"><h2>{t("Chats", "چت‌ها")}</h2><UiIcon name="plus" /></div>
        <div className="demoSearch"><span className="demoSearchPrompt" aria-label={t("Search", "جست‌وجو")}><UiIcon name="search" /><span className="demoSearchLabel">{t("Search", "جست‌وجو")}</span></span><span data-tour-target="notifications"><NotificationBell unread={2} fa={fa}/></span></div>
        <div className="tgChatList">{sidebarChats.map((chat, i) => <div className="chatListRowBlock" key={chat.id}>
          {(i === 0 || i === 1) && <div className="chatListSectionLabel">{i === 0 ? t("Pinned", "پین‌شده") : t("Chats", "چت‌ها")}</div>}
          <div className={`tgChatRow ${chat.id === demo.people[0].id ? "active" : ""}`}>
            <ChatRowContents avatar={<DemoAvatar src={chat.avatarUrl!} title={chat.title} />} title={chat.title} preview={chat.lastMessagePreview} time="10:24" pinned={demo.pins.includes(chat.id)} unread={chat.unreadCount} />
          </div>
        </div>)}</div>
      </aside>}
      <main className={`demoContent ${step.page === "chats" ? "demoConversation" : ""}`} ref={content} dir={fa ? "rtl" : "ltr"}>
        {step.page === "chats" && <section className="demoChat" data-tour-target="conversation">
          {step.id==='notifications'&&<div className="demoNotifications"><strong>{t('Notifications','اعلان‌ها')}</strong><p>{t('Friend request · Accept / Decline','درخواست دوستی · پذیرش / رد')}</p><p>{t('New device · Review sign-in','دستگاه تازه · بررسی ورود')}</p></div>}
          <header><DemoAvatar src={demo.people[0].avatar} title={demo.people[0].name} /><div><strong>{demo.people[0].name}</strong><small><PresenceIcon mode="online" />{t("Online", "آنلاین")}</small></div><UiIcon name="message" /></header>
          <div className="demoMessages"><small className="demoDate">{t("Today", "امروز")}</small>{demo.messages.map((text, i) => <div className={`demoBubble ${i === 1 ? "mine" : ""}`} key={i}>
            {i === 2 && <div className="demoReply"><strong>{t("You", "تو")}</strong><EmojiText text={demo.messages[1]} /></div>}
            <EmojiText text={text} /><time>10:{24+i} {i === 1 ? "✓✓" : ""}</time>
            {i === 2 && <span className="demoReaction"><EmojiText text="❤️" /> 1</span>}
          </div>)}</div>
          <div className="demoComposer"><UiIcon name="plus" /><span>{t("Write a message…", "پیام بنویس…")}</span><UiIcon name="reaction" /><UiIcon name="message" /></div>
        </section>}
        {step.page === "search" && <section className="demoPage" data-tour-target="search-results">
          <div className="demoSearch"><UiIcon name="search" /><span dir="ltr">@finn_cafe</span></div>
          <div className="demoSearchColumns"><section><h3>{t("Users", "کاربران")}</h3>{demo.people.map(person => <div className="demoPerson" key={person.id}><DemoAvatar src={person.avatar} title={person.name} /><div><strong>{person.name}</strong><small dir="ltr">{person.username}</small><small>{person.bio}</small></div></div>)}</section>
            <section><h3>{t("Channels", "کانال‌ها")}</h3>{orderChats(demo.chats, demo.pins, "channels").map(chat => <div className="demoPerson" key={chat.id}><DemoAvatar src={chat.avatarUrl!} title={chat.title} /><div><strong>{chat.title}</strong><small dir="ltr">#music_notes</small></div></div>)}</section></div>
        </section>}
        {step.page === "friends" && <section className="demoPage" data-tour-target="friends">
          <div className="demoGrid">{demo.people.map(person => <div className="demoPerson" key={person.id}><DemoAvatar src={person.avatar} title={person.name} /><div><strong>{person.name}</strong><small>{person.bio}</small><small dir="ltr">{person.username}</small></div><PresenceIcon mode="online" /></div>)}</div>
          <DemoSetting icon="search" label={t("Find a Friend", "پیداکردن دوست")} value="@username" />
          <h3>{t("Friend requests", "درخواست‌های دوستی")}</h3><div className="demoPerson"><DemoAvatar src="/avatars/themes/ocean-small.webp" title="Scout" /><div><strong>{t("Sam", "سارا")}</strong><small>{t("Wants to be your friend", "می‌خواهد با تو دوست شود")}</small></div><button disabled>{t("Accept", "پذیرش")}</button></div>
        </section>}
        {step.page === "channels" && <section className="demoPage" data-tour-target="channels">
          <div className="demoActionRow"><button disabled><UiIcon name="plus" />{t("Create Channel", "ساخت کانال")}</button><button disabled><UiIcon name="users" />{t("Create Group", "ساخت گروه")}</button></div>
          <h3>{t("Your channels", "کانال‌های تو")}</h3><div className="demoGrid">{orderChats(demo.chats, demo.pins, "channels").map(chat => <div className="demoPerson" key={chat.id}><DemoAvatar src={chat.avatarUrl!} title={chat.title} /><div><strong>{chat.title}</strong><small><EmojiText text={chat.lastMessagePreview} /></small><small>{t("128 members · announcements", "۱۲۸ عضو · خبررسانی")}</small></div></div>)}</div>
          <DemoSetting icon="users" label={t("The hangout", "جمع دوستان")} value={t("3 friends · group conversation in Chats", "۳ دوست · گفت‌وگوی گروهی در چت‌ها")} />
        </section>}
        {step.page === "settings" && <section className="demoPage">
          <div className="demoPerson"><DemoAvatar src="/avatars/themes/amethyst-small.webp" title="Amethyst" /><div><strong>Amethyst</strong><small dir="ltr">@amethyst_demo</small></div></div>
          <div data-tour-target="appearance"><DemoSetting icon="appearance" label={t("Appearance & Quality", "ظاهر و کیفیت")} value={t("Theme, wallpaper and device rendering", "تم، پس‌زمینه و کیفیت نمایش دستگاه")} /></div>
          <DemoSetting icon="editProfile" label={t("Account", "حساب")} /><div data-tour-target="account"><DemoSetting icon="user" label={t("Account", "حساب")} value={t("Account identity and management", "هویت و مدیریت حساب")} /><DemoSetting icon="lock" label={t("Change Password", "تغییر رمز عبور")} value={t("In Privacy & Security", "در حریم خصوصی و امنیت")} /></div>
          <DemoSetting icon="shield" label={t("Privacy & Security", "حریم خصوصی و امنیت")} /><DemoSetting icon="help" label={t("Help", "راهنما")} value={t("Replay this tour any time", "بازپخش آموزش در هر زمان")} />
        </section>}
        {step.page === "editProfile" && <section className="demoPage"><div className="demoProfileColumns">
          <aside className="demoProfileSummary"><DemoAvatar src="/avatars/themes/amethyst-small.webp" title="Amethyst" /><strong>Amethyst</strong><small dir="ltr">@amethyst_demo</small><span className="presenceCurrent"><PresenceIcon mode="online" />{t("Online", "آنلاین")} <Chevron/></span></aside>
          <div><div data-tour-target="profile-form">{[[t("Display name", "نام نمایشی"),"Amethyst"],[t("Username", "نام کاربری"),"amethyst_demo"],[t("Bio", "بیو"),t("Coffee, music and good conversations", "قهوه، موسیقی و گفت‌وگوی خوب")]].map(([label,value]) => <label className="demoField" key={label}><span>{label}</span><input disabled value={value} readOnly /></label>)}</div>
          <div className="demoDiscovery" data-tour-target="private-discovery"><DemoSetting icon="lock" label={t("Private Discovery", "کشف خصوصی")} value={t("Find me through my profile link", "پیداکردن من با لینک پروفایل")} /><div className="demoLink" dir="ltr">chatbox.example/u/demo-link</div><div className="demoActionRow"><button disabled><UiIcon name="copy" />{t("Copy Link", "کپی لینک")}</button><button disabled><UiIcon name="refresh" />{t("Regenerate Link", "بازسازی لینک")}</button></div></div></div>
        </div></section>}
        {step.page === "privacy" && <section className="demoPage">
          <div data-tour-target="permissions" data-tour-current={step.target === "permissions"}><DemoSetting icon="users" label={t("Group Invitations", "دعوت به گروه")} value={t("Friends", "دوستان")} /><DemoSetting icon="message" label={t("Message Forwarding", "فوروارد پیام")} value={t("Everyone", "همه")} /></div>
          <div data-tour-target="visibility" data-tour-current={step.target === "visibility"}><DemoSetting icon="user" label={t("Online Status Visibility", "نمایش وضعیت آنلاین")} value={t("Friends · Selected users available", "دوستان · امکان انتخاب افراد")} /><DemoSetting icon="shield" label={t("Profile Visibility", "نمایش پروفایل")} value={t("Selected users", "کاربران انتخاب‌شده")} /></div>
          <div data-tour-target="trusted" data-tour-current={step.target === "trusted"}><DemoSetting icon="users" label={t("Trusted Users", "کاربران مورداعتماد")} value={demo.people[0].name} /><DemoSetting icon="lock" label={t("New Login Verification", "تأیید ورود جدید")} value={t("Code before entry · Approval after entry · Notification only", "کد پیش از ورود · تأیید پس از ورود · فقط اطلاع‌رسانی")} /></div>
          <div data-tour-target="sessions" data-tour-current={step.target === "sessions"}><DemoSetting icon="overview" label={t("Active Sessions", "نشست‌های فعال")}><div className="demoSession"><span>Windows · Edge <small>{t("Current session", "نشست فعلی")}</small></span></div><div className="demoSession"><span>Android · Chrome</span><button disabled>{t("Sign Out", "خروج")}</button></div><button disabled>{t("Sign Out Other Sessions", "خروج از سایر نشست‌ها")}</button></DemoSetting></div>
          <div data-tour-target="email-security" data-tour-current={step.target==='email-security'}><DemoSetting icon="lock" label={t('Email verification','تأیید ایمیل')} value={t('Verified · private','تأییدشده · خصوصی')}/><DemoSetting icon="lock" label={t('Email sign-in codes','کد ورود ایمیل')} value={t('Every sign-in / new devices / never','هر ورود / دستگاه جدید / هرگز')}/><DemoSetting icon="lock" label={t('If the internet is restricted','اگه نت ملی شد')} value={t('No required email code · trusted devices still work','بدون اجبار کد ایمیل · دستگاه مطمئن همچنان فعاله')}/></div>
          <div data-tour-target="security" data-tour-current={step.target === "security"}><DemoSetting icon="bell" label={t("New Login Alerts", "هشدارهای ورود جدید")} value={t("Review unfamiliar devices", "بررسی دستگاه‌های ناشناس")} /><DemoSetting icon="lock" label={t("Change Password", "تغییر رمز عبور")} /><DemoSetting icon="ban" label={t("Blocked Users", "کاربران مسدودشده")} value={t("Manage blocked contacts", "مدیریت افراد مسدودشده")} /></div>
          <div data-tour-target="deletion" data-tour-current={step.target === "deletion"}><DemoSetting icon="logout" label={t("Delete Account", "حذف حساب")} value={t("Read the schedule and confirmation before requesting", "پیش از درخواست، زمان‌بندی و تأیید را بخوان")} /><button className="demoDanger" disabled>{t("Request Account Deletion", "درخواست حذف حساب")}</button></div>
        </section>}
      </main>
    </div>
    <svg className="tourDimmer" aria-hidden="true"><defs><mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="white" />{[...(spot?[spot]:[]),...anchors].map((rect,i)=><rect key={i} x={rect.left} y={rect.top} width={rect.width} height={rect.height} rx={i===1?0:14} fill="black" />)}</mask></defs><rect width="100%" height="100%" fill="#080913" fillOpacity=".46" mask={`url(#${maskId})`} /></svg>
    {spot && spot.height > 0 && <div className="tourSpotlight" data-arrived={arrived} style={spot} aria-hidden="true" />}
    <aside className="tourGuide" dir={fa ? "rtl" : "ltr"}>
      <div className="tourSpeech" ref={speech}>
        <div className="tourGuideHeader">
          <GuideCharacter key={step.id} pose={step.pose === "right" ? "left" : step.pose} />
          <div className="tourGuideHeading"><span className="tourProgress">{t("GUIDED TOUR", "آموزش برنامه")} · <bdi dir="ltr">{stepIndex+1} / {TOUR_STEPS.length}</bdi></span><h2 ref={title} tabIndex={-1}>{step.title[index]}</h2></div>
        </div>
        <TutorialMusicControls fa={fa} />
        <div className="tourSpeechBody" key={step.id}>{step.text[index].split("\n\n").map((paragraph,i)=><p key={i}>{paragraph}</p>)}{extra}</div>
        <div className="tourButtons"><button type="button" className="secondaryBtn" disabled={stepIndex === 0} onClick={() => onStep(stepIndex-1)}>{t("Previous", "قبلی")}</button><button type="button" className="primaryBtn" disabled={nextDisabled} onClick={() => stepIndex === TOUR_STEPS.length-1 ? onFinish() : onStep(stepIndex+1)}>{stepIndex === TOUR_STEPS.length-1 ? finishLabel||t("Open my account", "ورود به حساب خودم") : t("Next", "بعدی")}</button></div>
        <button type="button" className="tourExit" onClick={onExit}>{t("Exit tutorial", "خروج از آموزش")}</button>
      </div>
    </aside>
  </div>;
}
