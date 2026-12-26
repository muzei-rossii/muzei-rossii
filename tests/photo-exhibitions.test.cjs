const test=require('node:test'),assert=require('node:assert/strict');
const {searchPhotoObjects,fromPixels,fromBlurhash,visualDistance,visualMatches}=require('../src/lib/photo-match.ts');
const {exhibitionStatus,dateKey,exhibitionDates}=require('../src/lib/exhibitions.ts');
const {startThread,hasActiveThread,recommendations}=require('../src/lib/thread.ts');
const {isPack,isCatalog}=require('../src/data/validate.ts');
const pack=require('../content/museums/tv/pack.json'),catalog=require('../content/catalog.json');
test('photo description returns few matching physical objects with no number requirement',()=>{
 const results=searchPhotoObjects(pack.exhibits,'телевизор');
 assert.ok(results.length>0&&results.length<=4);
 assert.ok(results.every(e=>e.visitKind==='object'&&e.available!==false));
 assert.ok(results.some(e=>e.title.toLowerCase().includes('телевизор')));
 assert.deepEqual(searchPhotoObjects(pack.exhibits,'античная керамика'),[]);
 assert.deepEqual(searchPhotoObjects(pack.exhibits,''),[]);
});
test('visual matching only suggests close images, deduplicates exhibit and limits results',()=>{
 const pixels=rgba=>new Uint8Array(Array.from({length:64},()=>rgba).flat());
 const red=fromPixels(pixels([255,0,0,255]),8,8),blue=fromPixels(pixels([0,0,255,255]),8,8);
 assert.equal(visualDistance(red,red),0);
 assert.ok(visualDistance(red,blue)>.085);
 assert.deepEqual(visualMatches(red,[{id:'a',signature:red},{id:'a',signature:red},{id:'b',signature:blue}]),['a']);
 const zero=fromBlurhash('L00000'+'00'.repeat(11));assert.equal(zero.length,36);
 assert.throws(()=>fromBlurhash('bad'));
});
test('unidentified photo may start a valid theme without falsely identifying an object',()=>{
 const t=startThread('Изобретения');
 assert.equal(t.current,undefined);assert.deepEqual(t.visited,[]);assert.ok(hasActiveThread(pack,t));
 assert.ok(recommendations(pack,t).every(r=>r.exhibit.visitKind==='object'));
 assert.equal(hasActiveThread(pack,startThread('Неизвестный интерес')),false);
});
test('exhibition dates inclusive, permanent distinguished, unknown preserved',()=>{
 const item={id:'a',title:'Тест',from:'24.12.2026',to:'25.12.2026'};
 assert.equal(exhibitionStatus(item,20261225),'current');
 assert.equal(exhibitionStatus(item,20261223),'upcoming');
 assert.equal(exhibitionStatus(item,20261226),'past');
 assert.equal(exhibitionStatus({...item,kind:'permanent'},20261226),'permanent');
 assert.equal(exhibitionStatus({id:'b',title:'Тест'},20261225),'unknown');
 assert.equal(exhibitionDates(item),'24.12.2026 - 25.12.2026');
 assert.equal(dateKey('31.02.2026'),undefined);
 const p=structuredClone(pack);p.exhibitions=[{...item,kind:'temporary',location:'Зал 1',price:'100 руб.'}];assert.ok(isPack(p,p.museum.id));
 p.exhibitions[0].to='01.01.2026';assert.equal(isPack(p,p.museum.id),false);
 const c=structuredClone(catalog);c.museums[0].exhibitions=[{id:'perm',title:'Тест',kind:'permanent'}];assert.ok(isCatalog(c));
});
