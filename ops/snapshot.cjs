const fs=require('node:fs'),path=require('node:path'),{DatabaseSync,backup}=require('node:sqlite');
(async()=>{
 const [mode,src,dest]=process.argv.slice(2);
 if(!['backup','restore'].includes(mode)||!src||!dest)throw Error('backup|restore SOURCE NEW_DIRECTORY');
 const sql=path.join(src,'museum.sqlite');
 if(!fs.existsSync(sql)||!fs.statSync(path.join(src,'media')).isDirectory())throw Error('Missing database or media');
 const db=new DatabaseSync(sql,{readOnly:true});
 fs.mkdirSync(dest,{mode:0o700});
 const target=path.join(dest,'museum.sqlite');
 await backup(db,target);db.close();
 const check=new DatabaseSync(target);
 if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Invalid snapshot');
 check.exec('DELETE FROM sessions; DELETE FROM codes; VACUUM;');
 console.log(mode,check.prepare('SELECT count(*) AS museums FROM museums').get());check.close();
 fs.cpSync(path.join(src,'media'),path.join(dest,'media'),{recursive:true});
 console.log('OK');
})().catch(e=>{console.error(e.message);process.exitCode=1});
