'use strict';
// Run separately with playwright-core and installed Chrome. Uses only temporary museum data.
const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'museum-cabinet-ui-')),password=crypto.randomBytes(24).toString('hex'),port=22000+Math.floor(Math.random()*1000),base='http://127.0.0.1:'+port;
 const child=spawn(process.execPath,['cabinet/server.cjs'],{env:{...process.env,MUSEUM_DB:path.join(temp,'db.sqlite'),MUSEUM_MEDIA:path.join(temp,'media'),MUSEUM_ADMIN_PASSWORD:password,PORT:String(port)},stdio:'inherit'});
 let browser;
 try{
  let ready=false;
  for(let n=0;n<100;n++){try{if((await (await fetch(base+'/api/status')).json()).museumCabinet){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}
  assert.ok(ready,'Cabinet failed to start');
  browser=await chromium.launch({channel:'chrome'});
  fs.mkdirSync('screens',{recursive:true});
  for(const [width,height,colorScheme] of [[390,844,'dark'],[1366,900,'light']]){
   const page=await browser.newPage({viewport:{width,height},colorScheme});
   page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.goto(base+'/cabinet/');
   await page.fill('#f-login','admin');await page.fill('#f-password',password);await page.click('#login button');
   await page.waitForSelector('#panel .stats');
   const nav=async section=>{await page.click('[data-section="'+section+'"]');await page.waitForSelector('#panel .card')};
   for(const section of ['platform','museum','exhibits','tours','links','guide','exhibitions','halls','stamps','analytics','staff','history','preview','account','requests','new']){
    await nav(section);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+section);
   }
   const save=async()=>{await page.click('[data-action="save"]');await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Черновик сохранён'&&document.querySelector('#draft-state').textContent==='Черновик сохранён')};
   await nav('museum');await page.fill('#f-access','Проверка пропускного режима '+width);
   await page.locator('#upload-cover').setInputFiles('assets/images/icon.png');
   await page.waitForFunction(()=>document.querySelector('#f-cover').value.startsWith('media/')&&!document.querySelector('#root').inert);
   await page.locator('#edit button:not([type])').first().click();await save();
   await nav('exhibits');await page.click('[data-action="add"]');
   const id='browser-'+width;await page.fill('#f-id',id);await page.fill('#f-title','Экспонат браузер '+width);await page.fill('#f-short','Описание');
   await page.locator('#upload-photos').setInputFiles(['assets/images/icon.png','assets/images/icon.png']);
   await page.waitForFunction(()=>document.querySelector('#media-photos').children.length===2&&!document.querySelector('#root').inert);
   await page.screenshot({path:'screens/cabinet-'+width+'-editor.png',fullPage:true});
   await page.locator('#item button:not([type])').first().click();await save();
   await nav('tours');await page.click('[data-item="overview"]');const old=await page.locator('#f-stops').inputValue();
   await page.click('#stop-list [data-move="0/1"]');assert.notEqual(await page.locator('#f-stops').inputValue(),old);
   await page.selectOption('#stop-picker',id);await page.click('#stop-add');await page.locator('#item button:not([type])').first().click();await save();
   await nav('preview');await page.selectOption('#f-preview-exhibit',id);assert.equal(await page.locator('#exhibit-preview img').count(),2);
   await page.screenshot({path:'screens/cabinet-'+width+'-preview.png',fullPage:true});
   await page.click('[data-action="publish"]');await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Опубликовано в каталоге');
   const pack=await (await fetch(base+'/content/museums/tv/pack.json')).json();assert.ok(pack.exhibits.some(e=>e.id===id));assert.equal(pack.museum.access,'Проверка пропускного режима '+width);
   await nav('stamps');await page.selectOption('#f-qr-exhibit',id);await page.click('[data-action="qr"]');await page.waitForSelector('#qr-result a[download]');
   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS cabinet UI',width,'all sections, photo upload, stops, publication, QR');
  }
 }finally{if(browser)await browser.close();child.kill();await new Promise(ok=>child.once('exit',ok));fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
