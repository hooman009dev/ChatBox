'use strict';
// Closed XML vocabulary: no DTDs, entities, attributes, executable markup or
// external resources. The same codec is bundled with the Windows updater.
const escape=value=>String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
function decode(value){if(/&(?!amp;|lt;|gt;|quot;|apos;)/.test(value))throw Error('Unsupported XML entity');return value.replace(/&(amp|lt|gt|quot|apos);/g,(_,key)=>({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"})[key]);}
function parseReleaseXML(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>65536||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(raw))throw Error('Invalid release XML');
 const root=/^\s*(?:<\?xml version="1\.0" encoding="UTF-8"\?>\s*)?<chatboxRelease schema="1">([\s\S]*)<\/chatboxRelease>\s*$/.exec(raw);if(!root)throw Error('Unsupported release XML schema');let body=root[1];
 function field(name,optional=false){const pattern=new RegExp('<'+name+'>([^<]*)</'+name+'>','g'),all=[...body.matchAll(pattern)];if(all.length!==1){if(optional&&!all.length)return undefined;throw Error('Missing or repeated XML field: '+name);}body=body.replace(all[0][0],'');return decode(all[0][1]);}
 function notes(name){const pattern=new RegExp('<'+name+'>([\\s\\S]*?)</'+name+'>','g'),all=[...body.matchAll(pattern)];if(!all.length)return undefined;if(all.length!==1)throw Error('Repeated release notes');body=body.replace(all[0][0],'');let rest=all[0][1];const lines=[...rest.matchAll(/<line>([^<]*)<\/line>/g)].map(match=>{rest=rest.replace(match[0],'');return decode(match[1]);});if(rest.trim()||lines.length>100||lines.some(line=>line.length>2000))throw Error('Invalid release notes');return lines;}
 const platform=field('platform'),enabled=field('enabled',true)!=='false';if(!['windows','android'].includes(platform))throw Error('Invalid XML platform');
 const item={platform,enabled};if(enabled){for(const name of ['version','file','sha256','minimumVersion','downloadUrl'])item[name]=field(name,name==='minimumVersion'||name==='downloadUrl');item.size=Number(field('size'));const security=field('security',true);if(security!==undefined&&!['true','false'].includes(security))throw Error('Invalid XML security flag');item.security=security==='true';item.changelog=notes('changelog')||[];const premium=notes('changelogPremium');if(premium)item.changelogPremium=premium;const build=field('buildNumber',true);if(build!==undefined){if(!/^[1-9][0-9]{0,8}$/.test(build))throw Error('Invalid build number');item.buildNumber=Number(build);}}
 if(body.trim())throw Error('Unknown XML content');return item;
}
function releaseXML(platform,item){
 const field=(name,value)=>'<'+name+'>'+escape(value)+'</'+name+'>';
 const notes=(name,lines)=>'<'+name+'>'+lines.map(line=>field('line',line)).join('')+'</'+name+'>';
 return '<?xml version="1.0" encoding="UTF-8"?>\n<chatboxRelease schema="1">'+field('platform',platform)+field('enabled',!!item)+(item?['version','file','size','sha256'].map(key=>field(key,item[key])).join('')+field('minimumVersion',item.minimumVersion||'0.0.0')+field('security',item.security===true)+field('downloadUrl',item.downloadUrl||'')+(item.buildNumber?field('buildNumber',item.buildNumber):'')+notes('changelog',item.changelog||[])+(item.changelogPremium?notes('changelogPremium',item.changelogPremium):''):'')+'</chatboxRelease>\n';
}
function xmlManifest(raw){const item=parseReleaseXML(raw);return item.enabled?{enabled:true,version:item.version,files:{[item.platform]:item}}:{enabled:false};}
module.exports={parseReleaseXML,releaseXML,xmlManifest};
