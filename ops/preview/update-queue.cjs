'use strict';
// Trusted, non-root dispatcher. Never run this service from a development checkout.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { randomUUID } = require('node:crypto'), { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const REPO = 'muzei-rossii/muzei-rossii', API = 'https://api.github.com/repos/' + REPO;
const WORKFLOW_ID = 469379519;
const BRANCHES = Object.freeze({release:'cabinet-release',a:'cabinet-a',b:'cabinet-b'});
const HELPERS = '/usr/local/lib/museum-updates';
const sha = value => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
const actorId = value => typeof value === 'string' && /^[a-zA-Z0-9._-]{1,64}$/.test(value);
const versionId = v => typeof v === 'string' && Object.hasOwn(BRANCHES,v);
const pending = s => s === 'queued' || s === 'running';
function validateQueueConfig(c) {
  if (!c || !Array.isArray(c.owners) || !c.owners.length || !Array.isArray(c.developers) || !Array.isArray(c.enabled)) throw Error('Invalid queue configuration');
  const owners = new Set(c.owners), developers = new Set(c.developers), enabled = new Set(c.enabled);
  if ([...owners,...developers].some(x=>!actorId(x)) || [...owners].some(x=>developers.has(x)) || [...enabled].some(v=>!versionId(v))) throw Error('Invalid queue roles or versions');
  return {owners,developers,enabled};
}
function permitted(c, actor, version) {
  return versionId(version) && c.enabled.has(version) && (c.owners.has(actor) || (version === 'b' && c.developers.has(actor)));
}
async function githubJson(url) {
  const response = await fetch(url,{headers:{'User-Agent':'museum-update-queue/1','Accept':'application/vnd.github+json','Cache-Control':'no-cache'},redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok) throw Error('Unable to verify GitHub release');
  let length=0; const chunks=[];
  for await (const chunk of response.body) { length+=chunk.length; if(length>2_000_000) throw Error('GitHub response too large'); chunks.push(Buffer.from(chunk)); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function successful(run, branch, candidate) {
  return run && run.workflow_id===WORKFLOW_ID && run.head_branch===branch && run.head_sha===candidate && run.event==='push' && run.status==='completed' && run.conclusion==='success';
}
async function resolveCandidate(version, get=githubJson) {
  if(!versionId(version)) throw Error('Unknown version');
  const branch=BRANCHES[version], info=await get(API+'/branches/'+branch), candidate=info?.commit?.sha;
  if(!sha(candidate)) throw Error('Invalid branch head');
  if(version==='release') {
    // This does not approve main. Only an already-approved manifest on cabinet-release is allowed.
    const manifest=await get('https://raw.githubusercontent.com/'+REPO+'/'+candidate+'/ops/cabinet-release.json');
    if(manifest?.format!==1 || !sha(manifest.commit) || !Number.isSafeInteger(manifest.run) || manifest.run<=0) throw Error('Invalid approved manifest');
    const run=await get(API+'/actions/runs/'+manifest.run);
    if(run?.id!==manifest.run || !successful(run,'main',manifest.commit)) throw Error('Approved release did not pass main checks');
  } else {
    const data=await get(API+'/actions/workflows/'+WORKFLOW_ID+'/runs?branch='+branch+'&event=push&head_sha='+candidate+'&per_page=20');
    if(!Array.isArray(data?.workflow_runs) || !data.workflow_runs.some(r=>successful(r,branch,candidate))) throw Error('Exact commit has not passed CI');
  }
  return candidate;
}
function trustedFile(file) {
  // Refuse symlinks and writable parents. Helpers must be administrator-installed, not from Git.
  for (let p=file;;p=path.dirname(p)) {
    const st=fs.lstatSync(p); if(st.uid!==0 || st.mode&0o022 || (p===file?!st.isFile():!st.isDirectory())) throw Error('Untrusted deployment helper');
    if(p===path.dirname(p)) break;
  }
}
async function dispatch(version,candidate) {
  if(!versionId(version)||!sha(candidate)) throw Error('Invalid dispatch target');
  const helper=path.join(HELPERS,'update-'+version); trustedFile(helper);
  // Exact commit only. The administrator's helper MUST enforce isolation and verify the SHA again before switching.
  await exec(helper,[candidate],{cwd:'/',env:{PATH:'/usr/bin:/bin',LANG:'C.UTF-8'},timeout:600_000,maxBuffer:64*1024});
}
function fileStore(dir) {
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  const st=fs.lstatSync(dir);
  if(!st.isDirectory() || st.uid!==process.getuid() || st.mode&0o077) throw Error('Insecure queue directory');
  const file=path.join(dir,'state.json');
  return {
    load(){if(!fs.existsSync(file))return {};const s=fs.lstatSync(file);if(!s.isFile()||s.uid!==process.getuid()||s.mode&0o077||s.size>65536)throw Error('Insecure queue state');return JSON.parse(fs.readFileSync(file,'utf8'));},
    save(state){const tmp=path.join(dir,'.state-'+randomUUID());try{const fd=fs.openSync(tmp,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(state));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}fs.renameSync(tmp,file);const dfd=fs.openSync(dir,'r');try{fs.fsyncSync(dfd)}finally{fs.closeSync(dfd)}}finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}}
  };
}
function createQueue(config, {store,resolve=resolveCandidate,run=dispatch,clock=()=>new Date().toISOString()}={}) {
  const jobs=Object.assign(Object.create(null),store.load());let working=false;
  for(const [v,j] of Object.entries(jobs)) {
    if(!versionId(v)||!j||j.version!==v||!actorId(j.actor)||!['queued','running','succeeded','failed','interrupted'].includes(j.state)) throw Error('Invalid saved job');
    if(pending(j.state)) {j.state='interrupted';j.updated=clock();}
  }
  store.save(jobs);
  const view=j=>j?{id:j.id,version:j.version,state:j.state,updated:j.updated,commit:j.commit||null}:null;
  function enqueue(actor,version) {
    if(!permitted(config,actor,version))return {status:403};
    if(Object.values(jobs).some(x=>x.state==='interrupted'))return {status:409,job:view(jobs[version])};
    if(pending(jobs[version]?.state))return {status:202,job:view(jobs[version])};
    const old=jobs[version];const j={id:randomUUID(),actor,version,state:'queued',updated:clock(),commit:null};jobs[version]=j;
    try{store.save(jobs)}catch(e){if(old)jobs[version]=old;else delete jobs[version];throw e;}
    return {status:202,job:view(j)};
  }
  function status(actor,version){return permitted(config,actor,version)?{status:200,job:view(jobs[version])}:{status:403};}
  async function drain(){
    if(working||Object.values(jobs).some(x=>x.state==='interrupted'))return;working=true;
    try {
      for(;;){const j=Object.values(jobs).find(x=>x.state==='queued');if(!j)break;
        // Independent permission check, including after any configuration change/restart.
        j.state='running';j.updated=clock();store.save(jobs);
        let dispatched=false;
        try{if(!permitted(config,j.actor,j.version))throw Error('Access revoked');j.commit=await resolve(j.version);if(!sha(j.commit))throw Error('Invalid resolved commit');store.save(jobs);dispatched=true;await run(j.version,j.commit);j.state='succeeded';}
        catch(e){j.state=dispatched&&e?.safe!==true?'interrupted':'failed';}
        j.updated=clock();store.save(jobs);
        if(j.state==='interrupted')break;
      }
    }finally{working=false;}
  }
  return {enqueue,status,drain};
}
async function body(req) {
  if(req.headers['content-type']!=='application/json') throw Error('Expected JSON');
  let size=0;const chunks=[];
  for await(const part of req){size+=part.length;if(size>1024)throw Error('Request too large');chunks.push(part);}
  const input=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(!input||Object.keys(input).length!==2||!actorId(input.actor)||!versionId(input.version)) throw Error('Invalid request');
  return input;
}
function handler(queue){return async(req,res)=>{
  const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
  if(req.method!=='POST'||!['/queue','/status'].includes(req.url))return reply(404,{});
  let input;try{input=await body(req)}catch{return reply(400,{})}
  try{const result=req.url==='/queue'?queue.enqueue(input.actor,input.version):queue.status(input.actor,input.version);reply(result.status,{job:result.job||null});if(req.url==='/queue'&&result.status===202)queue.drain().catch(()=>console.error('Queue state write failed; investigate before retrying'));}catch{return reply(503,{})}
};}
if(require.main===module){
  if(process.getuid()===0)throw Error('Queue must run under a dedicated non-root account');
  process.umask(0o007);
  const configFile='/etc/museum-updates/config.json';trustedFile(configFile);
  const config=validateQueueConfig(JSON.parse(fs.readFileSync(configFile,'utf8')));
  for(const v of config.enabled)trustedFile(path.join(HELPERS,'update-'+v));
  const queue=createQueue(config,{store:fileStore('/var/lib/museum-updates')});
  http.createServer({requestTimeout:5000,headersTimeout:3000},handler(queue)).listen('/run/museum-updates/queue.sock');
}
module.exports={validateQueueConfig,permitted,resolveCandidate,createQueue,handler,fileStore};

