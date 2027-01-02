'use strict';
const test=require('node:test'), assert=require('node:assert/strict'),http=require('node:http');
const {validateConfig,createHandler,page}=require('../ops/preview/version-portal.cjs');
const config=()=>validateConfig({origin:'https://dev.example.test',owners:['roman'],developers:['friend'],updateSocket:'/run/museum-updates/queue.sock',versions:{release:{ownerUrl:'https://main.example.test/cabinet/',developerUrl:'https://demo.example.test/cabinet/',updateEnabled:true},a:{ownerUrl:'https://a.example.test/cabinet/',developerUrl:'https://a-view.example.test/cabinet/',updateEnabled:true},b:{ownerUrl:'https://b.example.test/cabinet/',developerUrl:'https://b.example.test/cabinet/',updateEnabled:true}}});
test('owner sees all update forms, developer only B and never production link',()=>{
 const c=config();assert.equal((page(c,'owner').match(/<form /g)||[]).length,3);const p=page(c,'developer');assert.equal((p.match(/<form /g)||[]).length,1);assert.match(p,/\/update\/b/);assert.doesNotMatch(p,/main\.example/);assert.match(p,/demo\.example/);assert.match(p,/a-view\.example/);assert.doesNotMatch(p,/https:\/\/a\.example/);
});
test('rejects shared origins between versions and same live and demo origin',()=>{
 assert.throws(()=>validateConfig({origin:'https://dev.example.test',owners:['roman'],developers:['friend'],versions:{release:{ownerUrl:'https://same.example.test',developerUrl:'https://same.example.test'}}}));
 assert.throws(()=>validateConfig({origin:'https://dev.example.test',owners:['roman'],developers:['friend'],versions:{a:{ownerUrl:'https://same.example.test'},b:{ownerUrl:'https://same.example.test'}}}));
});
test('server ACL, origin check and enqueue',async()=>{
 const queued=[];const s=http.createServer(createHandler(config(),async(...args)=>queued.push(args)));
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+s.address().port;
 const call=(path,user,origin='https://dev.example.test')=>fetch(base+path,{method:path==='/'?'GET':'POST',headers:{'x-museum-user':user,origin}});
 try {assert.equal((await call('/','unknown')).status,403);assert.equal((await call('/update/a','friend')).status,403);assert.equal((await call('/update/release','friend')).status,403);assert.equal((await call('/update/b','friend','https://bad.example')).status,403);assert.equal((await call('/update/b','friend')).status,202);assert.equal((await call('/update/a','roman')).status,202);assert.equal((await call('/update/release','roman')).status,202);assert.deepEqual(queued.map(q=>q.slice(1)),[['b','friend'],['a','roman'],['release','roman']]);}
 finally {await new Promise(resolve=>s.close(resolve));}
});

test('refuses editable A as a developer mirror and incomplete update configuration',()=>{
  const base={origin:'https://dev.example.test',owners:['roman'],developers:['friend'],versions:{}};
  assert.throws(()=>validateConfig({...base,versions:{a:{ownerUrl:'https://a.example.test',developerUrl:'https://a.example.test'}}}));
  assert.throws(()=>validateConfig({...base,versions:{b:{updateEnabled:true}}}));
  assert.throws(()=>validateConfig({...base,updateSocket:'/run/../tmp/queue.sock'}));
  const c=validateConfig(base);assert.doesNotMatch(page(c,'owner'),/<form /);
});
test('queue failure is not reported as a successful update',async()=>{
 const s=http.createServer(createHandler(config(),async()=>{throw Error('queue unavailable')}));
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 try{const r=await fetch('http://127.0.0.1:'+s.address().port+'/update/b',{method:'POST',headers:{'x-museum-user':'friend',origin:'https://dev.example.test'}});
 assert.equal(r.status,503);assert.match(await r.text(),/Подтверждение очереди не получено/)}
 finally{await new Promise(resolve=>s.close(resolve));}
});

test('status labels are fetched only for versions the authenticated user may update',async()=>{
 const seen=[],s=http.createServer(createHandler(config(),async()=>{},async(socket,id,actor)=>{seen.push([id,actor]);return {version:id,state:'running',commit:'a'.repeat(40)}}));
 await new Promise(resolve=>s.listen(0,'127.0.0.1',resolve));
 try{const res=await fetch('http://127.0.0.1:'+s.address().port+'/',{headers:{'x-museum-user':'friend'}});const html=await res.text();assert.deepEqual(seen,[['b','friend']]);assert.match(html,/Проверяем и обновляем/);assert.match(html,/<button disabled>Обновить сайт/);assert.doesNotMatch(html,/\/update\/release/)}finally{await new Promise(resolve=>s.close(resolve))}
});
