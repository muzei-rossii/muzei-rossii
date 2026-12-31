const {chromium}=require('playwright-core');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const password=require('node:crypto').randomBytes(24).toString('hex');
const dir=fs.mkdtempSync('/tmp/museum-ui-');
const server=spawn(process.execPath,['cabinet/server.cjs'],{env:{...process.env,MUSEUM_DB:dir+'/museum.sqlite',MUSEUM_MEDIA:dir+'/media',MUSEUM_ADMIN_PASSWORD:password},stdio:'inherit'});
(async()=>{
 const browser=await chromium.launch({channel:'chrome'});
 try{
 let online=false;
 for(let n=0;n<100;n++){
   try{const response=await fetch('http://127.0.0.1:8787/api/status');if((await response.json()).museumCabinet){online=true;break}}catch{}
   await new Promise(resolve=>setTimeout(resolve,100));
 }
 if(!online)throw Error('Cabinet failed to start');
 // Publish visiting metadata through the cabinet into the isolated test database.
 const base='http://127.0.0.1:8787';
 const login=await fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({login:'admin',password})});
 if(!login.ok)throw Error('Test fixture login failed: '+login.status);
 const cookie=login.headers.get('set-cookie').split(';')[0];
 const api=async(url,method='GET',body)=>{const response=await fetch(base+url,{method,headers:{'Content-Type':'application/json',Cookie:cookie},...(body===undefined?{}:{body:JSON.stringify(body)})});if(!response.ok)throw Error('Test fixture '+url+' '+response.status);return response.json()};
 const draft=await api('/api/museum/tv/draft');Object.assign(draft.pack.museum,{access:'Тестовое условие пропуска',price:'Тестовая стоимость',accessibility:'Тестовая доступность'});
 const saved=await api('/api/museum/tv/draft','PUT',draft);
 await api('/api/museum/tv/publish','POST',{revision:saved.revision});
 const published=await api('/content/museums/tv/pack.json');if(published.museum.access!=='Тестовое условие пропуска')throw Error('Test fixture was not published');
 // A second museum must not disappear if the bundled pilot is newer than one catalog row.
 await api('/api/museums','POST',{id:'qa-new',name:'Новый музей для проверки',city:'Москва',address:'Тестовый адрес',lat:55,lon:37});
 const second=await api('/api/museum/qa-new/draft');
 second.pack.exhibits=[{id:'one',title:'Новый экспонат',visitKind:'object',photos:[],text:{short:'Тестовый рассказ'}}];
 const secondSaved=await api('/api/museum/qa-new/draft','PUT',second);
 await api('/api/museum/qa-new/publish','POST',{revision:secondSaved.revision});
 fs.mkdirSync('screens',{recursive:true});
 for(const [width,height,colorScheme] of [[320,680,'light'],[390,844,'dark'],[768,1024,'light'],[1366,800,'light']]){
 const p=await browser.newPage({viewport:{width,height},colorScheme});
 p.setDefaultTimeout(5000);
 await p.addInitScript(theme=>{if(window===window.top){const key='test-museum/state/v2';localStorage.setItem(key,JSON.stringify({...JSON.parse(localStorage.getItem(key)||'{}'),theme,...(location.pathname==='/collection/passport'?{journal:[{mid:'tv',kind:'visit',title:'Посещение',date:'26.12.2026'}]}:{})}))}},colorScheme);
 const errors=[];
 await p.route('**/content/catalog.json?*',async route=>{const response=await route.fetch();const data=await response.json();const pilot=data.museums.find(m=>m.id==='tv');if(pilot)pilot.packVersion=1;await route.fulfill({response,json:data});});
 p.on('pageerror',e=>errors.push(e.message));
 for(const route of ['welcome','camera','support','home','museum/tv','demo','threads/tv','tours/tv','stops/tv/overview','exhibit/tv/101?tour=overview&i=0','exhibitions','museums','map','mine','profile','collection/passport','cabinet/']){
 await p.goto('http://127.0.0.1:8787/'+route,{waitUntil:'domcontentloaded'});
 if(route==='cabinet/'){
 await p.fill('#f-login','admin');
 await p.fill('#f-password',password);
 await p.click('#login button');
 await p.waitForSelector('#panel .card');
 }
 await p.waitForFunction(()=>document.body.innerText.trim().length>0);
 await p.waitForTimeout(900);
 await p.evaluate(()=>document.fonts.ready);
 const name=width+'-'+route.split('?')[0].replaceAll('/','-');
 await p.screenshot({path:'screens/'+name+'.png'});
 if(route==='museums')await p.getByText('Новый музей для проверки',{exact:true}).first().waitFor();
 if(route==='home')await p.getByRole('button',{name:'Рядом со мной'}).waitFor();
 if(route==='museum/tv'){
  await p.getByText('Информация о музее',{exact:true}).waitFor();
  await p.getByText('Тестовое условие пропуска',{exact:true}).waitFor();
  await p.getByText('Тестовая стоимость',{exact:true}).waitFor();
  await p.getByText('Тестовая доступность',{exact:true}).waitFor();
 }
 if(route==='demo'){
  const journal=()=>p.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('test-museum/state/v2')).journal??[]));
  const before=await journal();
  const tap=async text=>p.getByText(text,{exact:true}).first().click();
  await tap('С детьми');
  await tap('Начать демо');
  await p.getByText('Обсудите вместе',{exact:true}).first().waitFor();
  await tap('Следующая история');
  await p.getByText('2 / 3',{exact:true}).first().waitFor();
  await tap('Следующая история');
  await tap('Мои итоги');
  await tap('Показать QR-код');
  await p.getByText(/demo[?]route=.*level=kid/).first().waitFor();
  if(await journal()!==before)errors.push('demo changed journal');
  await tap('Собрать другой маршрут');
  await tap('Связи');
  await p.getByText('Карта связей',{exact:true}).first().waitFor();
  await p.waitForTimeout(500);
  await p.screenshot({path:'screens/'+width+'-graph.png'});
 }
 if(route==='threads/tv'){
  await p.getByText('Выбрать тему',{exact:true}).first().click();
  await p.getByText('Как устроена техника',{exact:true}).first().click();
  await p.getByText('Просмотрено, дальше',{exact:true}).first().click();
  await p.waitForTimeout(600);
  await p.screenshot({path:'screens/'+width+'-path.png'});
 }
 if(route.startsWith('exhibit/')){
  const toggle=p.getByRole('switch',{name:'Автопереход'});
  const before=await toggle.getAttribute('aria-checked');
  await toggle.click();
  if(!before||before===await toggle.getAttribute('aria-checked'))errors.push('auto advance switch');
  await toggle.click();
 }
 if(route==='cabinet/'){
  await p.click('[data-section="exhibits"]');
  await p.waitForSelector('#filter');
  await p.screenshot({path:'screens/'+width+'-editor.png'});
 }
 const info=await p.evaluate(()=>[document.body.innerText.trim().length,document.documentElement.scrollWidth]);
 console.log(name,...info);
 if(!info[0]||info[1]>width+1)errors.push(name);
 }
 if(width===390){
  // Museum staff may use alphabetic IDs; photo selection must open the exact known exhibit.
  await p.goto(base+'/find/qa-new',{waitUntil:'domcontentloaded'});
  await p.getByText('Фото',{exact:true}).first().click();
  await p.getByText('Фото экспоната',{exact:true}).waitFor();
  await p.getByText('Выбрать предмет вручную',{exact:true}).click();
  await p.getByText('Новый экспонат',{exact:true}).first().click();
  await p.waitForFunction(()=>location.pathname.endsWith('/exhibit/qa-new/one'));
  await p.goto(base+'/museum/unknown-qa-museum',{waitUntil:'domcontentloaded'});
  await p.getByText('Музей не найден',{exact:true}).waitFor();
 }
 await p.close();
 if(errors.length){console.error(errors);process.exitCode=1}
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.kill());
