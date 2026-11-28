"use client";
import {useState} from 'react';
export default function AdminLoginForm({searchParams}:{searchParams?:{error?:string}}){
 const [busy,setBusy]=useState(false);
 return <div className="modRoot modLogin" dir="rtl"><form className="modCard" action="/admin/api/login" method="post" onSubmit={()=>setBusy(true)}><img src="/icons/cuptalk-mark.png" width="56" height="56" alt="CupTalk"/><span className="modEyebrow">CHATBOX / ADMIN</span><h1>ورود مدیر</h1><p>فضای مدیریت و رسیدگی به گزارش‌های کپ‌تاک</p>{searchParams?.error&&<p role="alert" className="modError">{searchParams.error==='limited'?'تلاش‌های زیاد؛ چند دقیقه بعد دوباره امتحان کن.':'ورود انجام نشد؛ نام کاربری و رمز را بررسی کن.'}</p>}<label>نام کاربری یا ایمیل<input name="username" autoComplete="username" dir="ltr" required maxLength={200}/></label><label>رمز عبور<input name="password" type="password" autoComplete="current-password" dir="ltr" required maxLength={200}/></label><button className="modPrimary" disabled={busy}>{busy?'در حال ورود…':'ورود به پنل'}</button><a href="/">بازگشت به کپ‌تاک</a></form></div>;
}
