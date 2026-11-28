"use client";
import { useEffect, useState } from 'react';
import type { PrivacySettings } from '@/lib/types';
import { OnboardingTour } from './OnboardingTour';
import { TOUR_STEPS } from './onboarding-data';

export type TutorialDraft = Partial<Pick<PrivacySettings,'groupInvites'|'messageForwarding'|'onlineStatusVisibility'|'profileVisibility'|'newLoginVerificationMode'>> & {discoverableByLinkOnly?:boolean;emailLoginPolicy?:'always'|'new_device'|'never'};
type Key=keyof TutorialDraft;
export const tutorialRequired:Record<string,Key[]>={discovery:['discoverableByLinkOnly'],permissions:['groupInvites','messageForwarding'],visibility:['onlineStatusVisibility','profileVisibility'],trusted:['newLoginVerificationMode'],'email-sign-in':['emailLoginPolicy']};
const allKeys=Object.values(tutorialRequired).flat();
export const tutorialDraftKey=(userId:string,practice:boolean)=>`chatbox:tutorial-choices:v2:${practice?'practice':'setup'}:${userId}`;
export function cleanTutorialDraft(value:unknown):TutorialDraft {
  if(!value || typeof value!=='object')return {};
  const allowed:Record<Key,readonly unknown[]>={emailLoginPolicy:['always','new_device','never'],discoverableByLinkOnly:[true,false],groupInvites:['everyone','friends','nobody'],messageForwarding:['everyone','friends','nobody'],onlineStatusVisibility:['everyone','friends','selected'],profileVisibility:['everyone','friends','selected'],newLoginVerificationMode:['block_until_approved','allow_ask_trusted','allow_alert_only']};
  return Object.fromEntries(allKeys.filter(k=>allowed[k].includes((value as Record<string,unknown>)[k])).map(k=>[k,(value as Record<string,unknown>)[k]])) as TutorialDraft;
}
export function ResumeSetupButton({userId,fa}:{userId:string;fa:boolean}) {
  const [available,setAvailable]=useState(false);
  useEffect(()=>{try{setAvailable(Object.keys(cleanTutorialDraft(JSON.parse(localStorage.getItem(tutorialDraftKey(userId,false))||'{}'))).length>0);}catch{}},[userId]);
  return available?<button type="button" className="workspaceAction" onClick={()=>window.dispatchEvent(new CustomEvent('chatbox:onboarding-resume',{detail:{userId}}))}>{fa?'ادامهٔ آموزش و تنظیم حساب':'Continue tutorial & account setup'}</button>:null;
}
export function TutorialSetup({userId,practice,fa,quality,stepIndex,onStep,onComplete,onExit}:{userId:string|null;practice:boolean;fa:boolean;quality:string;stepIndex:number;onStep:(n:number)=>void;onComplete:()=>void;onExit:()=>void}) {
  const key=tutorialDraftKey(userId||'guest',practice);
  const [draft,setDraft]=useState<TutorialDraft>(()=>{try{return cleanTutorialDraft(JSON.parse(localStorage.getItem(key)||'{}'));}catch{return {};}});
  const [nationalMode,setNationalMode]=useState(false);
  const [securityAllowed,setSecurityAllowed]=useState<boolean|null>(null);
  useEffect(()=>{let active=true;setSecurityAllowed(null);if(!userId){setSecurityAllowed(false);return;}const load=()=>fetch('/api/me',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error();return r.json();}).then(data=>{if(!active)return;setNationalMode(Boolean(data.user?.identity?.nationalMode));if(data.user?.identity?.nationalMode)setDraft(old=>({...old,emailLoginPolicy:'never'}));const allowed=data.user?.id===userId&&data.user?.sessionCapabilities?.canManageSecurity===true;setSecurityAllowed(allowed);if(!allowed&&data.user)setDraft(cleanTutorialDraft({...data.user.privacySettings,emailLoginPolicy:data.user.identity?.emailLoginPolicy||'new_device',discoverableByLinkOnly:Boolean(data.user.discoverableByLinkOnly)}));}).catch(()=>{if(active)setSecurityAllowed(false);});void load();const timer=setInterval(()=>void load(),10000);return()=>{active=false;clearInterval(timer);};},[userId]);
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState(false);
  const t=(en:string,ps:string)=>fa?ps:en;
  const step=TOUR_STEPS[stepIndex];
  useEffect(()=>{if(securityAllowed!==true)return;try{localStorage.setItem(key,JSON.stringify(draft));}catch{}},[key,draft,securityAllowed]);
  const fields=tutorialRequired[step.id]||[],complete=allKeys.every(k=>draft[k]!==undefined);
  const options:Record<Key,{label:string;options:[string|boolean,string,string][]}>={
    emailLoginPolicy:{label:t('When should email codes be required?','چه زمانی کد ایمیل بخواهیم؟'),options:[['always',t('Every password sign-in','هر ورود با رمز'),t('After a correct password, enter a code sent to your verified email.','پس از رمز درست، کد فرستاده‌شده به ایمیل تأییدشده را وارد می‌کنی.')],['new_device',t('New devices only','فقط دستگاه جدید'),t('Only browsers not yet verified by email require a code. This is the default.','فقط مرورگرهایی که هنوز با کد تأیید نشده‌اند کد می‌خواهند. این پیش‌فرض است.')],['never',t('Never','هرگز'),t('Skip email codes on sign-in; trusted-session rules still apply.','کد ورود ایمیل نمی‌خواهیم؛ قواعد دستگاه مطمئن همچنان برقرارند.')]]},
    discoverableByLinkOnly:{label:t('How should people find you?','دوست داری چطور پیدات کنن؟'),options:[[false,t('Public search','جست‌وجوی عمومی'),t('People can find your username in search.','با نام کاربریت توی جست‌وجو پیدا می‌شی.')],[true,t('Only my link','فقط لینک من'),t('Share your profile link with the people you choose.','لینکت رو به کسایی بده که خودت انتخاب می‌کنی.')]]},
    groupInvites:{label:t('Who may invite you to groups?','کی بتونه به گروه دعوتت کنه؟'),options:[['everyone',t('Everyone','همه'),t('People you have had a two-way conversation with can invite you.','آدم‌هایی که باهاشون گفت‌وگوی دوطرفه داشتی می‌تونن دعوتت کنن.')],['friends',t('Friends','دوستان'),t('Only people you have accepted as friends.','فقط کسایی که دوستیشون رو پذیرفتی.')],['nobody',t('Nobody','هیچ‌کس'),t('You decide which group to join.','خودت تصمیم می‌گیری کدوم گروه بری.')]]},
    messageForwarding:{label:t('Who may forward your messages?','کی بتونه پیام‌هات رو فوروارد کنه؟'),options:[['everyone',t('Everyone','همه'),t('Anyone who receives a message can forward it.','هر کسی پیامت رو داره می‌تونه فورواردش کنه.')],['friends',t('Friends','دوستان'),t('Forwarding is available to your friends.','این اجازه رو فقط به دوستات می‌دی.')],['nobody',t('Nobody','هیچ‌کس'),t('The forwarding action is unavailable for your messages.','گزینهٔ فوروارد برای پیام‌هات بسته می‌شه.')]]},
    onlineStatusVisibility:{label:t('Who sees your online status?','کی وضعیت آنلاینت رو ببینه؟'),options:[['everyone',t('Everyone','همه'),t('Your presence is visible to everyone.','وضعیت حضورت برای همه دیده می‌شه.')],['friends',t('Friends','دوستان'),t('Only your friends see your presence.','فقط دوستات وضعیتت رو می‌بینن.')],['selected',t('Selected people','افراد انتخاب‌شده'),t('Only your selected list; add people in Privacy & Security.','فقط فهرست انتخابی خودت؛ افرادش رو از حریم خصوصی و امنیت اضافه کن.')]]},
    profileVisibility:{label:t('Who sees your profile picture?','کی عکس پروفایلت رو ببینه؟'),options:[['everyone',t('Everyone','همه'),t('Your profile picture is visible to everyone.','عکس پروفایلت برای همه دیده می‌شه.')],['friends',t('Friends','دوستان'),t('Only your friends can see your profile picture.','فقط دوستات می‌تونن عکس پروفایلت رو ببینن.')],['selected',t('Selected people','افراد انتخاب‌شده'),t('Only selected people can see your profile picture; manage the list in Privacy & Security.','فقط افراد انتخاب‌شده عکس پروفایلت رو می‌بینن؛ فهرستشون رو از حریم خصوصی و امنیت مدیریت کن.')]]},
    newLoginVerificationMode:{label:t('How should a new device sign in?','ورود دستگاه تازه چطور باشه؟'),options:[['block_until_approved',t('Code before entry','کد پیش از ورود'),t('The new device needs a code from your trusted device.','دستگاه تازه باید کد روی دستگاه مورداعتمادت رو وارد کنه.')],['allow_ask_trusted',t('Enter, then ask me','وارد بشه و ازم بپرس'),t('You can approve or close the new session from Notifications.','از اعلان‌ها می‌تونی ورود رو تأیید کنی یا نشست تازه رو ببندی.')],['allow_alert_only',t('Just notify me','فقط خبر بده'),t('The device signs in; your trusted device receives a notice.','دستگاه وارد می‌شه و دستگاه مورداعتمادت خبرش رو می‌گیره.')]]},
  };
  async function save() {
    if(!userId||!complete||busy||securityAllowed!==true)return;
    setBusy(true);setError('');
    try{
      const {discoverableByLinkOnly,emailLoginPolicy,...privacySettings}=draft;
      const response=await fetch('/api/me',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({discoverableByLinkOnly,privacySettings})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||t('Could not save. Try again.','ذخیره نشد؛ دوباره امتحان کن.'));
      if(!nationalMode){const saved=await fetch('/api/auth/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'policy',policy:emailLoginPolicy})});if(!saved.ok){const error=await saved.json();throw Error(error.error||'Unable to save email sign-in policy.');}}
      try{localStorage.removeItem(key);}catch{}
      window.dispatchEvent(new CustomEvent('chatbox:tutorial-settings-saved',{detail:{user:data.user}}));
      onComplete();
    }catch(e){setError(e instanceof Error?e.message:t('Network error. Your choices are still here.','ارتباط قطع شد؛ انتخاب‌هات همین‌جا می‌مونن.'));}finally{setBusy(false);}
  }
  const final=step.id==='complete';
  const controls=<div className="tutorialChoices">
    {securityAllowed!==true&&<p role="alert" className="securityAccessWarning">{securityAllowed===null?t('Checking session permissions…','در حال بررسی دسترسی نشست…'):t('Your current security settings are shown here. This session is not trusted and has not yet reached 48 hours, so important security changes are locked. Use the primary session to trust this device, or wait 48 hours.','تنظیمات فعلی حسابت اینجا نمایش داده می‌شه. این نشست هنوز مورداعتماد نیست و ۴۸ ساعت از ورودش نگذشته، پس تغییرهای مهم امنیتی قفله. از نشست اصلی بهش اعتماد بده یا بعد از ۴۸ ساعت دوباره امتحان کن.')}</p>}

    {(step.id==='discovery')&&<p className="tutorialSaveNote">{practice?t('This replay is practice. At the end, you can explicitly apply your choices to your account.','این بازپخش تمرینیه. آخرش اگه بخوای، با دکمهٔ «اعمال روی حسابم» انتخاب‌هات رو ذخیره می‌کنی.'):t('We’ll save these choices to your account at the end. You can change them later in Settings.','این انتخاب‌ها رو آخر آموزش روی حسابت ذخیره می‌کنیم؛ بعداً هم از تنظیمات می‌تونی عوضشون کنی.')}</p>}
    {fields.map(field=><fieldset key={field} disabled={securityAllowed!==true||busy||nationalMode&&field==='emailLoginPolicy'}><legend>{options[field].label}</legend><div>{options[field].options.map(([value,label,description])=><label key={String(value)} data-selected={draft[field]===value}><input type="radio" name={`tutorial-${field}`} value={String(value)} checked={draft[field]===value} onChange={()=>setDraft(old=>({...old,[field]:value}))}/><span><strong>{label}</strong><small>{description}</small></span></label>)}</div></fieldset>)}
    {final&&<><h3>{t('Your choices','انتخاب‌های تو')}</h3><dl className="tutorialSummary">{allKeys.map(k=><div key={k}><dt>{options[k].label}</dt><dd>{options[k].options.find(o=>o[0]===draft[k])?.[1]||t('Not selected','انتخاب نشده')}</dd></div>)}</dl>
      {!complete&&<p>{t('Go back and choose each setting before saving.','برگرد و گزینه‌های باقی‌مونده رو انتخاب کن تا بتونیم ذخیره کنیم.')}</p>}
      {practice&&complete&&userId&&securityAllowed===true&&(!confirm?<button type="button" onClick={()=>setConfirm(true)}>{t('Apply to my account','اعمال روی حسابم')}</button>:<div className="tutorialApplyConfirm"><p>{t('Apply the settings in this summary to your account?','همین انتخاب‌های خلاصه رو روی حسابت اعمال کنیم؟')}</p><button type="button" disabled={busy} onClick={()=>void save()}>{busy?t('Saving…','در حال ذخیره…'):t('Confirm & apply','تأیید و اعمال')}</button><button type="button" disabled={busy} onClick={()=>setConfirm(false)}>{t('Cancel','انصراف')}</button></div>)}
    </>}
    {error&&<p className="tutorialSaveError" role="alert">{error}</p>}
  </div>;
  return <OnboardingTour fa={fa} quality={quality} stepIndex={stepIndex} onStep={onStep} onFinish={practice||securityAllowed===false?onComplete:()=>void save()} onExit={onExit} extra={controls} nextDisabled={busy||securityAllowed===null||(securityAllowed===true&&(final?!practice&&!complete:fields.some(k=>draft[k]===undefined)))} finishLabel={practice?t('Open my account','ورود به حساب خودم'):busy?t('Saving…','در حال ذخیره…'):t('Save & open my account','ذخیره و ورود به حساب')} />;
}
