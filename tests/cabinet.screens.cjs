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
  browser=await chromium.launch(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']}:{channel:'chrome'});
  fs.mkdirSync('screens',{recursive:true});
  for(const [width,height,colorScheme] of [[390,844,'dark'],[1366,900,'light']]){
   const page=await browser.newPage({viewport:{width,height},colorScheme});
   page.setDefaultTimeout(10000);const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
   await page.route('**/api/me',route=>route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Временная ошибка'})}));
   await page.goto(base+'/cabinet/');
   await page.getByText('Не удалось подключиться',{exact:true}).waitFor();
   await page.unroute('**/api/me');
   await page.getByRole('button',{name:'Повторить подключение'}).click();
   await page.fill('#f-login','admin');await page.fill('#f-password',password);
   await page.getByRole('button',{name:'Показать пароль'}).click();assert.equal(await page.locator('#f-password').getAttribute('type'),'text');
   await page.getByRole('button',{name:'Скрыть пароль'}).click();assert.equal(await page.locator('#f-password').getAttribute('type'),'password');
   await page.locator('#login button[type=submit]').click();
   await page.waitForSelector('#panel .stats');
   const nav=async section=>{if(await page.locator('#nav-toggle').isVisible()&&!(await page.locator('#cabinet-nav').isVisible()))await page.click('#nav-toggle');await page.locator('#cabinet-nav [data-section="'+section+'"]').click();await page.waitForSelector('#panel .card')};
   for(const section of ['platform','museum','exhibits','tours','links','guide','exhibitions','halls','stamps','analytics','staff','history','preview','account','help','requests','new']){
    await nav(section);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' '+section);
   }
   await nav('staff');await page.locator('#staff').waitFor();
   assert.equal(await page.locator('.top [data-action="publish"],.top [data-action="save"]').count(),0);
   assert.equal(await page.locator('#staff').getAttribute('autocomplete'),'off');
   assert.equal(await page.locator('#f-staff-login').getAttribute('autocomplete'),'off');
   assert.equal(await page.locator('#f-staff-password').getAttribute('autocomplete'),'new-password');
   assert.equal(await page.locator('#f-staff-login').inputValue(),'');
   assert.equal(await page.locator('#f-staff-password').inputValue(),'');
   await page.fill('#f-staff-login','manual-employee-'+width);
   await page.fill('#f-staff-password',password);
   assert.equal(await page.locator('#staff select[name="role"]').inputValue(),'analyst');
   await page.locator('#staff button[type=submit], #staff button:not([type])').click();
   await page.getByText('manual-employee-'+width,{exact:true}).waitFor();
   await page.locator('[data-role-change="manual-employee-'+width+'"]').click();
   await page.locator('#f-change-role').selectOption('editor');await page.locator('dialog button[type=submit]').click();
   await page.locator('[data-role-change="manual-employee-'+width+'"][data-current-role="editor"]').waitFor();
   assert.equal(await page.getByText('Журнал доступа сотрудников').count(),1);
   await page.locator('#invite-form button').click();
   await page.locator('#invite-result input').waitFor();
   const inviteLink=await page.locator('#invite-result input').inputValue();
   const employee=await browser.newPage({viewport:{width,height},colorScheme});
   try{
    await employee.goto(inviteLink);await employee.waitForSelector('#register');
    await employee.locator('#invite-info').filter({hasText:'Аналитик'}).waitFor();
    assert.equal(new URL(employee.url()).hash,'');
    await employee.fill('#f-login','browser-employee-'+width);
    await employee.fill('#f-new-password',password);await employee.fill('#f-repeat-password',password);
    await employee.locator('#register button[type=submit]').click();await employee.waitForSelector('#panel .card');
    assert.equal((await (await employee.request.get(base+'/api/me')).json()).login,'browser-employee-'+width);
    assert.equal(await employee.locator('[data-section="staff"]').count(),0);
    assert.equal(await employee.locator('[data-section="analytics"]').count(),1);
    // Analysts can read their role/help without loading an editable draft.
    if(await employee.locator('#nav-toggle').isVisible()&&!(await employee.locator('#cabinet-nav').isVisible()))await employee.click('#nav-toggle');
    await employee.locator('[data-section="help"]').click();
    await employee.getByText('Права доступа',{exact:true}).waitFor();
    assert.ok((await employee.locator('#panel').innerText()).includes('Аналитик'));
   }finally{await employee.close()}
   const save=async()=>{await page.click('[data-action="save"]');await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Черновик сохранён'&&document.querySelector('#draft-state').textContent==='Черновик сохранён')};
   for(const testWidth of [320,768,1024,1920,2560,3840]){
    await page.setViewportSize({width:testWidth,height:900});await nav('exhibits');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'layout '+testWidth);
   }
   await page.setViewportSize({width,height});
   await nav('museum');
   if(width===390){
    await page.route('https://tile.openstreetmap.org/**',r=>r.abort());
    await page.locator('.map-toggle').click();
    await page.locator('.map-tile').nth(4).click();
    const lat=+await page.locator('#f-lat').inputValue(),lon=+await page.locator('#f-lon').inputValue();
    assert.ok(lat>50&&lat<60&&lon>30&&lon<45,'Map coordinate selection in Moscow');
    await page.locator('.map-toggle').click();
   }
   await page.fill('#f-access','Проверка пропускного режима '+width);
   await page.locator('#upload-cover').setInputFiles('assets/images/icon.png');
   await page.waitForFunction(()=>document.querySelector('#f-cover').value.startsWith('media/')&&!document.querySelector('#root').inert);
   if(width===390){
    let rejected=false;await page.route('**/api/museum/tv/draft',async route=>{
     if(route.request().method()==='PUT'&&!rejected){rejected=true;await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Временная ошибка сохранения'})})}else await route.continue()
    });
    await page.click('[data-action="save"]');await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Временная ошибка сохранения'&&!document.querySelector('#root').inert);
    assert.equal(await page.locator('#f-access').inputValue(),'Проверка пропускного режима '+width);
    await page.unroute('**/api/museum/tv/draft');
    await page.reload();await page.locator('#save-alert').filter({hasText:'Восстановлены изменения'}).waitFor();
    await nav('museum');assert.equal(await page.locator('#f-access').inputValue(),'Проверка пропускного режима '+width);
   }
   await save();
   if(width===390){
    assert.equal(await page.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.startsWith('museum-cabinet/recovery/v1/')).length),0);
    // A real concurrent update must not overwrite the other editor. Download the local copy, then load the current draft.
    await page.fill('#f-access','Несохранённая локальная версия');
    const remote=await (await page.request.get(base+'/api/museum/tv/draft')).json();remote.pack.museum.access='Правка другого сотрудника';
    const remoteSave=await page.request.put(base+'/api/museum/tv/draft',{data:remote});assert.equal(remoteSave.status(),200);
    await page.click('[data-action="save"]');await page.locator('#save-alert').filter({hasText:'На сервере уже другая версия'}).waitFor();
    const download=page.waitForEvent('download');await page.locator('[data-action="recovery-download"]').click();const downloaded=await download;
    const local=JSON.parse(fs.readFileSync(await downloaded.path(),'utf8'));assert.equal(local.pack.museum.access,'Несохранённая локальная версия');
    await page.locator('[data-action="recovery-reload"]').click();await page.waitForSelector('#panel .stats');await nav('museum');
    assert.equal(await page.locator('#f-access').inputValue(),'Правка другого сотрудника');
    // Navigation gives a meaningful choice rather than throwing away a filled form.
    await page.fill('#f-access','Сохранение перед переходом');
    if(await page.locator('#nav-toggle').isVisible()&&!(await page.locator('#cabinet-nav').isVisible()))await page.click('#nav-toggle');
    await page.locator('#cabinet-nav [data-section="exhibits"]').click();await page.locator('dialog.unsaved-dialog').waitFor();
    await page.locator('[data-choice="stay"]').click();assert.equal(await page.locator('#f-access').inputValue(),'Сохранение перед переходом');
    await page.locator('#cabinet-nav [data-section="exhibits"]').click();await page.locator('[data-choice="save"]').click();
    await page.waitForSelector('#filter');assert.equal((await (await page.request.get(base+'/api/museum/tv/draft')).json()).pack.museum.access,'Сохранение перед переходом');
    // Guide dates are editable and survive a server reload.
    await nav('guide');await page.locator('#guide-slot-add').click();const slot=page.locator('.guide-slot').last();
    await slot.locator('input[type=date]').fill('2027-01-15');await slot.locator('input[type=time]').fill('10:30');await slot.locator('input[id^=f-slot-title]').fill('Тестовая экскурсия');
    await page.locator('#guide button[type=submit]').click();await page.waitForFunction(()=>document.querySelector('#draft-state').textContent==='Черновик сохранён'&&!document.querySelector('#root').inert);
    const guide=(await (await page.request.get(base+'/api/museum/tv/draft')).json()).pack.guide;assert.ok(guide.slots.some(s=>s.date==='15.01.2027'&&s.time==='10:30'&&s.title==='Тестовая экскурсия'));
   }
   await nav('exhibits');
   if(width===390){
    for(const [csv,reason] of [['id;title;short;title\nx;X;Y;Z','заголовки'],['id;title;short\nx;X;Y;Z','ожидается 3'],['id;title;short\nx;X','ожидается 3']]){
     const pick=page.waitForEvent('filechooser');
     await page.click('[data-action="csv"]');
     await (await pick).setFiles({name:'columns.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
     if(reason==='заголовки')await page.locator('#toast').filter({hasText:reason}).waitFor();
     else {
      await page.locator('dialog').filter({hasText:reason}).waitFor();
      assert.equal(await page.locator('#import-confirm').isDisabled(),true);
      await page.click('#import-cancel');
     }
    }
    const chooser=page.waitForEvent('filechooser');await page.click('[data-action="csv"]');await (await chooser).setFiles({name:'invalid.csv',mimeType:'text/csv',buffer:Buffer.from('id;title;short\n101;Duplicate;Text\n')});
    await page.locator('#import-confirm').waitFor();assert.equal(await page.locator('#import-confirm').isDisabled(),true);await page.locator('#import-cancel').click();
    const chooser2=page.waitForEvent('filechooser');await page.click('[data-action="csv"]');await (await chooser2).setFiles({name:'valid.csv',mimeType:'text/csv',buffer:Buffer.from('id;title;short\nux-import-390;Import test;Text\n')});
    await page.locator('#import-confirm').click();await page.waitForFunction(()=>document.querySelector('#draft-state').textContent==='Черновик сохранён'&&!document.querySelector('#root').inert);
    await page.locator('[data-item="ux-import-390"]').click();assert.equal(await page.locator('#f-visitKind').inputValue(),'object');assert.equal(await page.locator('#f-draft').inputValue(),'yes');await page.locator('.back-list').click();
   }
   await page.click('[data-action="add"]');
   const id='browser-'+width;await page.fill('#f-id',id);await page.fill('#f-title','Экспонат браузер '+width);await page.fill('#f-short','Описание');
   if(width===1366){
    const sample=fs.readFileSync('assets/images/icon.png');
    let attempts=0;
    await page.route('**/api/museum/tv/media',async route=>{attempts++;if(attempts===2)await route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:'Временная ошибка'})});else await route.continue()});
    await page.locator('#upload-photos').setInputFiles(Array.from({length:100},(_,i)=>({name:'image-'+i+'.png',mimeType:'image/png',buffer:sample})));
    await page.waitForFunction(()=>document.querySelector('#media-photos').children.length===99&&!document.querySelector('#root').inert,{},{timeout:60000});
    await page.locator('.field:has(#upload-photos) .retry-upload').click();
    await page.waitForFunction(()=>document.querySelector('#media-photos').children.length===100&&!document.querySelector('#root').inert);
    assert.equal(attempts,101);
    await page.unroute('**/api/museum/tv/media');
   }else await page.locator('#upload-photos').setInputFiles(['assets/images/icon.png','assets/images/icon.png']);
   await page.waitForFunction(n=>document.querySelector('#media-photos').children.length===n&&!document.querySelector('#root').inert,width===1366?100:2);
   await page.screenshot({path:'screens/cabinet-'+width+'-editor.png',fullPage:width!==1366});
   await page.locator('#item button[type=submit]').click();try{await page.waitForFunction(()=>document.querySelector('#draft-state').textContent==='Черновик сохранён'&&!document.querySelector('#root').inert)}catch(e){console.error('SAVE DIAGNOSTIC',width,await page.evaluate(()=>({state:document.querySelector('#draft-state')?.textContent,toast:document.querySelector('#toast')?.textContent,invalid:[...document.querySelectorAll('#item :invalid')].map(e=>e.name),inert:document.querySelector('#root').inert})),errors);throw e}
   await nav('tours');await page.click('[data-item="overview"]');const old=await page.locator('#f-stops').inputValue();
   await page.click('#stop-list [data-move="0/1"]');assert.notEqual(await page.locator('#f-stops').inputValue(),old);
   await page.selectOption('#stop-picker',id);await page.click('#stop-add');await page.locator('#item button[type=submit]').click();try{await page.waitForFunction(()=>document.querySelector('#draft-state').textContent==='Черновик сохранён'&&!document.querySelector('#root').inert)}catch(e){console.error('SAVE DIAGNOSTIC',width,await page.evaluate(()=>({state:document.querySelector('#draft-state')?.textContent,toast:document.querySelector('#toast')?.textContent,invalid:[...document.querySelectorAll('#item :invalid')].map(e=>e.name),inert:document.querySelector('#root').inert})),errors);throw e}
   await nav('preview');await page.selectOption('#f-preview-exhibit',id);assert.equal(await page.locator('#exhibit-preview img').count(),width===1366?100:2);
   await page.screenshot({path:'screens/cabinet-'+width+'-preview.png',fullPage:width!==1366});
   await page.click('[data-action="publish"]');await page.waitForFunction(()=>document.querySelector('#toast').textContent==='Опубликовано в каталоге');
   const pack=await (await fetch(base+'/content/museums/tv/pack.json')).json();assert.ok(pack.exhibits.some(e=>e.id===id));assert.equal(pack.museum.access,width===390?'Сохранение перед переходом':'Проверка пропускного режима '+width);
   if(width===390)assert.ok(pack.guide.slots.some(s=>s.date==='15.01.2027'&&s.time==='10:30'&&s.title==='Тестовая экскурсия'));
   await nav('stamps');await page.selectOption('#f-qr-exhibit',id);await page.click('[data-action="qr"]');await page.waitForSelector('#qr-result a[download]');
   if(width===390){await page.click('[data-action="qr-batch"]');await page.waitForSelector('#qr-print-sheet .qr-label');assert.ok(await page.locator('#qr-print-sheet .qr-label').count()>=4);}

   assert.deepEqual(errors,[]);await page.close();
   console.log('PASS cabinet UI',width,'all sections, photo upload, stops, publication, QR');
  }
 }finally{if(browser)await browser.close();child.kill();await new Promise(ok=>child.once('exit',ok));fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});
