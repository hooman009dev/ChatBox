'use client';

import {useEffect,useRef,useState} from 'react';
import {nativeConfig} from '../packages/chatbox-client/runtime';
import './cuptalk-intro.css';

export const FIRST_VISIT_INTRO_KEY = 'cuptalk:intro:rebrand:v1';
export const BRAND_INTRO_CLOSED = 'cuptalk:rebrand-intro-closed';
let seenInMemory = false;

export function FirstVisitIntro() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [visible, setVisible] = useState(false);
  const [fa, setFa] = useState(false);

  useEffect(() => {
    let seen = seenInMemory;
    const local = !nativeConfig() && ['localhost','127.0.0.1','[::1]','::1'].includes(location.hostname);
    let preview = false;
    try {
      seen ||= localStorage.getItem(FIRST_VISIT_INTRO_KEY) === 'seen';
      setFa(localStorage.getItem('chatbox_site_language') === 'fa' || document.documentElement.lang.startsWith('fa'));
      if (local) {
        preview = sessionStorage.getItem('chatbox:first-visit-debug-refresh') === '1';
        sessionStorage.removeItem('chatbox:first-visit-debug-refresh');
      }
    } catch {}
    const show = () => {
      document.documentElement.dataset.cuptalkIntro = 'active';
      setVisible(true);
    };
    if (!seen || preview) show();
    if (local) window.addEventListener('chatbox:first-visit-replay', show);
    return () => {
      if (local) window.removeEventListener('chatbox:first-visit-replay', show);
      delete document.documentElement.dataset.cuptalkIntro;
    };
  }, []);

  useEffect(() => {
    if (!visible) return;
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement as HTMLElement | null;
    node.showModal();
    const timer = window.setTimeout(() => node.close(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 950 : 3000);
    return () => {
      window.clearTimeout(timer);
      if (node.open) node.close();
      if (previous?.isConnected) previous.focus({preventScroll:true});
    };
  }, [visible]);

  function finish() {
    seenInMemory = true;
    try { localStorage.setItem(FIRST_VISIT_INTRO_KEY, 'seen'); } catch {}
    delete document.documentElement.dataset.cuptalkIntro;
    setVisible(false);
    window.dispatchEvent(new Event(BRAND_INTRO_CLOSED));
  }

  if (!visible) return null;
  return <dialog ref={dialog} className="cuptalkIntro" aria-label={fa ? 'به کپ‌تاک خوش آمدی' : 'Welcome to CupTalk'} onCancel={event => event.preventDefault()} onClose={finish}>
    <div className="cuptalkIntroLight" aria-hidden="true" />
    <div className="cuptalkIntroArtwork" aria-hidden="true">
      <img src="/icons/cuptalk-mark.png" width="260" height="260" alt="" draggable={false} />
      <span dir="ltr">CupTalk</span>
    </div>
  </dialog>;
}
