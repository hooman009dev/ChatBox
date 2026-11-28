import constants from 'next/constants.js';
import buildTypeConfig from './scripts/build-typescript-config.cjs';

export default function nextConfig(phase) {
 const distDir=process.env.NEXT_DIST_DIR || ".next";
 return {
  // reload.sh builds into an isolated directory and swaps it only after a
  // successful build. Normal local and production builds still use .next.
  distDir,
  ...(phase===constants.PHASE_PRODUCTION_BUILD&&process.platform==='win32'&&process.env.CHATBOX_WINDOWS_SERIAL_BUILD==='1'
    ?{experimental:{webpackBuildWorker:false,workerThreads:false,cpus:1}}:{}),
  ...(phase===constants.PHASE_PRODUCTION_BUILD||phase===constants.PHASE_DEVELOPMENT_SERVER
    ?{typescript:{tsconfigPath:buildTypeConfig(process.cwd(),distDir)}}:{}),
  async headers() {
    return [{source:"/chatbox-notifications-sw.js",headers:[{key:"Cache-Control",value:"no-cache, no-store, must-revalidate"},{key:"Service-Worker-Allowed",value:"/"}]}];
  }
 };
}
