'use strict';
// Local preflight, no credentials or network access required.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dist=path.join(root,'dist');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const data=f=>JSON.parse(read(f));
assert.ok(Number(process.versions.node.split('.')[0])>=24,'Use Node 24 or newer');
const version=data('package.json').version;
assert.equal(data('app.json').expo.version,version);
assert.equal(data('package-lock.json').packages[''].version,version);
const tree=fs.readdirSync(dist,{recursive:true});
for(const f of tree){
  const item=fs.lstatSync(path.join(dist,f));
  assert.ok(f!=='node_modules'&&!item.isSymbolicLink()&&!/(^|\/)(?:\.env[^/]*|\.git|cabinet|ops|.*\.(?:sqlite.*|pem|key|cjs|map))$/i.test(f),'Private file in dist: '+f);
}
const shell=JSON.parse(read('dist/sw.js').match(/const FILES = (\[.*\]);/)[1]);
for(const file of shell){
  assert.ok(file.startsWith('/')&&!file.includes('..')&&!file.startsWith('/content/'),'Invalid shell path');
  assert.ok(tree.includes(file.slice(1))&&fs.statSync(path.join(dist,file)).size>0,'Missing offline file: '+file);
}
const {isCatalog,isPack}=require('../src/data/validate.ts');
const catalog=data('dist/content/catalog.json');
assert.ok(isCatalog(catalog));
const connected=catalog.museums.filter(m=>m.connected);
assert.ok(connected.length);
for(const m of connected)assert.ok(isPack(data('dist/content/museums/'+m.id+'/pack.json'),m.id));
const service=read('ops/museum.service'),nginx=read('ops/stage.conf');
assert.match(service,/HOST=127\.0\.0\.1 PORT=8787 HTTPS_PROXY_MODE=1/);
assert.match(service,/StateDirectoryMode=0700/);
assert.match(nginx,/auth_basic_user_file /);
assert.match(nginx,/proxy_pass http:\/\/127\.0\.0\.1:8787/);
assert.match(nginx,/proxy_set_header X-Real-IP \$remote_addr;/);
console.log('PASS local preflight',version,shell.length,'offline files,',connected.length,'museum pack(s). DNS, TLS and host access still need live validation.');
