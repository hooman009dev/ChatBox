import { emojiCatalog } from "./emoji-text";

export function normalizeEmojiSearch(value: string) {
  return value.normalize("NFKC").toLowerCase().replace(/[يى]/g, "ی").replace(/ك/g, "ک")
    .replace(/[\u064b-\u065f\u0670\uFE0F]/g, "").replace(/[\u200c\u200d_-]/g, " ").replace(/\s+/g, " ").trim();
}
const aliases: [RegExp, string][] = [
  [/grinning|smil|laugh|tears of joy|rofl/, "خنده لبخند خوشحال شادی happy laugh smile"],
  [/cry|tear|sad|frown|pensive|disappointed/, "گریه اشک ناراحت غمگین sad cry"],
  [/angry|anger|rage|cursing|pouting/, "عصبانی خشم ناراضی angry"],
  [/heart|love|kiss/, "قلب عشق دوست بوس love"],
  [/red heart/, "قلب قرمز"], [/blue heart/, "قلب آبی"], [/purple heart/, "قلب بنفش"],
  [/green heart/, "قلب سبز"], [/yellow heart/, "قلب زرد"], [/black heart/, "قلب سیاه مشکی"],
  [/flag/, "پرچم کشور"], [/face/, "صورت چهره"],
  [/thumbs up|clapping|ok hand/, "دست لایک عالی آفرین تایید تأیید like"],
  [/thumbs down/, "دست دیسلایک مخالف dislike"], [/waving hand/, "دست سلام خداحافظ"],
  [/cat/, "گربه پیشی"], [/dog/, "سگ"], [/bird/, "پرنده"], [/butterfly/, "پروانه"],
  [/flower|blossom|rose|tulip|bouquet|sunflower/, "گل دسته گل"],
  [/sun|sunrise|sunset/, "خورشید آفتاب"], [/moon/, "ماه"], [/star/, "ستاره"],
  [/fire/, "آتش داغ"], [/water|wave|droplet/, "آب موج قطره"],
  [/coffee|hot beverage/, "قهوه چای نوشیدنی کافه"], [/pizza/, "پیتزا غذا"], [/cake/, "کیک تولد"],
  [/party|celebration|confetti|balloon/, "جشن شادی تولد مهمانی"],
  [/music|musical|headphone|guitar|microphone/, "موسیقی آهنگ هدفون گیتار میکروفون"],
  [/computer|laptop|keyboard/, "کامپیوتر رایانه لپ تاپ کیبورد"], [/phone/, "گوشی تلفن"],
  [/car|bus|train|airplane|bicycle/, "ماشین سفر وسیله نقلیه"],
  [/soccer|basketball|volleyball|sport|football/, "ورزش توپ بازی"],
  [/sleep|zzz/, "خواب خوابیدن خسته"], [/thinking|question/, "فکر سوال سؤال"],
  [/person|man|woman|boy|girl|people/, "آدم انسان شخص"],
  [/rainbow/, "رنگین کمان"], [/check mark/, "تیک تایید تأیید"], [/cross mark/, "ضربدر لغو"],
];
const countryNames = typeof Intl.DisplayNames === "function" ? new Intl.DisplayNames(["fa"], { type: "region" }) : null;
const index = emojiCatalog.map(item => {
  const points = Array.from(item.emoji);
  let country = "";
  if (points.length === 2 && points.every(point => point.codePointAt(0)! >= 0x1f1e6 && point.codePointAt(0)! <= 0x1f1ff)) {
    const code = points.map(point => String.fromCharCode(point.codePointAt(0)! - 0x1f1e6 + 65)).join("");
    country = countryNames?.of(code) ?? "";
  }
  return { item, text: normalizeEmojiSearch([item.emoji, item.name, item.group, country, ...aliases.filter(([pattern]) => pattern.test(item.name)).map(([, words]) => words)].join(" ")) };
});

export function searchEmojis(query: string) {
  const tokens = normalizeEmojiSearch(query).split(" ").filter(Boolean);
  if (!tokens.length) return emojiCatalog;
  return index.filter(entry => tokens.every(token => entry.text.includes(token))).map(entry => entry.item);
}
