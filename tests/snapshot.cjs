const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {DatabaseSync}=require('node:sqlite');
const {spawnSync}=require('node:child_process');

test('SQLite and museum media survive restore, sessions and codes do not',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'museum-snapshot-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=(dir,...rest)=>path.join(root,dir,...rest);
 fs.mkdirSync(file('src','media','tv'),{recursive:true});
 fs.writeFileSync(file('src','media','tv','sample.jpg'),'fixture');
 const db=new DatabaseSync(file('src','museum.sqlite'));
 db.exec("CREATE TABLE museums(id TEXT); INSERT INTO museums VALUES('tv'); CREATE TABLE sessions(id TEXT); INSERT INTO sessions VALUES('temp'); CREATE TABLE codes(id TEXT); INSERT INTO codes VALUES('once'); CREATE TABLE staff_invites(id TEXT); INSERT INTO staff_invites VALUES('invite')");
 db.close();
 function run(mode,src,dest){
  return spawnSync(process.execPath,['ops/snapshot.cjs',mode,file(src),file(dest)],{encoding:'utf8'});
 }
 for(const args of [['backup','src','copy'],['restore','copy','restored']]){
  const result=run(...args);
  assert.equal(result.status,0,result.stderr);
  assert.notEqual(run(...args).status,0);
 }
 for(const dir of ['src','copy','restored']){
  const check=new DatabaseSync(file(dir,'museum.sqlite'),{readOnly:true});
  assert.equal(check.prepare('SELECT id FROM museums').get().id,'tv');
  for(const name of ['sessions','codes','staff_invites'])assert.equal(check.prepare('SELECT count(*) n FROM '+name).get().n,dir==='src'?1:0);
  check.close();
  assert.equal(fs.readFileSync(file(dir,'media','tv','sample.jpg'),'utf8'),'fixture');
 }
 // A changed media file must never be accepted as a verified backup.
 fs.writeFileSync(file('copy','media','tv','sample.jpg'),'corrupt');
 assert.notEqual(run('restore','copy','corrupt-restore').status,0);
 assert.equal(fs.existsSync(file('corrupt-restore')),false);
 fs.symlinkSync(file('src','museum.sqlite'),file('src','media','unsafe-link'));
 assert.notEqual(run('backup','src','unsafe-copy').status,0);
 assert.equal(fs.existsSync(file('unsafe-copy')),false);
});
