import type {DeviceSignals} from '@/lib/device-ban-policy';
let cached:DeviceSignals|undefined;
/** One tiny, immediately released context. No rendering, benchmarks or loops. */
export function collectDeviceSignals():DeviceSignals{
  if(cached)return {...cached};
  const ua=navigator.userAgent,s:DeviceSignals={};
  const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory;
  if(memory)s.ram=memory;if(navigator.hardwareConcurrency)s.cores=navigator.hardwareConcurrency;
  s.screen=[screen.width,screen.height].sort((a,b)=>a-b).join('x');s.dpr=devicePixelRatio;
  s.os=/android/i.test(ua)?'android':/iphone|ipad|ipod/i.test(ua)?'ios':/windows/i.test(ua)?'windows':/macintosh|mac os/i.test(ua)?'macos':/linux/i.test(ua)?'linux':'unknown';
  s.browser=/edg\//i.test(ua)?'edge':/firefox\//i.test(ua)?'firefox':/opr\//i.test(ua)?'opera':/chrome\//i.test(ua)?'chrome':/safari\//i.test(ua)?'safari':'unknown';
  let gl:WebGLRenderingContext|null=null;
  try{
    const canvas=document.createElement('canvas');canvas.width=1;canvas.height=1;
    gl=canvas.getContext('webgl',{antialias:false,preserveDrawingBuffer:false,failIfMajorPerformanceCaveat:true});
    if(gl){const debug=gl.getExtension('WEBGL_debug_renderer_info');if(debug){const text=String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)||'');s.gpu=text.replace(/^ANGLE\s*\(/i,'').split(/,\s*(?:Direct3D|D3D|OpenGL|Vulkan|Metal)/i)[0].replace(/\)$/,'').slice(0,240);s.renderer=/direct3d|d3d/i.test(text)?'direct3d':/vulkan/i.test(text)?'vulkan':/metal/i.test(text)?'metal':/opengl/i.test(text)?'opengl':'unknown';}}
  }catch{}finally{try{gl?.getExtension('WEBGL_lose_context')?.loseContext();}catch{}}
  cached=s;return {...s};
}
