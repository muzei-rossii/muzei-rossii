'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {stagePreview,verifyStaged,decodeFile,blobSHA,FILES}=require('../ops/preview/preview-bundle.cjs');
const SHA='a'.repeat(40),NEW='b'.repeat(40);
function response(file,content='throw Error("must never execute branch source");'){
 const b=Buffer.from(content);return {type:'file',path:file,encoding:'base64',size:b.length,content:b.toString('base64'),sha:blobSHA(b)};
}
const mocked=(branch='cabinet-b')=>async url=>{
 if(url.endsWith('/branches/'+branch))return {commit:{sha:SHA}};
 const m=/\/contents\/(.+)\?ref=([a-f0-9]{40})$/.exec(url);assert.ok(m);assert.equal(m[2],SHA);assert.ok(FILES.includes(m[1]));return response(m[1]);
};
async function temporary(work){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'museum-preview-'));try{return await work(dir)}finally{await fs.rm(dir,{recursive:true,force:true})}}
test('stage only exact allowed source, fixture and manifest without executing branch code',()=>temporary(async dir=>{
 const manifest=await stagePreview('b',SHA,dir,mocked());
 assert.equal(manifest.commit,SHA);assert.equal(manifest.version,'b');assert.equal(Object.keys(manifest.files).length,7);
 const fixture=JSON.parse(await fs.readFile(path.join(dir,'content/catalog.json'),'utf8'));assert.deepEqual(fixture.museums.map(m=>m.id),['preview-demo']);
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'preview-manifest.json'),'utf8')),manifest);
 assert.equal((await fs.stat(path.join(dir,'cabinet/server.cjs'))).mode&0o777,0o600);
 assert.deepEqual((await fs.readdir(dir)).sort(),['cabinet','content','preview-manifest.json','src']);
}));
test('A is pinned to its own branch; reject release and arbitrary version or commit',()=>temporary(async dir=>{
 for(const [v,s] of [['release',SHA],['../b',SHA],['b','main'],['__proto__',SHA]])await assert.rejects(stagePreview(v,s,dir,mocked()),/Unknown preview/);
 assert.equal((await stagePreview('a',SHA,dir,mocked('cabinet-a'))).version,'a');
}));
test('moved branch cannot leave a completed candidate, including movement during download',()=>temporary(async dir=>{
 let heads=0;const base=mocked();await assert.rejects(stagePreview('b',SHA,dir,async url=>url.includes('/branches/')?{commit:{sha:++heads===1?SHA:NEW}}:base(url)),/branch moved/);
 assert.deepEqual(await fs.readdir(dir),[]);
}));
test('reject unexpected type, oversized file, wrong path and corrupted content',()=>{
 const file=FILES[0],r=response(file);
 for(const bad of [{...r,type:'symlink'},{...r,path:'../prod'},{...r,size:600000},{...r,sha:NEW},{...r,content:'invalid!'},response(file,'\0')])assert.throws(()=>decodeFile(bad,file));
 assert.equal(decodeFile(r,file).toString(),'throw Error("must never execute branch source");');
});
test('refuse existing files or loose directory permissions',()=>temporary(async dir=>{
 await fs.chmod(dir,0o755);await assert.rejects(stagePreview('b',SHA,dir,mocked()),/private/);await fs.chmod(dir,0o700);
 await fs.writeFile(path.join(dir,'existing'),'keep');await assert.rejects(stagePreview('b',SHA,dir,mocked()),/empty/);assert.equal(await fs.readFile(path.join(dir,'existing'),'utf8'),'keep');
}));
test('failed file download never creates a complete manifest',()=>temporary(async dir=>{
 const base=mocked();await assert.rejects(stagePreview('b',SHA,dir,async url=>url.includes('/cabinet/style.css')?Promise.reject(Error('download error')):base(url)),/download error/);
 assert.deepEqual(await fs.readdir(dir),[]);
}));

test('verify exact synthetic fixture and files; reject modified, extra and symlink paths',()=>temporary(async dir=>{
 await stagePreview('b',SHA,dir,mocked());assert.equal((await verifyStaged('b',SHA,dir)).commit,SHA);
 await assert.rejects(verifyStaged('a',SHA,dir),/manifest/);
 const rogue=path.join(dir,'extra');await fs.writeFile(rogue,'no');await assert.rejects(verifyStaged('b',SHA,dir),/Unexpected/);await fs.unlink(rogue);
 const file=path.join(dir,'cabinet/app.js');await fs.unlink(file);await fs.symlink('/etc/passwd',file);await assert.rejects(verifyStaged('b',SHA,dir),/Unsafe/);await fs.unlink(file);
 await fs.writeFile(file,'changed',{mode:0o600});await assert.rejects(verifyStaged('b',SHA,dir),/digest/);
}));
test('trusted synthetic data passes the actual cabinet validator',()=>{
 const {fixture}=require('../ops/preview/preview-bundle.cjs');const {isCatalog,isPack}=require('../src/data/validate.ts');const data=fixture();
 assert.ok(isCatalog(JSON.parse(data['content/catalog.json'])));assert.ok(isPack(JSON.parse(data['content/museums/preview-demo/pack.json']),'preview-demo'));
});
