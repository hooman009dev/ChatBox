import {renderIdentityEmail,type IdentityMailPurpose} from './identity-mail-template';
import nodemailer from 'nodemailer';
import {authPolicy} from './identity-store';
export function mailConfigured(){return Boolean(process.env.SMTP_HOST&&process.env.SMTP_USER&&process.env.SMTP_PASSWORD&&process.env.SMTP_FROM);}
export function mailTransport(){if(!mailConfigured())throw Error('Email delivery is not configured. Contact the site administrator.');return nodemailer.createTransport({host:process.env.SMTP_HOST,port:Number(process.env.SMTP_PORT||465),secure:(process.env.SMTP_SECURE||'true')==='true',requireTLS:(process.env.SMTP_SECURE||'true')!=='true',auth:{user:process.env.SMTP_USER!,pass:process.env.SMTP_PASSWORD!},connectionTimeout:10000,socketTimeout:15000});}
export async function sendIdentityCode(email:string,code:string,context:{purpose?:IdentityMailPurpose;username?:string}={}){
 if(authPolicy().national)throw Error('Email verification is temporarily disabled in national mode.');
 const content=renderIdentityEmail({code,...context,origin:process.env.APP_ORIGIN});
 for(let attempt=0;attempt<2;attempt++){
  const transport=mailTransport();
  try{const result=await transport.sendMail({from:process.env.SMTP_FROM,to:{address:email,name:''},...content});if(Array.isArray(result?.accepted)&&result.accepted.length===0)throw Error('SMTP did not accept the recovery email.');return;}
  catch(error){const e=error as {code?:string;responseCode?:number};const transient=['ETIMEDOUT','ECONNECTION','ESOCKET','ECONNRESET'].includes(e.code||'')||Boolean(e.responseCode&&e.responseCode>=400&&e.responseCode<500);if(attempt||!transient)throw error;}
  finally{transport.close();}
 }
}
