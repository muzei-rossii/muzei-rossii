const test=require('node:test');const assert=require('node:assert/strict');
const {recommend,startThread}=require('../src/lib/thread.ts');
const pack=require('../content/museums/tv/pack.json');
test('route uses theme, excludes visited and skipped, prefers same hall',()=>{
 const t=startThread('Изобретения','101');
 const list=recommend(pack,t);
 assert.equal(list[0].id,'102');
 assert.ok(list.every(e=>e.id!=='101'&&e.tags.includes(t.interest)));
 assert.notEqual(recommend(pack,{...t,skipped:['102']})[0].id,'102');
});
