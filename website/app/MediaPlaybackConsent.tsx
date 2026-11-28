'use client';
import {GuideCharacter} from './OnboardingTour';
/** Browser autoplay consent is a user gesture, not a way to override TLS or CORS. */
export function MediaPlaybackConsent({fa,onContinue,onCancel}:{fa:boolean;onContinue:()=>void;onCancel:()=>void}){
 return <div className="mediaPlaybackConsentBack"><section className="mediaPlaybackConsent" role="dialog" aria-modal="true" aria-labelledby="movie-consent-title" dir={fa?'rtl':'ltr'}>
  <GuideCharacter pose="explain"/>
  <h3 id="movie-consent-title">{fa?'فیلم رو با صدا پخش کنیم؟':'Enable movie playback?'}</h3>
  <p>{fa?'مرورگرت برای شروع پخش با صدا، به تأیید خودت نیاز داره. روی «ادامه» بزن تا پخش فعال بشه.':'Your browser needs your confirmation before starting playback with sound. Choose Continue to enable it.'}</p>
  <footer><button type="button" className="primaryBtn" onClick={onContinue}>{fa?'ادامه':'Continue'}</button><button type="button" className="secondaryBtn" onClick={onCancel}>{fa?'فعلاً نه':'Not now'}</button></footer>
 </section></div>;
}
