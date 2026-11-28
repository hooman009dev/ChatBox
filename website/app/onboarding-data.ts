import type { ChatListItem } from "../lib/types";

export type GuidePose = "welcome" | "question" | "explain" | "left" | "right" | "up" | "down" | "celebrate";
export type TourPage = "chats" | "search" | "friends" | "channels" | "settings" | "editProfile" | "privacy";
export type TourStep = { id: string; page: TourPage; target: string; pose: GuidePose; title: [string, string]; text: [string, string] };
export const ONBOARDING_VERSION = 2;
export const onboardingProgressKey = (userId: string) => `chatbox:onboarding:v${ONBOARDING_VERSION}:${userId}`;
export const TOUR_STEPS: readonly TourStep[] = [
  {
    "id": "chats",
    "page": "chats",
    "target": "chat-list",
    "pose": "welcome",
    "title": [
      "Your conversations",
      "چت با دوستان"
    ],
    "text": [
      "This is where you keep in touch with friends. Open a conversation to pick up where you left off, or start a new one when someone comes to mind.",
      "اینجا با دوستات در ارتباطی. هر گفت‌وگو رو باز کن و از همون‌جایی که مونده ادامه بده، یا سر صحبت رو با یه نفر تازه باز کن."
    ]
  },
  {
    "id": "conversation",
    "page": "chats",
    "target": "conversation",
    "pose": "right",
    "title": [
      "More than a message",
      "بیشتر از یه پیام"
    ],
    "text": [
      "Send a message, photo, file or voice note. Reply to a particular message to keep the conversation clear, or react when an emoji says enough. The message menu puts actions like editing and deleting within reach.",
      "پیام بده، عکس و فایل بفرست یا با ویس حرفت رو بزن. برای جواب‌دادن به یه پیام مشخص از پاسخ استفاده کن؛ گاهی هم یه واکنش کافیه. از منوی پیام به گزینه‌هایی مثل ویرایش و حذف دسترسی داری."
    ]
  },
  {
    id:'notifications', page:'chats', target:'notifications', pose:'up',
    title:['Everything worth checking','خبرهای مهم اینجاست'],
    text:['Open the bell for friend requests and sign-in notices. Accept or decline requests here. New messages and mentions arrive as browser notifications; mute a chat to quiet them.','درخواست دوستی و خبر ورود دستگاه‌ها توی زنگوله میاد؛ درخواست‌ها رو همین‌جا قبول یا رد کن. پیام و منشن از اعلان مرورگر خبرت می‌کنن؛ اگر نمی‌خوای از یه چت اعلان بگیری، بی‌صداش کن.']
  },
  {
    "id": "search",
    "page": "search",
    "target": "search-results",
    "pose": "left",
    "title": [
      "Find people and channels",
      "آدم‌ها و کانال‌ها رو پیدا کن"
    ],
    "text": [
      "To find a person, put @ before their username, like @finn_cafe. For a channel, put # before its handle, like #music_notes. If someone has Private Discovery enabled, ask them for their profile link instead.",
      "برای پیداکردن یه نفر، قبل از نام کاربریش @ بذار؛ مثل @finn_cafe. برای کانال، قبل از شناسه‌اش # بذار؛ مثل #music_notes. اگه کسی کشف خصوصی رو فعال کرده، با لینک پروفایلی که بهت می‌ده پیداش کن."
    ]
  },
  {
    "id": "friends",
    "page": "friends",
    "target": "friends",
    "pose": "right",
    "title": [
      "Keep your people close",
      "دوستات رو از بقیه جدا کن"
    ],
    "text": [
      "Add people you know as friends and manage incoming requests here. In Privacy & Security, you can give friends more access than other people—for example, let them see your profile or invite you to groups while keeping those options closed to strangers.",
      "آدم‌هایی که می‌شناسی رو به دوستات اضافه کن و درخواست‌های دوستی رو همین‌جا ببین. توی حریم خصوصی و امنیت می‌تونی به دوستات دسترسی بیشتری بدی؛ مثلاً پروفایلت رو ببینن یا به گروه دعوتت کنن، ولی این دسترسی برای آدم‌های ناشناس بسته باشه."
    ]
  },
  {
    "id": "channels",
    "page": "channels",
    "target": "channels",
    "pose": "right",
    "title": [
      "Build a community",
      "جمع خودت را بساز"
    ],
    "text": [
      "Groups are for conversations with several people. Channels are for sharing posts and announcements; admins choose whether members may write. Create either from here. Channels have their own section, while groups remain in Chats.",
      "گروه برای گفت‌وگوی چندنفره است. کانال برای انتشار پست و خبر است و مدیر تعیین می‌کند اعضا اجازهٔ نوشتن داشته باشند یا نه. از این بخش هر دو را بساز. کانال‌ها بخش جدا دارند و گروه‌ها در چت‌ها می‌مانند."
    ]
  },
  {
    "id": "settings",
    "page": "settings",
    "target": "appearance",
    "pose": "right",
    "title": [
      "Make CupTalk yours",
      "کپ‌تاک رو به سلیقه‌ات بچین"
    ],
    "text": [
      "Appearance & Quality is where you change the theme and chat wallpaper. Choose a lighter rendering quality for a smoother experience on a slower device, or a higher one for richer lighting and effects.",
      "از ظاهر و کیفیت، تم و پس‌زمینهٔ چت رو عوض کن. اگه دستگاهت با افکت‌ها کند می‌شه، کیفیت سبک‌تر رو انتخاب کن؛ کیفیت بالاتر هم نورپردازی و جلوه‌های بیشتری داره."
    ]
  },
  {
    "id": "profile",
    "page": "editProfile",
    "target": "profile-form",
    "pose": "up",
    "title": [
      "Your profile, your style",
      "پروفایلت رو شخصی کن"
    ],
    "text": [
      "Choose your photo, display name and bio here. Your username is the handle people can search for. Set your presence to Online, Busy, Away or Offline to show when you are available; who can see that is up to your privacy settings.",
      "عکس، اسم و بیوت رو اینجا عوض کن. نام کاربری هم همون شناسه‌ایه که بقیه باهاش پیدات می‌کنن. از منوی وضعیت، آنلاین، مشغول، دور از دسترس یا آفلاین رو انتخاب کن؛ اینکه چه کسی این وضعیت رو ببینه به تنظیمات حریم خصوصیت بستگی داره."
    ]
  },
  {
    "id": "discovery",
    "page": "editProfile",
    "target": "private-discovery",
    "pose": "down",
    "title": [
      "Choose how people find you",
      "خودت انتخاب کن کی پیدات کنه"
    ],
    "text": [
      "With Private Discovery on, your profile no longer appears in public discovery or username searches. Share your profile link with the people you want to find you.\n\nIf that link gets shared without your permission, regenerate it: the old link stops working. Give the new one to people you trust. Regenerating the link does not remove existing friends or conversations.",
      "با روشن‌کردن کشف خصوصی، پروفایلت توی جست‌وجوی عمومی و جست‌وجوی نام کاربری پیدا نمی‌شه. لینک پروفایلت رو به کسایی بده که می‌خوای پیدات کنن.\n\nاگه یکی لینک رو بدون اجازه‌ات پخش کرد، بازسازیش کن تا لینک قبلی از کار بیفته. بعد لینک تازه رو به آدم‌هایی بده که بهشون اعتماد داری. بازسازی لینک، دوست‌ها و گفت‌وگوهای قبلیت رو قطع نمی‌کنه."
    ]
  },
  {
    "id": "account",
    "page": "settings",
    "target": "account",
    "pose": "right",
    "title": [
      "Your account in one place",
      "مدیریت حسابت"
    ],
    "text": [
      "Account brings together your photo, name, bio and presence controls. To change your password, open Privacy & Security, then Change Password.",
      "از حساب، عکس، اسم، بیو و وضعیت حضورت رو مدیریت کن. برای عوض‌کردن رمز هم حریم خصوصی و امنیت رو باز کن و تغییر رمز عبور رو بزن."
    ]
  },
  {
    "id": "permissions",
    "page": "privacy",
    "target": "permissions",
    "pose": "right",
    "title": [
      "Set your boundaries",
      "حد و مرزت رو مشخص کن"
    ],
    "text": [
      "Choose who may invite you to groups and who may forward your messages. Pick Everyone, Friends or Nobody for each option. For example, limit invitations to friends so people you do not know cannot add you to a group, or choose Nobody for forwarding when you want to keep messages in the conversation.",
      "انتخاب کن چه کسایی بتونن به گروه دعوتت کنن و چه کسایی پیام‌هات رو فوروارد کنن: همه، دوستان یا هیچ‌کس. مثلاً دعوت رو روی دوستان بذار تا آدم‌های ناشناس نتونن به گروه اضافت کنن؛ برای فوروارد هم اگه نمی‌خوای پیام‌هات از گفت‌وگو بیرون بره، هیچ‌کس رو انتخاب کن."
    ]
  },
  {
    "id": "visibility",
    "page": "privacy",
    "target": "visibility",
    "pose": "right",
    "title": [
      "Decide what people can see",
      "کی چه چیزی ازت ببینه؟"
    ],
    "text": [
      "Profile picture visibility controls who sees your profile picture; Online Status controls who sees your presence. Set them separately. You could show your profile picture to all friends but show your online status only to a few selected people.",
      "نمایش عکس پروفایل مشخص می‌کنه چه کسی عکس پروفایلت رو ببینه؛ نمایش وضعیت آنلاین هم برای دیدن وضعیت حضوره. این دو تا رو جدا تنظیم کن. مثلاً همهٔ دوستات عکس پروفایلت رو ببینن، ولی فقط چند نفر مشخص بدونن آنلاینی."
    ]
  },
  {
    "id": "trusted",
    "page": "privacy",
    "target": "trusted",
    "pose": "right",
    "title": [
      "Choose how new logins work",
      "ورود از دستگاه جدید چطور باشه؟"
    ],
    "text": [
      "With a trusted device already signed in, you have three choices:\n\nBlock Until Approved: the new device needs the approval code shown on your trusted device before it can enter.\n\nAllow + Ask Trusted: the new device enters, then your trusted device asks whether that login was yours. Approve it, or reject it to close the new session.\n\nAllow + Alert Only: the new device enters and you receive a notification. No approval or code is required.",
      "وقتی یه دستگاه مورداعتماد از قبل به حسابت وصله، برای ورود تازه سه انتخاب داری:\n\nمسدود تا تأیید: دستگاه جدید قبل از ورود به کدی نیاز داره که روی دستگاه مورداعتمادت نشون داده می‌شه.\n\nاجازهٔ ورود و درخواست تأیید: دستگاه جدید وارد می‌شه؛ بعد روی دستگاه مورداعتمادت ازت می‌پرسه «این ورود خودت بود؟». اگه نه، ردش کن تا اون نشست بسته بشه.\n\nاجازهٔ ورود و فقط هشدار: دستگاه جدید وارد می‌شه و خبرش بهت می‌رسه؛ کد یا تأیید نمی‌خواد."
    ]
  },
  {
    "id": "sessions",
    "page": "privacy",
    "target": "sessions",
    "pose": "right",
    "title": [
      "Check your signed-in devices",
      "دستگاه‌های متصل رو ببین"
    ],
    "text": [
      "Active Sessions shows devices signed in to your account. Check the device, browser and login time. If a session looks unfamiliar, sign it out and report it; otherwise, sign it out normally. Sign Out Other Sessions closes every other session and keeps the device you are using.",
      "توی نشست‌های فعال ببین حسابت روی چه دستگاه‌هایی بازه. اسم دستگاه، مرورگر و زمان ورود رو بررسی کن. اگه نشستی برات آشنا نبود، می‌تونی هم‌زمان خارجش کنی و گزارشش بدی؛ وگرنه فقط ازش خارج شو. خروج از سایر نشست‌ها هم بقیه رو می‌بنده و همین دستگاه رو نگه می‌داره."
    ]
  },
  {
    "id": "security",
    "page": "privacy",
    "target": "security",
    "pose": "explain",
    "title": [
      "Keep unwanted access out",
      "دسترسی ناخواسته رو ببند"
    ],
    "text": [
      "Login alerts help you notice unfamiliar sign-ins. If one looks wrong, review your sessions and change your password. Blocked Users is where you manage people you do not want contacting you.",
      "هشدارهای ورود کمک می‌کنه ورود ناشناس رو زود ببینی. اگه موردی مشکوک بود، نشست‌ها رو بررسی کن و رمزت رو عوض کن. از کاربران مسدودشده هم آدم‌هایی رو مدیریت کن که نمی‌خوای باهات ارتباط داشته باشن."
    ]
  },
  {
    "id": "deletion",
    "page": "privacy",
    "target": "deletion",
    "pose": "explain",
    "title": [
      "If you decide to leave",
      "اگه خواستی حسابت رو حذف کنی"
    ],
    "text": [
      "Request account deletion here when you want to leave CupTalk. The confirmation shows when deletion will happen. Until that deadline, you can cancel the request and keep your account; once deletion is completed, the account and its data cannot be restored.",
      "اگه خواستی از کپ‌تاک بری، درخواست حذف حساب رو از این بخش ثبت کن. موقع تأیید، زمان حذف رو می‌بینی. تا قبل از اون زمان می‌تونی درخواست رو لغو کنی و حسابت رو نگه داری؛ بعد از انجام حذف، حساب و اطلاعاتش قابل برگشت نیست."
    ]
  },
  {id:'email-sign-in',page:'privacy',target:'email-security',pose:'explain',title:['A little extra peace of mind','یه خیال راحت‌تر برای حسابت'],text:['Verify your email so you can reset your password if you forget it. Want a sign-in code too? Choose every sign-in, new devices only, or never. You can still ask a trusted device to approve new sign-ins.','ایمیلت رو تأیید کن تا اگه رمزت یادت رفت، بتونی برش گردونی. دوست داری موقع ورود کد هم بگیری؟ خودت انتخاب کن: هر بار، فقط روی دستگاه جدید یا هیچ‌وقت. تأیید ورود از یه دستگاه مطمئن رو هم جداگانه می‌تونی تنظیم کنی.']},
  {id:'national-sign-in',page:'privacy',target:'email-security',pose:'explain',title:['Stay connected, even then','اگه نت ملی شد، خیالت راحت'],text:['If access to the wider internet is cut off, email verification stops being required so you can keep using CupTalk. Email codes and Google sign-in take a break, while trusted-device approval stays available. When access returns, you can verify your email again.','خیالت راحت؛ اگه نت ملی شد، تأیید ایمیل از حالت اجباری درمیاد تا بتونی همچنان از کپ‌تاک استفاده کنی. کد ایمیل و ورود با گوگل موقتاً کنار می‌رن، ولی تأیید با دستگاه مطمئن سر جاشه. وقتی اینترنت برگشت، دوباره ایمیلت رو تأیید می‌کنی.']},
  {
    "id": "complete",
    "page": "chats",
    "target": "chat-list",
    "pose": "celebrate",
    "title": [
      "Make yourself at home",
      "حالا نوبت توئه"
    ],
    "text": [
      "Find a friend, start a conversation and make CupTalk yours. Whenever you want another look around, replay the tour from Help.",
      "یه دوست پیدا کن، سر صحبت رو باز کن و کپ‌تاک رو به سلیقه‌ات بچین. هر وقت خواستی دوباره یه دور بزنیم، آموزش رو از راهنما پخش کن."
    ]
  }
];

export function createDemoData(fa: boolean) {
  const names = fa ? ["علی", "امیر"] : ["Alex", "Andre"];
  const people = names.map((name, i) => ({ id:`demo-friend-${i}`, name, username:i ? "@riff_music" : "@finn_cafe", avatar:`/avatars/themes/${i ? "rose" : "cyan"}-small.webp`, bio:fa ? (i ? "ریف · موسیقی و ساز" : "فین · قهوه و کافه") : (i ? "Riff · music & keyboards" : "Finn · coffee & cafés") }));
  const chats: ChatListItem[] = [
    { id:"demo-saved", kind:"direct", memberCount:1, isSavedMessages:true, title:fa ? "پیام‌های ذخیره‌شده" : "Saved Messages", avatarUrl:"/avatars/themes/amethyst-small.webp", lastMessagePreview:fa ? "ایده‌های من ✨" : "My ideas ✨", lastMessageAt:"2026-01-01T09:00:00Z" },
    ...people.map((p, i): ChatListItem => ({ id:p.id, kind:"direct", memberCount:2, title:p.name, avatarUrl:p.avatar, peerUsername:p.username, lastMessagePreview:fa ? (i ? "آهنگ جدید رو شنیدی؟ 🎧" : "برای قهوه آماده‌ای؟ ☕") : (i ? "Heard the new track? 🎧" : "Ready for coffee? ☕"), lastMessageAt:`2026-01-01T1${i}:00:00Z`, unreadCount:i ? 2 : 0 })),
    { id:"demo-group", kind:"group", memberCount:3, title:fa ? "جمع دوستان" : "The hangout", avatarUrl:"/avatars/themes/aurora-small.webp", lastMessagePreview:fa ? "امروز کجا بریم؟" : "Where shall we go today?", lastMessageAt:"2026-01-01T08:00:00Z" },
    { id:"demo-channel", kind:"channel", memberCount:128, title:fa ? "خبرهای موسیقی" : "Music notes", avatarUrl:"/avatars/themes/rose-small.webp", lastMessagePreview:fa ? "پلی‌لیست این هفته 🎵" : "This week's playlist 🎵", lastMessageAt:"2026-01-01T12:00:00Z" },
  ];
  return { people, chats, pins:[people[1].id], messages:fa ? ["سلام! برای قهوه آماده‌ای؟ ☕", "آره، عصر می‌بینمت 👋", "عالیه! بعدش آهنگ جدید امیر رو گوش می‌دیم 🎧"] : ["Hey! Ready for coffee? ☕", "Yes, see you this afternoon 👋", "Perfect! Then we can hear Andre's new track 🎧"] };
}
