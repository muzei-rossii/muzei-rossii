'use strict';
// Checks real service worker lifecycle with two tiny generated releases.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),http=require('node:http');
const {execFileSync}=require('node:child_process'),{chromium}=require('playwright-core');
(async()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'museum-pwa-'));let browser,server,current;
 function make(name){
  const dir=path.join(temp,name);fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,'index.html'),'<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body><main>'+name+'</main><script>document.documentElement.dataset.museumReady="1"</script></body></html>');
  execFileSync(process.execPath,['scripts/pwa.js',dir]);return dir;
 }
 try{
  current=make('release-one');const next=make('release-two');
  server=http.createServer((req,res)=>{
   const pathname=new URL(req.url,'http://localhost').pathname;
   if(pathname==='/api/status'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify({version:path.basename(current)}))}
   let file=path.join(current,pathname==='/'?'index.html':pathname);
   if(!fs.existsSync(file))file=path.join(current,'index.html');
   const type={'.html':'text/html; charset=utf-8','.js':'application/javascript','.png':'image/png','.json':'application/json'}[path.extname(file)]||'application/octet-stream';
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'});fs.createReadStream(file).pipe(res);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch(process.env.CHROME_EXECUTABLE?{executablePath:process.env.CHROME_EXECUTABLE,args:['--no-sandbox']}:{channel:'chrome'});
  const context=await browser.newContext(),page=await context.newPage();
  await page.goto(url);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  assert.equal(await page.locator('main').textContent(),'release-one');
  const old=await (await page.request.get(url+'/version.json')).json();
  current=next;
  await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
  const update=page.getByRole('button',{name:'Обновить приложение'});
  try{await update.waitFor({timeout:20000})}catch(err){console.error(await page.evaluate(async()=>{const r=await navigator.serviceWorker.getRegistration();return {ready:document.documentElement.dataset.museumReady,controller:!!navigator.serviceWorker.controller,active:r?.active?.state,waiting:r?.waiting?.state,installing:r?.installing?.state,body:document.body.innerText}}));throw err};await page.waitForTimeout(9000);assert.ok(await update.isVisible());
  await update.click();await page.waitForFunction(()=>document.querySelector('main')?.textContent==='release-two');
  const latest=await (await page.request.get(url+'/version.json')).json();assert.notEqual(old.build,latest.build);
  assert.equal((await page.evaluate(async()=>await (await fetch('/api/status')).json())).version,'release-two');
  await context.setOffline(true);await page.reload();assert.equal(await page.locator('main').textContent(),'release-two');
  console.log('PASS PWA: new release detected, update prompt persists, new worker activated, API not stale, new shell works offline');
 }finally{if(browser)await browser.close();if(server)await new Promise(r=>server.close(r));fs.rmSync(temp,{recursive:true,force:true})}
})().catch(err=>{console.error(err);process.exitCode=1});
