'use strict';
// Trusted staging only. Never executes, installs dependencies from, or deploys branch code.
const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const REPO='muzei-rossii/muzei-rossii';
const API='https://api.github.com/repos/'+REPO;
const FILES=Object.freeze(['cabinet/index.html','cabinet/app.js','cabinet/style.css','cabinet/server.cjs','src/data/validate.ts']);
const BRANCH=Object.freeze({a:'cabinet-a',b:'cabinet-b'});
const MAX=512*1024;
const isSHA=x=>typeof x==='string'&&/^[0-9a-f]{40}$/.test(x);
const digest=(bytes,algorithm='sha256')=>crypto.createHash(algorithm).update(bytes).digest('hex');
const blobSHA=bytes=>digest(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes]),'sha1');
const fixture=()=>{
 const museum={id:'preview-demo',name:'Демонстрационный музей',city:'Москва',address:'Учебный пример',lat:55.75,lon:37.62};
 return {'content/catalog.json':Buffer.from(JSON.stringify({formatVersion:1,updated:'2026-01-01',museums:[{...museum,connected:true,packVersion:1}]})),
 'content/museums/preview-demo/pack.json':Buffer.from(JSON.stringify({formatVersion:1,version:1,museum,halls:[{id:'demo-hall',title:'Тестовый зал'}],exhibits:[{id:'demo-item',title:'Учебный экспонат',hall:'demo-hall',text:{short:'Вымышленный объект для проверки кабинета.'},photos:[],visitKind:'object'}],tours:[],exhibitions:[]}))};
};
async function httpJSON(url){
 const r=await fetch(url,{headers:{Accept:'application/vnd.github+json','User-Agent':'museum-preview-stage/1','Cache-Control':'no-cache'},signal:AbortSignal.timeout(15000),redirect:'error'});
 if(!r.ok)throw Error('GitHub source unavailable');
 let size=0;const chunks=[];
 for await(const part of r.body){size+=part.length;if(size>MAX*2)throw Error('GitHub response exceeds limit');chunks.push(Buffer.from(part));}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function decodeFile(response,file){
 if(!response||response.type!=='file'||response.path!==file||response.encoding!=='base64'||!Number.isSafeInteger(response.size)||response.size<1||response.size>MAX||typeof response.content!=='string'||response.content.length>MAX*2||!isSHA(response.sha))throw Error('Unexpected GitHub file metadata: '+file);
 const content=response.content.replace(/\s/g,'');
 if(!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(content))throw Error('Invalid source encoding');
 const bytes=Buffer.from(content,'base64');
 if(bytes.length!==response.size||blobSHA(bytes)!==response.sha||bytes.includes(0))throw Error('Source integrity check failed: '+file);
 // Source is deliberately treated as data; do not require/import it here.
 return bytes;
}
async function stagePreview(version,commit,dir,get=httpJSON){
 if(!Object.hasOwn(BRANCH,version)||!isSHA(commit))throw Error('Unknown preview version or commit');
 // The caller must supply a private administrator-controlled staging directory; never a live checkout.
 if(!path.isAbsolute(dir)||path.normalize(dir)!==dir)throw Error('Invalid staging directory');
 const st=await fs.lstat(dir);
 if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077))throw Error('Staging directory must be private and owned by the staging account');
 if((await fs.readdir(dir)).length)throw Error('Staging directory must be empty');
 const head=async()=>{const r=await get(API+'/branches/'+BRANCH[version]);if(r?.commit?.sha!==commit)throw Error('Preview branch moved; request a fresh update')};
 await head();
 const files={};
 for(const file of FILES){const r=await get(API+'/contents/'+file+'?ref='+commit);files[file]=decodeFile(r,file);}
 await head();
 Object.assign(files,fixture());
 const hashes={};
 for(const [rel,bytes] of Object.entries(files)){
  const file=path.join(dir,rel);await fs.mkdir(path.dirname(file),{recursive:true,mode:0o700});
  await fs.writeFile(file,bytes,{flag:'wx',mode:0o600});hashes[rel]=digest(bytes);
 }
 const manifest={format:1,version,commit,fixture:'synthetic-v1',files:hashes};
 // A complete marker is written last. A failed stage is never a deployable candidate.
 await fs.writeFile(path.join(dir,'preview-manifest.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx',mode:0o600});
 return manifest;
}
async function verifyStaged(version,commit,dir){
 if(!Object.hasOwn(BRANCH,version)||!isSHA(commit)||!path.isAbsolute(dir)||path.normalize(dir)!==dir)throw Error('Invalid candidate');
 const safe=async(p,directory)=>{const s=await fs.lstat(p);if((directory?!s.isDirectory():!s.isFile())||s.uid!==process.getuid()||(s.mode&0o077)||(!directory&&s.nlink!==1)||(!directory&&s.size>MAX))throw Error('Unsafe staged path');return s;};
 await safe(dir,true);
 const manifestPath=path.join(dir,'preview-manifest.json');await safe(manifestPath,false);
 const m=JSON.parse(await fs.readFile(manifestPath,'utf8')),synthetic=fixture(),expected=[...FILES,...Object.keys(synthetic)];
 if(m?.format!==1||m.version!==version||m.commit!==commit||m.fixture!=='synthetic-v1'||!m.files||Object.keys(m.files).length!==expected.length)throw Error('Invalid staging manifest');
 const allowed=new Set(['preview-manifest.json']);
 for(const name of expected){let sub=path.dirname(name);while(sub!=='.'){allowed.add(sub);sub=path.dirname(sub);}allowed.add(name);}
 async function walk(rel=''){for(const name of await fs.readdir(path.join(dir,rel))){const f=path.join(rel,name);if(!allowed.has(f))throw Error('Unexpected staged path');const isDir=expected.some(x=>x.startsWith(f+'/'));await safe(path.join(dir,f),isDir);if(isDir)await walk(f);}}
 await walk();
 for(const name of expected){const b=await fs.readFile(path.join(dir,name));if(digest(b)!==m.files[name]||(Object.hasOwn(synthetic,name)&&!b.equals(synthetic[name])))throw Error('Invalid staged file digest');}
 return m;
}
module.exports={stagePreview,verifyStaged,decodeFile,blobSHA,FILES,fixture};
if(require.main===module){
 const [version,commit,dir,...extra]=process.argv.slice(2);
 if(extra.length||!dir){console.error('Usage: preview-bundle.cjs a|b <exact Git SHA> <empty private staging directory>');process.exitCode=2;}
 else stagePreview(version,commit,dir).then(m=>console.log(JSON.stringify({version:m.version,commit:m.commit,files:Object.keys(m.files).length,stage:'prepared NOT deployed'}))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
