const test = require('node:test');
const assert = require('node:assert/strict');
const {restoreState} = require('../src/lib/restore-state.ts');
const defaults = {shareStatistics:false,useLocation:false,theme:'dark',level:'long',seen:[],journal:[],favorites:[],threads:{},notes:{}};
test('Old profile keeps readable fields, malformed settings do not enable permissions',()=>{
 const favorite={museumId:'tv',key:'tv/101',title:'Диск',exhibitId:'101'};
 const state=restoreState(JSON.stringify({theme:'light',level:'unknown',shareStatistics:'true',useLocation:1,
   favorites:[null,favorite],seen:null,threads:{tv:{visited:null}},journal:[false],notes:{keep:'тест',bad:5}}),defaults);
 assert.equal(state.theme,'light');
 assert.equal(state.level,'long');
 assert.equal(state.shareStatistics,false);
 assert.equal(state.useLocation,false);
 assert.deepEqual(state.favorites,[favorite]);
 assert.deepEqual(state.seen,[]);
 assert.deepEqual(state.journal,[]);
 assert.deepEqual(state.threads,{});
 assert.deepEqual(state.notes,{keep:'тест'});
});
test('Valid route, audio and thread survive restart',()=>{
 const data={...defaults,progress:{tv:{tourId:'overview',index:0,title:'Тур',updated:1}},
 audioPlace:{file:'101',seconds:0},threads:{tv:{interest:'Тема',visited:['101'],current:'101',updated:1,skipped:[]}}};
 const state=restoreState(JSON.stringify(data),defaults);
 for(const key of Object.keys(data)) assert.deepEqual(state[key],data[key]);
});
test('An unreadable profile signals temporary mode',()=>{
 for(const bad of ['{','null','false','[]'])assert.throws(()=>restoreState(bad,defaults));
});
