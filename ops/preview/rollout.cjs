'use strict';
// Trusted deployment coordinator. Does not execute branch code. The adapter is
// administrator-installed and must provide isolated generation runtimes and a
// version-specific compare-and-swap route. Not an installable host executor.
const {randomUUID}=require('node:crypto');
const fs=require('node:fs'),path=require('node:path');
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
const versionOK=v=>v==='a'||v==='b';
const generationOK=s=>typeof s==='string'&&/^[a-f0-9-]{36}$/.test(s);
const exact=(a,b)=>a===null&&b===null||!!a&&!!b&&a.version===b.version&&a.commit===b.commit&&a.generation===b.generation;
function receipt(v,x,expected){
 if(!x||x.version!==v||!sha(x.commit)||!generationOK(x.generation)||(expected&&x.commit!==expected))throw Error('Invalid generation receipt');
 return {version:v,commit:x.commit,generation:x.generation};
}
class RolloutError extends Error{constructor(message,safe){super(message);this.name='RolloutError';this.safe=safe}}
const unfinished=new Set(['preparing','staged','switching','rolling-back','recovery-required']);
// store.load/save must be durable and store.withLock must be exclusive per
// version (including between processes). The previous generation is not
// mutated/deleted by prepare, activate, probe, or cleanup.
async function rollout(version,commit,{adapter,store}){
 if(!versionOK(version)||!sha(commit))throw Error('Only exact A/B preview candidates are accepted');
 return store.withLock(version,async()=>{
  const saved=store.load(version);
  if(saved&&unfinished.has(saved.phase))throw new RolloutError('Unfinished rollout requires administrator recovery',false);
  let previous=null,next=null,attempted=false;
  const generation=randomUUID();
  const record=phase=>store.save(version,{format:1,version,commit,generation,previous,next,phase});
  const current=async()=>{const r=await adapter.current(version);return r===null?null:receipt(version,r)};
  const verify=async r=>{if(r!==null&&await adapter.probe(version,r)!==true)throw Error('Health check not confirmed')};
  try{
   previous=await current();
   if(previous?.commit===commit){await verify(previous);return {status:'unchanged',installed:previous};}
   await verify(previous);record('preparing');
   next=receipt(version,await adapter.prepare(version,commit,generation),commit);
   if(next.generation!==generation||(previous&&next.generation===previous.generation))throw Error('Generation identity mismatch');
   if(await adapter.verifyIsolation(version,next,previous)!==true)throw Error('Isolation not confirmed');
   await verify(next);record('staged');
   // Recheck the protected branch immediately before changing the route.
   if(await adapter.head(version)!==commit)throw Error('Branch changed before activation');
   if(!exact(await current(),previous))throw Error('Active route changed before activation');
   record('switching');attempted=true;
   await adapter.activate(version,next,previous);
   if(!exact(await current(),next))throw Error('Active generation does not match candidate');
   await verify(next);
   record('succeeded');return {status:'succeeded',installed:next,previous};
  }catch(error){
   try{
    const active=await current();
    if(attempted){
     record('rolling-back');
     if(exact(active,next))await adapter.activate(version,previous,next);
     else if(!exact(active,previous))throw Error('Active generation is unknown');
    }else if(!exact(active,previous))throw Error('Active generation changed unexpectedly');
    if(!exact(await current(),previous))throw Error('Rollback route not confirmed');
    await verify(previous);
    // Do not delete the candidate here: stale requests or diagnostics may still
    // require it; the administrator's bounded retention policy handles it.
    record('rolled-back');
   }catch{try{record('recovery-required')}catch{}throw new RolloutError('Rollout state unknown; administrator recovery required',false)}
   throw new RolloutError('Candidate rejected; previous version confirmed',true);
  }
 });
}
// Install the journal directory under an administrator-controlled parent. A
// retained lock after a crash is deliberately not auto-removed.
function fileJournal(dir){
 if(!path.isAbsolute(dir)||path.normalize(dir)!==dir)throw Error('Invalid journal directory');
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const trusted=p=>{const s=fs.lstatSync(p);if(s.uid!==process.getuid()||(s.mode&0o077))throw Error('Unsafe rollout journal');return s};
 if(!trusted(dir).isDirectory())throw Error('Unsafe rollout journal');
 const file=(v,ext)=>{if(!versionOK(v))throw Error('Unknown preview version');return path.join(dir,v+ext)};
 const syncDir=()=>{const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd)}finally{fs.closeSync(fd)}};
 return {
  load(v){const f=file(v,'.json');let st;try{st=trusted(f)}catch(e){if(e.code==='ENOENT')return null;throw e;}if(!st.isFile()||st.nlink!==1||st.size>65536)throw Error('Unsafe rollout record');const data=JSON.parse(fs.readFileSync(f,'utf8'));if(data.version!==v||data.format!==1||!['preparing','staged','switching','rolling-back','recovery-required','succeeded','rolled-back'].includes(data.phase))throw Error('Invalid rollout record');return data;},
  save(v,data){if(data.version!==v||data.format!==1)throw Error('Invalid rollout record');const tmp=file(v,'.'+randomUUID());try{const fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(data));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(tmp,file(v,'.json'));syncDir()}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp)}},
  async withLock(v,work){const lock=file(v,'.lock');fs.mkdirSync(lock,{mode:0o700});try{syncDir();return await work()}finally{fs.rmdirSync(lock);syncDir()}}
 };
}
module.exports={rollout,RolloutError,fileJournal};
