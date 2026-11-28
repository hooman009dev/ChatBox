import {BlockList,isIP} from 'node:net';
import networks from '../server/data/iran-networks.json';
const blocks=new BlockList();for(const cidr of [...networks.ipv4,...networks.ipv6]){const [address,prefix]=cidr.split('/');blocks.addSubnet(address,Number(prefix),isIP(address)===6?'ipv6':'ipv4');}
/** Country allocation is a connection hint; it does not identify VPN use. */
export function iranConnection(ip:string):boolean|null{const family=isIP(ip);if(!family)return null;if(ip==='127.0.0.1'||ip==='::1'||ip.startsWith('192.168.')||ip.startsWith('10.'))return null;return blocks.check(ip,family===6?'ipv6':'ipv4');}
