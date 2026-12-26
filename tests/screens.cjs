const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const password=require('node:crypto').randomBytes(24).toString('hex');
const dir=fs.mkdtempSync('/tmp/museum-ui-');
const server=spawn(process.execPath,['cabinet/server.cjs'],{env:{...process.env,MUSEUM_DB:dir+'/museum.sqlite',MUSEUM_MEDIA:dir+'/media',MUSEUM_ADMIN_PASSWORD:password},stdio:'inherit'});
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 fs.mkdirSync('screens',{recursive:true});
 for(const [width,height,colorScheme] of [[320,680,'light'],[390,844,'dark'],[768,1024,'light'],[1366,800,'light']]){
 const p=await browser.newPage({viewport:{width,height},colorScheme,serviceWorkers:'block'});
 p.setDefaultTimeout(5000);
 const errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 for(const route of ['welcome','home','museum/tv','threads/tv','tours/tv','stops/tv/overview','map','mine','profile','cabinet/']){
 await p.goto('http://127.0.0.1:8787/'+route,{waitUntil:'domcontentloaded'});
 if(route==='cabinet/'){
 await p.fill('#f-login','admin');
 await p.fill('#f-password',password);
 await p.click('#login button');
 await p.waitForSelector('#panel .card');
 }
 await p.waitForTimeout(1250);
 await p.evaluate(()=>document.fonts.ready);
 const name=width+'-'+route.replaceAll('/','-');
 await p.screenshot({path:'screens/'+name+'.png'});
 const info=await p.evaluate(()=>[document.body.innerText.trim().length,document.documentElement.scrollWidth]);
 console.log(name,...info);
 if(!info[0]||info[1]>width+1)errors.push(name);
 }
 await p.close();
 if(errors.length){console.error(errors);process.exitCode=1}
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());
