"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Options = {
  scope: string;
  enabled: boolean;
  onPrepare?: () => void;
  onStream: (stream: MediaStream) => void | Promise<void>;
  onStarted: () => void;
  onFinished: () => void;
  onSend: (file: File, seconds: number) => void | Promise<unknown>;
  onError: (message: string) => void;
};
type Session = {
  scope: string;
  options: Options;
  stream?: MediaStream;
  recorder?: MediaRecorder;
  chunks: BlobPart[];
  startedAt: number;
  send: boolean;
  prepared?: boolean;
  timer?: ReturnType<typeof setInterval>;
};
const EMPTY = { recording: false, starting: false, seconds: 0 };

// A recording is sent only after an explicit finish. Every other exit discards it.
export function useVoiceRecording(options: Options) {
  const [state, setState] = useState(EMPTY);
  const current = useRef<Session | null>(null);
  const latest = useRef(options);
  const mounted = useRef(true);
  latest.current = options;

  const release = useCallback((session: Session) => {
    clearInterval(session.timer);
    if (session.recorder) {
      session.recorder.ondataavailable = null;
      session.recorder.onstop = null;
      session.recorder.onerror = null;
      if (session.recorder.state !== "inactive") session.recorder.stop();
    }
    session.stream?.getTracks().forEach(track => track.stop());
    session.chunks = [];
    if (current.current === session) {
      current.current = null;
      if (mounted.current) setState(EMPTY);
      if (session.stream || session.prepared) session.options.onFinished();
    }
  }, []);

  const cancel = useCallback(() => {
    const session = current.current;
    if (session) release(session);
  }, [release]);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancel(); };
  }, [cancel]);
  useEffect(() => cancel, [options.scope, options.enabled, cancel]);

  const start = useCallback(async () => {
    if (current.current || !latest.current.enabled) return;
    const captured = latest.current;
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      captured.onError("Voice recording is unsupported in this browser.");
      return;
    }
    const session: Session = { scope: captured.scope, options: captured, chunks: [], startedAt: 0, send: false };
    current.current = session;
    setState({ ...EMPTY, starting: true });
    const active = () => mounted.current && current.current === session && latest.current.scope === session.scope && latest.current.enabled;
    try {
      session.prepared=Boolean(captured.onPrepare);
      captured.onPrepare?.(); // Unlock Web Audio synchronously inside the record gesture, before the permission prompt.
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // The user can cancel or switch chats while the permission prompt is open.
      if (!active()) { stream.getTracks().forEach(track => track.stop()); return; }
      session.stream = stream;
      await captured.onStream(stream);
      if (!active()) { release(session); return; }
      const mime = ["audio/ogg;codecs=opus", "audio/ogg", "audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/aac"]
        .find(type => MediaRecorder.isTypeSupported(type));
      const recorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      session.recorder = recorder;
      recorder.ondataavailable = event => { if (active() && event.data.size) session.chunks.push(event.data); };
      recorder.onstop = () => {
        try {
          if (active() && session.send && session.chunks.length) {
            const type = recorder.mimeType || "audio/webm";
            const ext = type.includes("ogg") ? "ogg" : type.includes("mp4") ? "m4a" : type.includes("aac") ? "aac" : "webm";
            const file = new File([new Blob(session.chunks, { type })], `voice-${Date.now()}.${ext}`, { type });
            const seconds = Math.max(1, Math.round((Date.now() - session.startedAt) / 1000));
            Promise.resolve(captured.onSend(file, seconds)).catch(error => captured.onError(error instanceof Error ? error.message : "Unable to send voice message."));
          }
        } finally { release(session); }
      };
      recorder.onerror = () => {
        if (!active()) return;
        release(session);
        captured.onError("Voice recording failed. Please try again.");
      };
      session.startedAt = Date.now();
      recorder.start(180);
      setState({ recording: true, starting: false, seconds: 0 });
      session.timer = setInterval(() => {
        if (active()) setState({ recording: true, starting: false, seconds: Math.floor((Date.now() - session.startedAt) / 1000) });
      }, 1000);
      captured.onStarted();
    } catch (error) {
      const showError = active();
      release(session);
      if (showError) captured.onError(error instanceof DOMException && error.name === "NotAllowedError"
        ? "Microphone permission was denied. Allow microphone access to record a voice message."
        : "Cannot access microphone.");
    }
  }, [release]);

  const finish = useCallback(() => {
    const session = current.current;
    if (!session?.recorder || session.recorder.state !== "recording" || session.send) return;
    session.send = true;
    session.recorder.stop();
  }, []);

  return { ...state, start, finish, cancel };
}
