'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
// Generated Next types contain paths relative to their original output directory.
// A promoted build must never become an input to the next staged build.
module.exports=function buildTypeConfig(projectRoot,distDir){
  const root=fs.realpathSync(projectRoot),relative=distDir.replace(/\\/g,'/');
  if(!/^\.next(?:[-a-zA-Z0-9]*)?$/.test(relative)&&!/^\.chatbox-ops\/tmp\/[a-zA-Z0-9_/-]+$/.test(relative))throw Error('Unsupported private build directory.');
  const output=path.resolve(root,relative),ops=path.join(root,'.chatbox-ops');
  if(!output.startsWith(root+path.sep)||relative.split('/').includes('..'))throw Error('Build output must stay inside the project.');
  let outputStat;try{outputStat=fs.lstatSync(output);}catch(error){if(error.code!=='ENOENT')throw error;}
  if(outputStat&&(!outputStat.isDirectory()||outputStat.isSymbolicLink()))throw Error('Refusing linked build output.');
  const parent=relative.startsWith('.chatbox-ops/tmp/')?path.dirname(output):path.join(ops,'tmp');
  let current=root;
  for(const part of path.relative(root,parent).split(path.sep)){
    current=path.join(current,part);
    let stat;try{stat=fs.lstatSync(current);}catch(error){if(error.code!=='ENOENT')throw error;}
    if(stat&&(!stat.isDirectory()||stat.isSymbolicLink()))throw Error('Refusing linked build operations path: '+current);
    if(!stat)fs.mkdirSync(current,{mode:0o700});
    fs.chmodSync(current,0o700);
  }
  const key=crypto.createHash('sha256').update(relative).digest('hex').slice(0,16);
  const file=path.join(parent,'typescript-'+key+'.json');
  let fileStat;try{fileStat=fs.lstatSync(file);}catch(error){if(error.code!=='ENOENT')throw error;}
  if(fileStat&&(!fileStat.isFile()||fileStat.isSymbolicLink()))throw Error('Refusing linked TypeScript build configuration.');
  const source=['*.ts','*.tsx',...['app','lib','components','hooks','pages','src','types'].flatMap(dir=>[dir+'/**/*.ts',dir+'/**/*.tsx'])];
  const slash=value=>value.split(path.sep).join('/');
  const config={extends:slash(path.join(root,'tsconfig.json')),compilerOptions:{tsBuildInfoFile:slash(path.join(parent,'typescript-'+key+'.tsbuildinfo'))},
    include:[...source.map(glob=>slash(path.join(root,glob))),slash(path.join(output,'types/**/*.ts'))],
    exclude:['node_modules','public','data'].map(dir=>slash(path.join(root,dir)))};
  fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n',{mode:0o600});fs.chmodSync(file,0o600);
  return path.relative(root,file).split(path.sep).join('/');
};
