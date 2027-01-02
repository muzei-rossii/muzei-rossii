'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{report}=require('../ops/preview/preflight.cjs');const M=1024*1024;
const ok={memAvailable:600*M,totalMem:1024*M,diskAvailable:4096*M,systemd:true,nodeMajor:24,root:true,dependsTrusted:true};
test('preflight refuses missing isolation prerequisites and unavailable resources',()=>{assert.equal(report(ok).onePilotEligible,true);for(const patch of [{memAvailable:100*M},{diskAvailable:100*M},{systemd:false},{root:false},{dependsTrusted:false},{nodeMajor:22}])assert.equal(report({...ok,...patch}).onePilotEligible,false)});
test('one pilot does not imply enough space and RAM for two',()=>{const r=report({...ok,memAvailable:300*M,diskAvailable:2000*M});assert.equal(r.onePilotEligible,true);assert.equal(r.twoPilotsResourceEligible,false)});
