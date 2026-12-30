'use strict';
// A pull-only deployment channel. No deploy credentials or remote shell scripts.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{execFileSync}=require('node:child_process');
const REPO='muzei-rossii/muzei-rossii', ROOT='/opt/ros-muzei/source', STATE='/var/lib/museum-cabinet-deploy', ORIGIN='https://ros-muzei.ru';
const FILES=['cabinet/app.js','cabinet/index.html','cabinet/style.css','cabinet/server.cjs'];
const COMPAT=['package.json','package-lock.json','src/data/validate.ts'];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const isSha=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
function exactHashes(obj,keys){
 if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).length!==keys.length||keys.some(k=>!Object.hasOwn(obj,k)||typeof obj[k]!=='string'||!/^[a-f0-9]{64}$/.test(obj[k])))throw Error('Invalid file digest manifest');
}
function validateManifest(m){
 if(!m||m.format!==1||!isSha(m.commit)||!(m.previous===null||isSha(m.previous))||!Number.isSafeInteger(m.run)||m.run<=0||typeof m.backendCompatible!=='boolean')throw Error('Invalid release manifest');
 exactHashes(m.files,FILES);exactHashes(m.compatibility,COMPAT);return m;
}
function verifyCI(run,m){
 if(!run||run.id!==m.run||run.workflow_id!==469379519||run.head_sha!==m.commit||run.head_branch!=='main'||run.event!=='push'||run.status!=='completed'||run.conclusion!=='success')throw Error('Release does not have successful main CI');
}
function plan(m,state,local,compat){
 const changed=FILES.filter(f=>local[f]!==m.files[f]);
 if(!state.applied){if(changed.length)throw Error('First run must match the installed release; bootstrap will not overwrite live files');return []}
 if(state.applied===m.commit){if(changed.length)throw Error('Installed files have changed outside release channel');return []}
 if(state.applied!==m.previous)throw Error('Release predecessor does not match applied release');
 if(changed.includes('cabinet/server.cjs')){
  if(!m.backendCompatible||COMPAT.some(f=>compat[f]!==m.compatibility[f]))throw Error('Backend dependency or validator changed; manual deployment required');
 }
 return changed;
}
function securePath(p,dir){
 const st=fs.lstatSync(p);if((dir?!st.isDirectory():!st.isFile())||st.uid!==0||(st.mode&0o022))throw Error('Unsafe deployment path: '+p);return st;
}
function atomic(file,bytes,mode=0o644){
 const t=file+'.tmp-'+crypto.randomBytes(8).toString('hex');
 try{fs.writeFileSync(t,bytes,{flag:'wx',mode});fs.chmodSync(t,mode);fs.renameSync(t,file)}finally{if(fs.existsSync(t))fs.unlinkSync(t)}
}
async function download(url,max=2*1024*1024){
 const r=await fetch(url,{headers:{'User-Agent':'museum-cabinet-release/1','Cache-Control':'no-cache','Accept':'*/*'},redirect:'error',signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('HTTP '+r.status+' from '+new URL(url).hostname);
 const chunks=[];let n=0;for await(const c of r.body){n+=c.length;if(n>max)throw Error('Response exceeds size limit');chunks.push(Buffer.from(c))}return Buffer.concat(chunks);
}
const json=async url=>JSON.parse((await download(url)).toString('utf8'));
const run=(file,args)=>execFileSync(file,args,{stdio:'pipe',timeout:120000});
function service(...args){run('/usr/bin/systemctl',args)}
function readState(file){
 if(!fs.existsSync(file))return {applied:null,failed:null,hashes:null};
 securePath(file,false);
 const s=JSON.parse(fs.readFileSync(file,'utf8'));
 if(!s||!(s.applied===null||isSha(s.applied))||!(s.failed===null||isSha(s.failed)))throw Error('Invalid local release state');
 if(s.applied)exactHashes(s.hashes,FILES);return s;
}
async function health(m){
 for(let attempt=0;attempt<15;attempt++){
  try{
   service('is-active','--quiet','museum.service');
   const status=await json(ORIGIN+'/api/status');if(status.museumCabinet!==true)throw Error('Cabinet health check failed');
   for(const f of FILES.filter(x=>x!=='cabinet/server.cjs')){
    const u=f==='cabinet/index.html'?ORIGIN+'/cabinet/':ORIGIN+'/'+f;
    if(sha(await download(u))!==m.files[f])throw Error('Served file does not match release: '+f);
   }
   return;
  }catch(e){if(attempt===14)throw e;await new Promise(r=>setTimeout(r,1500))}
 }
}
async function main(){
 if(process.getuid()!==0)throw Error('Run using the root-owned systemd service');
 for(const d of ['/opt','/opt/ros-muzei',ROOT,path.join(ROOT,'cabinet')])securePath(d,true);
 fs.mkdirSync(STATE,{recursive:true,mode:0o700});securePath(STATE,true);
 const stateFile=path.join(STATE,'state.json'),state=readState(stateFile);
 const save=s=>atomic(stateFile,Buffer.from(JSON.stringify(s,null,2)+'\n'),0o600);
 const local={},old={},modes={};
 for(const f of FILES){const p=path.join(ROOT,f),st=securePath(p,false);old[f]=fs.readFileSync(p);local[f]=sha(old[f]);modes[f]=st.mode&0o777}
 if(state.applied&&FILES.some(f=>local[f]!==state.hashes[f]))throw Error('Installed files differ from recorded release; refusing automatic overwrite');
 const m=validateManifest(await json('https://raw.githubusercontent.com/'+REPO+'/cabinet-release/ops/cabinet-release.json'));
 if(state.failed===m.commit)throw Error('Release previously failed; requires review and a new approved release');
 const compat={};
 for(const f of COMPAT){const p=path.join(ROOT,f);securePath(p,false);compat[f]=sha(fs.readFileSync(p))}
 const changed=plan(m,state,local,compat);
 if(state.applied===m.commit){console.log('Already installed '+m.commit);return}
 verifyCI(await json('https://api.github.com/repos/'+REPO+'/actions/runs/'+m.run),m);
 if(!changed.length){await health(m);save({applied:m.commit,failed:null,hashes:m.files});console.log('Verified installed release '+m.commit);return}
 const staged={};
 for(const f of changed){const data=await download('https://raw.githubusercontent.com/'+REPO+'/'+m.commit+'/'+f);if(sha(data)!==m.files[f])throw Error('Downloaded file checksum mismatch: '+f);staged[f]=data}
 const backup=fs.mkdtempSync(path.join(STATE,'rollback-'));
 for(const f of FILES)fs.writeFileSync(path.join(backup,path.basename(f)),old[f],{mode:0o600,flag:'wx'});
 for(const f of changed.filter(f=>f.endsWith('.js')||f.endsWith('.cjs'))){
  const temp=path.join(backup,'new-'+path.basename(f));fs.writeFileSync(temp,staged[f],{mode:0o600,flag:'wx'});run(process.execPath,['--check',temp]);
 }
 // Existing tested backup service is required; never copy live SQLite by hand.
 service('start','museum-backup.service');
 let stopped=false;
 try{
  service('stop','museum.service');stopped=true;
  for(const f of changed)atomic(path.join(ROOT,f),staged[f],modes[f]);
  service('start','museum.service');await health(m);
  save({applied:m.commit,failed:null,hashes:m.files});
  console.log('Installed '+m.commit+'; rollback files: '+backup);
 }catch(e){
  let rollbackError;
  if(stopped){
   try{service('stop','museum.service');for(const f of FILES)atomic(path.join(ROOT,f),old[f],modes[f]);service('start','museum.service');service('is-active','--quiet','museum.service')}catch(err){rollbackError=err}
  }
  save({...state,failed:m.commit});
  throw Error('Deployment failed: '+e.message+(rollbackError?'; ROLLBACK NEEDS MANUAL REVIEW: '+rollbackError.message:'; previous code restored'));
 }
}
module.exports={sha,validateManifest,verifyCI,plan,FILES,COMPAT};
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1});
