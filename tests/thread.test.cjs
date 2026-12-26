const test=require('node:test');const assert=require('node:assert/strict');
const {recommendations,recommend,startThread,changeInterest,visit,skip,finish,matchInterest,interests}=require('../src/lib/thread.ts');
const pack=require('../content/museums/tv/pack.json');
test('only physical catalog objects, no landmarks, no story entries or undefined scope',()=>{
 const t=startThread('Изобретения','105');
 const list=recommend(pack,t);
 assert.equal(list[0].id,'111');
 assert.ok(list.every(e=>e.id!=='105'&&e.visitKind==='object'));
 assert.ok(['103','104','107','110','102','108'].every(id=>!list.some(e=>e.id===id)));
 for(const theme of interests(pack))assert.ok(recommend(pack,startThread(theme)).every(e=>e.visitKind==='object'));
 const unknown=structuredClone(pack);delete unknown.exhibits.find(e=>e.id==='111').visitKind;
 assert.ok(recommend(unknown,t).every(e=>e.id!=='111'));
});
test('explicit graph has reasons; excludes already viewed and unavailable',()=>{
 const t=startThread('Изобретения','101');
 const opts=recommendations(pack,t,{seen:['105'],favorites:['112']});
 assert.ok(opts.length>0);assert.ok(opts.every(r=>r.reason&&r.exhibit.id!=='105'&&r.exhibit.id!=='101'));
 assert.equal(opts[0].exhibit.id,'112');
 const disabled=structuredClone(pack);disabled.exhibits.find(e=>e.id==='112').available=false;
 assert.ok(recommendations(disabled,t,{seen:['105']}).every(r=>r.exhibit.id!=='112'));
});
test('switch theme keeps path and prevents cycles; finish stops; skip is idempotent',()=>{
 let t=startThread('Изобретения','105');const next=recommendations(pack,t)[0];t=visit(t,next);
 assert.equal(t.current,next.exhibit.id);assert.equal(t.steps.length,2);assert.equal(visit(t,next),t);
 const changed=changeInterest(t,'За кадром');assert.deepEqual(changed.visited,t.visited);
 assert.ok(recommendations(pack,changed).every(r=>!t.visited.includes(r.exhibit.id)));
 const skipped=skip(skip(changed,'112'),'112');assert.deepEqual(skipped.skipped,['112']);assert.deepEqual(recommendations(pack,finish(skipped)),[]);
});
test('local guide can interpret a simple interest, never invents a theme',()=>{
 const themes=interests(pack);assert.equal(matchInterest('Как это работает?',themes),'Изобретения');assert.equal(matchInterest('Про студийную съёмку',themes),'За кадром');assert.equal(matchInterest('Античная керамика',themes),undefined);
});
