"use client";
import { Fragment } from "react";
import { emojiParts } from "./emoji-text";
import { EmojiArtwork } from './EmojiArtwork';

export function EmojiText({ text, lazy=false }: { text: string; lazy?:boolean }) {
  // Pending messages and previews can still contain fenced source code.
  return <>{text.split(/(```[\s\S]*?(?:```|$))/g).map((segment, segmentIndex) => <Fragment key={segmentIndex}>{segment.startsWith("```") ? segment : emojiParts(segment).map((part, index) => part.file
    ? <EmojiArtwork key={index} file={part.file} text={part.text} lazy={lazy}/>
    : part.text)}</Fragment>)}</>;
}
