import catalog from "@/public/emoji-catalog.json";

export const emojiCatalog = catalog;
const byEmoji = new Map(catalog.map(entry => [entry.emoji, entry]));
// Variation selectors differ between keyboards; use the same artwork for both forms.
for (const entry of catalog) {
  const plain = entry.emoji.replace(/\uFE0F/g, "");
  if (!byEmoji.has(plain)) byEmoji.set(plain, entry);
}
const escaped = [...byEmoji.keys()].sort((a, b) => b.length - a.length).map(value => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const pattern = new RegExp(escaped.join("|"), "gu");
export function emojiParts(text: string) {
  const parts: { text: string; file?: string }[] = [];
  let offset = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index!;
    if (index > offset) parts.push({ text: text.slice(offset, index) });
    parts.push({ text: match[0], file: byEmoji.get(match[0])!.file });
    offset = index + match[0].length;
  }
  if (offset < text.length) parts.push({ text: text.slice(offset) });
  return parts;
}
export function emojiHTML(text: string) {
  const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  return emojiParts(text).map(part => part.file ? `<img class="inlineEmoji" data-emoji="${escape(part.text)}" src="/emoji/${escape(part.file)}" alt="${escape(part.text)}" draggable="false" contenteditable="false">` : escape(part.text)).join("");
}
/** Read editable/clipboard DOM as Unicode, never image filenames or HTML. */
export function readEmojiDOM(node: Node): string {
  if (node.nodeType === 3) return node.textContent ?? "";
  if (node instanceof HTMLElement) {
    if (node.hasAttribute("data-editor-sentinel")) return "";
    if (node.dataset.emoji) return node.dataset.emoji;
    if (node.tagName === "BR") return "\n";
  }
  let result = "";
  for (const child of Array.from(node.childNodes)) {
    const block = child instanceof HTMLElement && /^(DIV|P)$/.test(child.tagName);
    if (block && result && !result.endsWith("\n")) result += "\n";
    result += readEmojiDOM(child);
    if (block && child.nextSibling && !result.endsWith("\n")) result += "\n";
  }
  return result;
}
