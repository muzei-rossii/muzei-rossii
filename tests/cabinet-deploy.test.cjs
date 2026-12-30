'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {sha,validateManifest,verifyCI,plan,FILES,COMPAT}=require('../ops/cabinet-deploy.cjs');
const a='a'.repeat(40),b='b'.repeat(40),hash=sha('example'),newHash=sha('changed');
const baseline=Object.fromEntries(FILES.map(f=>[f,hash])),compat=Object.fromEntries(COMPAT.map(f=>[f,hash]));
const manifest=(extra={})=>({format:1,commit:b,previous:a,run:123,backendCompatible:false,files:{...baseline},compatibility:{...compat},...extra});
const ci={id:123,workflow_id:469379519,head_sha:b,head_branch:'main',event:'push',status:'completed',conclusion:'success'};
test('rejects malformed, arbitrary or extra target paths',()=>{
 assert.throws(()=>validateManifest(manifest({commit:'main'})));
 assert.throws(()=>validateManifest(manifest({files:{...baseline,'../../etc/passwd':hash}})));
 assert.throws(()=>validateManifest(manifest({files:{...baseline,'cabinet/app.js':'bad'}})));
 assert.doesNotThrow(()=>validateManifest(manifest()));
});
test('accepts only successful main push CI for the exact commit',()=>{
 verifyCI(ci,manifest());
 for(const wrong of [{conclusion:'failure'},{head_sha:a},{event:'pull_request'},{head_branch:'development'},{workflow_id:123}])assert.throws(()=>verifyCI({...ci,...wrong},manifest()));
});
test('first run verifies existing installation, never overwrites it',()=>{
 assert.deepEqual(plan(manifest({previous:null}),{applied:null},baseline,compat),[]);
 assert.throws(()=>plan(manifest({files:{...baseline,'cabinet/app.js':newHash}}),{applied:null},baseline,compat));
});
test('only consecutive approved updates and no dependency changes for backend',()=>{
 const ui=manifest({files:{...baseline,'cabinet/app.js':newHash}});
 assert.deepEqual(plan(ui,{applied:a},baseline,compat),['cabinet/app.js']);
 assert.throws(()=>plan(ui,{applied:'c'.repeat(40)},baseline,compat));
 const backend=manifest({files:{...baseline,'cabinet/server.cjs':newHash}});
 assert.throws(()=>plan(backend,{applied:a},baseline,compat));
 assert.throws(()=>plan({...backend,backendCompatible:true},{applied:a},baseline,{...compat,'package.json':newHash}));
 assert.deepEqual(plan({...backend,backendCompatible:true},{applied:a},baseline,compat),['cabinet/server.cjs']);
});
