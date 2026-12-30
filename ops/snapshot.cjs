'use strict';
process.umask(0o077);
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{DatabaseSync,backup}=require('node:sqlite');
const digest=file=>new Promise((resolve,reject)=>{
 const hash=crypto.createHash('sha256'),stream=fs.createReadStream(file);
 stream.on('error',reject);stream.on('data',chunk=>hash.update(chunk));stream.on('end',()=>resolve(hash.digest('hex')));
});
async function manifest(dir){
 const files={};
 async function walk(rel){
  const filename=path.join(dir,rel),st=fs.lstatSync(filename);
  if(st.isDirectory()){for(const name of fs.readdirSync(filename).sort())await walk(path.join(rel,name))}
  else if(st.isFile())files[rel.split(path.sep).join('/')]={size:st.size,sha256:await digest(filename)};
  else throw Error('Unsupported file in snapshot: '+rel);
 }
 await walk('museum.sqlite');await walk('media');return files;
}
function verify(expected,actual){
 const canonical=obj=>JSON.stringify(Object.entries(obj).sort(([a],[b])=>a.localeCompare(b)));
 if(canonical(expected)!==canonical(actual))throw Error('Snapshot manifest mismatch');
}
(async()=>{
 const [mode,source,destination]=process.argv.slice(2);
 if(!['backup','restore'].includes(mode)||!source||!destination)throw Error('backup|restore SOURCE NEW_DIRECTORY');
 const src=path.resolve(source),dest=path.resolve(destination);
 if(dest===src||dest.startsWith(src+path.sep)||fs.existsSync(dest))throw Error('Destination must be a new directory outside the source');
 const sql=path.join(src,'museum.sqlite'),media=path.join(src,'media');
 if(!fs.existsSync(sql)||!fs.lstatSync(sql).isFile()||!fs.lstatSync(media).isDirectory())throw Error('Missing database or media');
 // Verify all files of new-format backups; old-format backups still undergo SQLite integrity check.
 const manifestPath=path.join(src,'manifest.json');
 if(mode==='restore'&&fs.existsSync(manifestPath))verify(JSON.parse(fs.readFileSync(manifestPath,'utf8')).files,await manifest(src));
 else if(mode==='restore')console.warn('Legacy snapshot: media checksums are unavailable');
 // Reject symlinks/special files before copying, and verify media copy after.
 const mediaBefore=Object.fromEntries(Object.entries(await manifest(src)).filter(([key])=>key.startsWith('media/')));
 const staging=fs.mkdtempSync(dest+'.partial-');
 try{
  const db=new DatabaseSync(sql,{readOnly:true}),target=path.join(staging,'museum.sqlite');
  try{await backup(db,target)}finally{db.close()}
  const check=new DatabaseSync(target);
  try{
   if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Invalid snapshot');
   check.exec('DELETE FROM sessions; DELETE FROM codes;');
   if(check.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='staff_invites'").get())check.exec('DELETE FROM staff_invites;');
   check.exec('VACUUM;');
   console.log(mode,check.prepare('SELECT count(*) AS museums FROM museums').get());
  }finally{check.close()}
  fs.cpSync(media,path.join(staging,'media'),{recursive:true,errorOnExist:true,force:false});
  const files=await manifest(staging);
  verify(mediaBefore,Object.fromEntries(Object.entries(files).filter(([key])=>key.startsWith('media/'))));
  fs.writeFileSync(path.join(staging,'manifest.json'),JSON.stringify({format:1,files},null,2),{flag:'wx',mode:0o600});
  if(fs.existsSync(dest))throw Error('Destination appeared during the operation');
  fs.renameSync(staging,dest);
  console.log('OK');
 }finally{fs.rmSync(staging,{recursive:true,force:true})}
})().catch(e=>{console.error(e.message);process.exitCode=1});
