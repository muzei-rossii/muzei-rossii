'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {validateQueueConfig,createQueue,resolveCandidate,handler,fileStore}=require('../ops/preview/update-queue.cjs');
const SHA='a'.repeat(40),NEW='b'.repeat(40),cfg=()=>validateQueueConfig({owners:['roman'],developers:['friend'],enabled:['release','a','b']});
const memory=(initial={})=>{let data=structuredClone(initial);return {load:()=>structuredClone(data),save:d=>{data=structuredClone(d)}}};
const pass=(branch,commit=SHA)=>({id:42,workflow_id:469379519,head_branch:branch,head_sha:commit,event:'push',status:'completed',conclusion:'success'});
test('deny unknown actors and restrict friend to B independently of portal',()=>{
 const q=createQueue(cfg(),{store:memory()});
 for(const actor of ['friend','unknown'])for(const v of ['release','a'])assert.equal(q.enqueue(actor,v).status,403);
 assert.equal(q.enqueue('unknown','b').status,403);assert.equal(q.status('friend','a').status,403);assert.equal(q.enqueue('friend','b').status,202);
 assert.equal(q.enqueue('roman','release').status,202);assert.equal(q.enqueue('roman','a').status,202);assert.equal(q.enqueue('roman','__proto__').status,403);
 const disabled=createQueue(validateQueueConfig({owners:['roman'],developers:['friend'],enabled:[]}),{store:memory()});assert.equal(disabled.enqueue('roman','a').status,403);
});
test('duplicate submissions share one job and deployments are serialized',async()=>{
 const calls=[];let release;const delay=new Promise(r=>release=r);
 const q=createQueue(cfg(),{store:memory(),resolve:async()=>SHA,run:async(v,s)=>{calls.push([v,s]);if(v==='b')await delay}});
 const first=q.enqueue('friend','b').job;const work=q.drain();await new Promise(r=>setImmediate(r));
 assert.equal(q.status('friend','b').job.state,'running');assert.equal(q.enqueue('roman','b').job.id,first.id);q.enqueue('roman','a');await q.drain();assert.deepEqual(calls,[['b',SHA]]);
 release();await work;assert.deepEqual(calls,[['b',SHA],['a',SHA]]);assert.equal(q.status('friend','b').job.state,'succeeded');assert.equal(q.status('roman','a').job.state,'succeeded');
});
test('failed checks never call deployment and failed helper is not success',async()=>{
 let calls=0;const q=createQueue(cfg(),{store:memory(),resolve:async v=>{if(v==='a')throw Error('CI');return SHA},run:async()=>{calls++;throw Error('health')}});
 q.enqueue('roman','a');q.enqueue('friend','b');await q.drain();assert.equal(calls,1);assert.equal(q.status('roman','a').job.state,'failed');assert.equal(q.status('friend','b').job.state,'interrupted');assert.equal(q.enqueue('roman','a').status,409);
});
test('restart marks unfinished work interrupted rather than silently rerunning',async()=>{
 const store=memory(),q=createQueue(cfg(),{store});const first=q.enqueue('friend','b').job;
 let calls=0;const after=createQueue(cfg(),{store,resolve:async()=>SHA,run:async()=>{calls++}});await after.drain();
 assert.equal(after.status('friend','b').job.state,'interrupted');assert.equal(calls,0);assert.equal(after.enqueue('friend','b').status,409);assert.equal(after.status('friend','b').job.id,first.id);
});
test('requires successful push checks for the exact branch head; stable verifies manifest and main',async()=>{
 const check=(v,run)=>resolveCandidate(v,async url=>url.includes('/branches/')?{commit:{sha:SHA}}:{workflow_runs:[run]});
 assert.equal(await check('b',pass('cabinet-b')),SHA);await assert.rejects(check('b',pass('cabinet-b',NEW)));await assert.rejects(check('b',pass('main')));await assert.rejects(check('b',{...pass('cabinet-b'),event:'pull_request'}));await assert.rejects(check('b',{...pass('cabinet-b'),conclusion:'failure'}));
 const release=async good=>resolveCandidate('release',async url=>url.includes('/branches/')?{commit:{sha:SHA}}:url.includes('raw.githubusercontent.com')?{format:1,commit:NEW,run:42}:pass(good?'main':'cabinet-b',NEW));
 assert.equal(await release(true),SHA);await assert.rejects(release(false));
});
test('HTTP denies arbitrary paths, command parameters and unauthorized status; accepts B',async()=>{
 const queue=createQueue(cfg(),{store:memory(),resolve:async()=>SHA,run:async()=>{}});
 const server=http.createServer(handler(queue));await new Promise(r=>server.listen(0,'127.0.0.1',r));const port=server.address().port;
 const call=(url,data)=>new Promise((resolve,reject)=>{const payload=JSON.stringify(data);const req=http.request({hostname:'127.0.0.1',port,path:url,method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}},res=>{const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>resolve({code:res.statusCode,body:JSON.parse(Buffer.concat(chunks))}))});req.on('error',reject);req.end(payload)});
 try{assert.equal((await call('/queue',{actor:'friend',version:'release'})).code,403);assert.equal((await call('/queue',{actor:'friend',version:'b',command:'ignored'})).code,400);assert.equal((await call('/shell',{actor:'roman',version:'a'})).code,404);assert.equal((await call('/queue',{actor:'friend',version:'b'})).code,202);assert.equal((await call('/status',{actor:'friend',version:'a'})).code,403);assert.equal((await call('/status',{actor:'friend',version:'b'})).code,200);}
 finally{await new Promise(r=>server.close(r))}
});
test('file state retained privately',()=>{const temp=fs.mkdtempSync(path.join(os.tmpdir(),'queue-state-'));try{const store=fileStore(temp),q=createQueue(cfg(),{store});q.enqueue('friend','b');assert.equal(fs.statSync(path.join(temp,'state.json')).mode&0o777,0o600);assert.equal(store.load().b.state,'queued')}finally{fs.rmSync(temp,{recursive:true,force:true})}});


test('safe verified rollback permits retry while uncertain deployment freezes the queue',async()=>{const store=memory();const q=createQueue(cfg(),{store,resolve:async()=>SHA,run:async()=>{throw Object.assign(Error('rollback confirmed'),{safe:true})}});q.enqueue('friend','b');await q.drain();assert.equal(q.status('friend','b').job.state,'failed');assert.equal(q.enqueue('friend','b').status,202);});
