'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {rollout,fileJournal}=require('../ops/preview/rollout.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const OLD='a'.repeat(40),NEW='b'.repeat(40),OTHER='c'.repeat(40),id='00000000-0000-4000-8000-000000000001';
function fixture(){
 const active={a:{version:'a',commit:OLD,generation:id},b:{version:'b',commit:OLD,generation:id}},journal={},calls=[];
 const adapter={withLock:async(v,fn)=>fn(),current:async v=>active[v],head:async()=>NEW,prepare:async(v,c,g)=>({version:v,commit:c,generation:g}),verifyIsolation:async()=>true,probe:async()=>true,activate:async(v,next,expected)=>{assert.deepEqual(active[v],expected);calls.push(v);active[v]=next;}};
 const store={withLock:async(v,fn)=>fn(),load:v=>journal[v],save:(v,x)=>{journal[v]=structuredClone(x)}};
 return {adapter,store,active,journal,calls};
}
test('switch B only after health and isolation, preserve previous generation and A',async()=>{const f=fixture(),old=structuredClone(f.active);const r=await rollout('b',NEW,f);assert.equal(r.installed.commit,NEW);assert.deepEqual(r.previous,old.b);assert.deepEqual(f.active.a,old.a);assert.deepEqual(f.calls,['b']);assert.equal(f.journal.b.phase,'succeeded')});
test('refuse release and unsafe commit before adapter is touched',async()=>{const f=fixture();await assert.rejects(rollout('release',NEW,f));await assert.rejects(rollout('b','main',f));assert.deepEqual(f.calls,[])});
test('failed isolation or moved branch leaves live version intact',async()=>{for(const failure of ['isolation','branch']){const f=fixture();if(failure==='isolation')f.adapter.verifyIsolation=async()=>false;else f.adapter.head=async()=>OTHER;await assert.rejects(rollout('b',NEW,f),e=>e.safe===true);assert.equal(f.active.b.commit,OLD);assert.deepEqual(f.calls,[]);assert.equal(f.journal.b.phase,'rolled-back')}});
test('activation partially succeeds and throws; restore and confirm previous generation',async()=>{const f=fixture(),activate=f.adapter.activate;f.adapter.activate=async(v,n,p)=>{await activate(v,n,p);if(n?.commit===NEW)throw Error('route write failed')};await assert.rejects(rollout('b',NEW,f),e=>e.safe===true);assert.equal(f.active.b.commit,OLD);assert.deepEqual(f.calls,['b','b']);assert.equal(f.journal.b.phase,'rolled-back')});
test('post-switch failure restores previous generation; failed rollback freezes subsequent attempts',async()=>{const f=fixture();f.adapter.probe=async(v,r)=>r.commit!==NEW||f.active[v].commit!==NEW;
 await assert.rejects(rollout('a',NEW,f),e=>e.safe===true);assert.equal(f.active.a.commit,OLD);
 const g=fixture(),activate=g.adapter.activate;g.adapter.probe=async(v,r)=>r.commit!==NEW||g.active[v].commit!==NEW;g.adapter.activate=async(v,n,p)=>{if(n?.commit===OLD)throw Error('rollback inaccessible');await activate(v,n,p)};
 await assert.rejects(rollout('b',NEW,g),e=>e.safe===false);assert.equal(g.journal.b.phase,'recovery-required');await assert.rejects(rollout('b',NEW,g),/administrator recovery/)});
test('crash journal blocks reactivation; successful no-op verifies current generation',async()=>{const f=fixture();f.journal.b={phase:'switching'};await assert.rejects(rollout('b',NEW,f),/Unfinished/);assert.deepEqual(f.calls,[]);assert.equal((await rollout('a',OLD,f)).status,'unchanged')});
test('initial install failure restores no route',async()=>{const f=fixture();f.active.b=null;f.adapter.probe=async(v,r)=>f.active[v]===null;await assert.rejects(rollout('b',NEW,f),e=>e.safe===true);assert.equal(f.active.b,null)});

test('private durable journal retains phase and refuses a concurrent or stale lock',async()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'museum-rollout-'));try{const j=fileJournal(dir);await j.withLock('b',async()=>{j.save('b',{format:1,version:'b',phase:'switching'});assert.equal(j.load('b').phase,'switching');await assert.rejects(j.withLock('b',async()=>{}));assert.equal(j.load('a'),null)});assert.equal(fileJournal(dir).load('b').phase,'switching');assert.equal(fs.statSync(path.join(dir,'b.json')).mode&0o777,0o600);fs.mkdirSync(path.join(dir,'b.lock'));await assert.rejects(j.withLock('b',async()=>{}));}finally{fs.rmSync(dir,{recursive:true,force:true})}});
