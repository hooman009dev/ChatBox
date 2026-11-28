import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
/** Pin public DNS results for each request, including redirects. No credentials,
 * private destinations, cookies or user-controlled headers reach the upstream. */
export function publicMediaAddress(address:string){
 if(net.isIP(address)===6)return /^[23][0-9a-f]{3}:/i.test(address)&&!/^2001:db8:/i.test(address)&&!/^2002:/i.test(address);
 if(net.isIP(address)!==4)return false;
 const [a,b]=address.split('.').map(Number);
 return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19));
}
export async function cinemaUpstream(raw:string,method:'GET'|'HEAD',range:string|undefined,signal:AbortSignal,redirects=0):Promise<http.IncomingMessage>{
 const url=new URL(raw);if(!['http:','https:'].includes(url.protocol)||url.username||url.password||raw.length>4096||url.port&&!['80','443'].includes(url.port))throw Error('Unsupported media address.');
 const answers=await dns.lookup(url.hostname,{all:true});if(!answers.length||answers.some(a=>!publicMediaAddress(a.address)))throw Error('The media address must be public.');
 const address=answers[0];
 const response=await new Promise<http.IncomingMessage>((resolve,reject)=>{const request=(url.protocol==='https:'?https:http).request(url,{method,agent:false,signal,headers:{'Accept':'*/*',...(range?{Range:range}:{})},lookup:(_host,options,callback)=>{if(options.all)callback(null,[address]);else callback(null,address.address,address.family);}},resolve);request.setTimeout(15000,()=>request.destroy(Error('Media request timed out.')));request.on('error',reject);request.end();});
 if([301,302,303,307,308].includes(response.statusCode||0)){const location=response.headers.location;response.destroy();if(!location||redirects>=3)throw Error('Too many media redirects.');return cinemaUpstream(new URL(location,url).href,method,range,signal,redirects+1);}
 return response;
}
