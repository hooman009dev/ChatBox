"use client";
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { emojiHTML, readEmojiDOM } from "./emoji-text";

export type MessageEditorHandle = { insert: (text: string) => void; focus: () => void };
type Snapshot = { text: string; start: number; end: number };
export const MessageEditor = forwardRef<MessageEditorHandle, {
  value: string; onChange: (text: string) => void; onSend: () => void;
  placeholder: string; disabled: boolean; onFocus: () => void; maxLength?: number; onPasteFiles?: (files: File[]) => void;
}>(function MessageEditor({ value, onChange, onSend, placeholder, disabled, onFocus, maxLength, onPasteFiles }, ref) {
  const root = useRef<HTMLDivElement>(null);
  const composing = useRef(false);
  const compositionSnapshot = useRef<Snapshot | null>(null);
  const inserting = useRef(false);
  const selection = useRef({ start: value.length, end: value.length });
  const current = useRef(value);
  const undo = useRef<Snapshot[]>([]), redo = useRef<Snapshot[]>([]);
  function rememberSelection() {
    const node = root.current, sel = window.getSelection();
    if (!node || !sel?.rangeCount || !node.contains(sel.anchorNode) || !node.contains(sel.focusNode)) return;
    const range = sel.getRangeAt(0), prefix = range.cloneRange();
    prefix.selectNodeContents(node); prefix.setEnd(range.startContainer, range.startOffset);
    const start = readEmojiDOM(prefix.cloneContents()).length;
    selection.current = { start, end: start + readEmojiDOM(range.cloneContents()).length };
  }
  function restoreSelection(start: number, end = start) {
    const node = root.current;
    if (!node) return;
    const locate = (position: number): [Node, number] => {
      let offset = 0;
      for (const child of Array.from(node.childNodes)) {
        const length = readEmojiDOM(child).length;
        if (position <= offset + length) {
          if (child.nodeType === 3) return [child, Math.max(0, position - offset)];
          const index = Array.from(node.childNodes).indexOf(child);
          return [node, index + (position > offset ? 1 : 0)];
        }
        offset += length;
      }
      return [node, node.childNodes.length];
    };
    const range = document.createRange();
    range.setStart(...locate(start)); range.setEnd(...locate(end));
    const sel = window.getSelection(); sel?.removeAllRanges(); sel?.addRange(range);
    selection.current = { start, end };
  }
  function paint(text: string, start: number, end = start) {
    if (!root.current) return;
    // Chrome needs a final line box to keep the caret after a trailing newline.
    root.current.innerHTML = emojiHTML(text) + (text.endsWith("\n") ? '<br data-editor-sentinel="true">' : "");
    if (document.activeElement === root.current) restoreSelection(start, end);
  }
  function resize() {
    const node = root.current;
    if (!node) return;
    const chat = node.closest(".tgMain");
    const styles = getComputedStyle(node);
    const minimum = Math.max(Number.parseFloat(styles.minHeight) || 0,
      (Number.parseFloat(styles.lineHeight) || 24) + (Number.parseFloat(styles.paddingTop) || 0) + (Number.parseFloat(styles.paddingBottom) || 0));
    const max = Math.max(minimum, (chat?.clientHeight || window.innerHeight) * .25);
    node.style.height = "auto";
    node.style.maxHeight = `${max}px`;
    const effectiveMax = Number.parseFloat(getComputedStyle(node).maxHeight) || max;
    node.style.height = `${Math.min(Math.max(minimum, node.scrollHeight), effectiveMax)}px`;
    keepCaretVisible();
  }
  function keepCaretVisible() {
    const node = root.current, sel = window.getSelection();
    if (!node || document.activeElement !== node || !sel?.rangeCount || !node.contains(sel.focusNode)) return;
    const range = sel.getRangeAt(0).cloneRange();
    range.collapse(false);
    const caret = Array.from(range.getClientRects()).find(rect => rect.height > 0);
    if (!caret) return;
    const box = node.getBoundingClientRect(), styles = getComputedStyle(node);
    const top = box.top + (Number.parseFloat(styles.paddingTop) || 0);
    const bottom = box.bottom - (Number.parseFloat(styles.paddingBottom) || 0);
    if (caret.bottom > bottom) node.scrollTop += caret.bottom - bottom;
    else if (caret.top < top) node.scrollTop -= top - caret.top;
    node.scrollLeft = 0;
  }
  function commit(text: string, start: number, end = start) {
    if (maxLength && text.length > maxLength) { paint(current.current, selection.current.start, selection.current.end); onChange(current.current); return; }
    if (text !== current.current) {
      undo.current.push({ text: current.current, ...selection.current });
      if (undo.current.length > 200) undo.current.shift();
      redo.current = [];
    }
    current.current = text;
    paint(text, start, end); onChange(text); resize();
  }
  function finishComposition() {
    if(!composing.current || !root.current)return;
    const text=readEmojiDOM(root.current);rememberSelection();const next={...selection.current},before=compositionSnapshot.current;
    composing.current=false;compositionSnapshot.current=null;
    if(before){current.current=before.text;selection.current={start:before.start,end:before.end};}
    commit(text,Math.min(next.start,text.length),Math.min(next.end,text.length));
  }
  function insert(text: string) {
    if (disabled || !root.current) return;
    finishComposition();
    const { start, end } = selection.current;
    inserting.current = true;
    root.current.focus();
    inserting.current = false;
    commit(current.current.slice(0, start) + text + current.current.slice(end), start + text.length);
  }
  function history(back: boolean) {
    rememberSelection();
    const from = back ? undo.current : redo.current, to = back ? redo.current : undo.current;
    const snapshot = from.pop(); if (!snapshot) return;
    to.push({ text: current.current, ...selection.current });
    current.current = snapshot.text;
    paint(snapshot.text, snapshot.start, snapshot.end); onChange(snapshot.text); resize();
  }
  useImperativeHandle(ref, () => ({ insert, focus: () => root.current?.focus() }));
  useLayoutEffect(() => {
    // Publish IME drafts without replacing its DOM/caret. An explicit send/reset
    // still clears the composition immediately, even while the keyboard stays open.
    if(composing.current && value===current.current){resize();return;}
    if(composing.current){composing.current=false;compositionSnapshot.current=null;}
    if (value !== current.current) {
      current.current = value; undo.current = []; redo.current = [];
      selection.current = { start: value.length, end: value.length };
      paint(value, value.length);
    } else if (root.current && readEmojiDOM(root.current) !== value) paint(value, value.length);
    resize();
  }, [value]);
  useLayoutEffect(() => {
    const node = root.current;
    const observer = new ResizeObserver(resize);
    const chat = node?.closest(".tgMain"); if (chat) observer.observe(chat);
    document.addEventListener("selectionchange", rememberSelection);
    window.addEventListener("resize", resize);
    return () => { observer.disconnect(); document.removeEventListener("selectionchange", rememberSelection); window.removeEventListener("resize", resize); };
  }, []);
  return <div ref={root} className="messageEditor" contentEditable={!disabled} suppressContentEditableWarning role="textbox" aria-label={placeholder} aria-placeholder={placeholder} aria-multiline="true" aria-disabled={disabled} data-placeholder={placeholder} dir="auto" tabIndex={disabled ? -1 : 0}
    onFocus={() => { if (!inserting.current) onFocus(); }} onBlur={() => {finishComposition();rememberSelection();}}
    onCompositionStart={() => { rememberSelection(); compositionSnapshot.current={text:current.current,...selection.current};composing.current = true; }}
    onCompositionEnd={finishComposition}
    onBeforeInput={event => {
      if (disabled) { event.preventDefault(); return; }
      const type = (event.nativeEvent as InputEvent).inputType;
      if (type === "historyUndo" || type === "historyRedo") { event.preventDefault(); history(type === "historyUndo"); }
      else if (!composing.current) rememberSelection();
    }}
    onInput={event => {
      if (composing.current) {
        // Mobile Persian keyboards can compose a whole sentence until blur.
        // Keep the send button and saved draft current without interrupting IME.
        const text=readEmojiDOM(root.current!);current.current=text;rememberSelection();onChange(text);resize();return;
      }
      const previous={...selection.current},node=root.current!;
      // Blink leaves a placeholder BR after deleting the final character. It is
      // a caret scaffold, not a Shift+Enter newline authored by the user.
      const deleting=(event.nativeEvent as InputEvent).inputType?.startsWith('delete');
      const filler=/^(?:<br\s*\/?>(?:\s*)|<(?:div|p)><br\s*\/?><\/(?:div|p)>)$/i.test(node.innerHTML);
      const text=deleting&&filler?'':readEmojiDOM(node);
      rememberSelection();const next={...selection.current};selection.current=previous;commit(text,Math.min(next.start,text.length),Math.min(next.end,text.length));
    }}
    onKeyDown={event => {
      if (disabled) return;
      if (composing.current || event.nativeEvent.isComposing || event.keyCode === 229) return;
      if ((event.ctrlKey || event.metaKey) && /^(z|y)$/i.test(event.key)) { event.preventDefault(); history(event.key.toLowerCase() === "z" && !event.shiftKey); }
      if (event.key === "Enter") { event.preventDefault(); if (event.shiftKey) { rememberSelection(); insert("\n"); } else onSend(); }
    }}
    onPaste={event => { event.preventDefault();if(disabled)return;const images=Array.from(event.clipboardData.files).filter(file=>file.type.startsWith('image/'));if(images.length&&onPasteFiles){event.stopPropagation();onPasteFiles(images);return;}rememberSelection(); insert(event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n")); }}
    onDrop={event => { event.preventDefault(); }}
    onCopy={event => { rememberSelection(); event.preventDefault(); event.clipboardData.setData("text/plain", current.current.slice(selection.current.start, selection.current.end)); }}
    onCut={event => { rememberSelection(); event.preventDefault(); event.clipboardData.setData("text/plain", current.current.slice(selection.current.start, selection.current.end)); if (!disabled) insert(""); }} />;
});
