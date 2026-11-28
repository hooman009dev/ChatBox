"use client";
import {useEffect,useState} from 'react';
import {AvatarImage} from './AvatarImage';
type Contact={id:string;username:string;displayName:string;avatarUrl:string};
export function PersonalContacts({fa,onOpen}:{fa:boolean;onOpen:(username:string)=>void}) {
  const [contacts,setContacts]=useState<Contact[]>([]);
  useEffect(()=>{let active=true;fetch('/api/contacts').then(r=>r.ok?r.json():null).then(d=>{if(active&&Array.isArray(d?.contacts))setContacts(d.contacts);}).catch(()=>undefined);return()=>{active=false;};},[]);
  if(!contacts.length)return null;
  return <section className="personalContacts"><h4>{fa?'مخاطب‌های من':'My contacts'}</h4><div>{contacts.map(c=><button type="button" key={c.id} onClick={()=>onOpen(c.username)}><span><AvatarImage src={c.avatarUrl} identity={c.id} alt=""/></span><span><strong>{c.displayName}</strong><small dir="ltr">@{c.username.replace(/^@/,'')}</small></span></button>)}</div></section>;
}
