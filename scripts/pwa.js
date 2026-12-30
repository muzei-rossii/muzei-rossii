// Same visitor bundle on both sites. Only the installed name differs.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [dir, rawBase = ''] = process.argv.slice(2);
const base = rawBase.replace(/\/$/, '');
const name = process.env.MUSEUM_CHANNEL==='main' ? 'Музеи России' : require('../app.json').expo.name;
const root = base + '/';
fs.copyFileSync(path.join(__dirname, '../assets/images/icon.png'), path.join(dir,'apple-touch-icon.png'));
const manifest = {id: root, name, short_name: name, start_url: root, scope: root, display:'standalone',background_color:'#0C0D10',theme_color:'#0C0D10',icons:[{src:root+'apple-touch-icon.png',sizes:'1024x1024',type:'image/png',purpose:'any'}]};
fs.writeFileSync(path.join(dir,'manifest.json'), JSON.stringify(manifest,null,2));
const index = path.join(dir,'index.html');
const tags = '<meta http-equiv="Content-Security-Policy" content="object-src &apos;none&apos;; base-uri &apos;self&apos;; form-action &apos;self&apos;"><style>html,body{background:#0C0D10}#root:empty{display:flex;align-items:center;justify-content:center}#root:empty::after{content:"Музеи России";color:#fff;font:700 32px system-ui;letter-spacing:-1px}</style><link rel="manifest" href="'+root+'manifest.json"><link rel="apple-touch-icon" href="'+root+'apple-touch-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="'+name+'"><meta name="theme-color" content="#0C0D10">';
const register = `<script>
(function(){
  function offer(label,action){
    const button=document.createElement('button');
    button.style.cssText='position:fixed;z-index:99999;top:calc(12px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);padding:14px 20px;border:0;border-radius:20px;background:#ffda76;color:#191918;font:600 16px system-ui;min-width:220px';
    button.textContent=label;
    button.onclick=action;
    document.body.appendChild(button);
    return button;
  }
  let registration, recovery, updating=false;
  function refresh(){
    if(registration && registration.waiting){
      updating=true;
      registration.waiting.postMessage('apply-update');
      setTimeout(()=>location.reload(),3500);
    }else location.reload();
  }
  // A stalled deferred script also stalls DOMContentLoaded.
  const check=setInterval(()=>{
    if(document.documentElement.dataset.museumReady){clearInterval(check);recovery?.remove();}
    else if(document.body && performance.now()>12000 && !recovery)recovery=offer('Повторить запуск',refresh);
  },500);
  if(!('serviceWorker' in navigator))return;
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updating)location.reload()});
  navigator.serviceWorker.register(${JSON.stringify(root+'sw.js')},{updateViaCache:'none'}).then(reg=>{
    registration=reg;
    let offered=false;
    function ready(){
      if(offered||!reg.waiting||!navigator.serviceWorker.controller||!document.documentElement.dataset.museumReady)return;
      offered=true;
      offer('Обновить приложение',refresh);
    }
    function watch(){
      const worker=reg.installing;
      if(worker)worker.addEventListener('statechange',()=>setTimeout(ready,0));
      ready();
    }
    ready();watch();reg.addEventListener('updatefound',watch);
    // Browser event timing varies; periodically check a waiting worker while the app is open.
    const waitingCheck=setInterval(()=>{ready();if(offered)clearInterval(waitingCheck);},1000);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden){reg.update().catch(()=>{});ready();}});
    window.addEventListener('online',()=>reg.update().catch(()=>{}));
  }).catch(console.warn);
})();
</script>`;
const html = fs.readFileSync(index,'utf8').replace('lang="en"','lang="ru"').replace(/(<meta[^>]*name=["']viewport["'][^>]*content=["'])([^"']*)(["'][^>]*>)/i,(all,start,content,end)=>content.includes('viewport-fit')?all:start+content+',viewport-fit=cover'+end).replace(/<title>.*?<\/title>/i,'').replace('</head>','<title>'+name+'</title>'+tags+register+'</head>');
fs.writeFileSync(index,html);
fs.writeFileSync(path.join(dir,'404.html'),html);
function walk(folder, prefix='') {return fs.readdirSync(folder,{withFileTypes:true}).flatMap(e=> e.isDirectory()? (e.name==='content'?[]:walk(path.join(folder,e.name),prefix+e.name+'/')) : (/\.(map|txt)$/.test(e.name)||['sw.js','version.json'].includes(e.name)?[]:[prefix+e.name]));}
fs.writeFileSync(path.join(dir,'_headers'), '/*\n  X-Robots-Tag: noindex, nofollow, noarchive\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Strict-Transport-Security: max-age=31536000\n  Content-Security-Policy: object-src \'none\'; base-uri \'self\'; form-action \'self\'; frame-ancestors \'none\'\n  Permissions-Policy: camera=(self), geolocation=(self), microphone=()\n/sw.js\n  Cache-Control: no-cache\n');
fs.writeFileSync(path.join(dir,'_redirects'),'/* /index.html 200\n');
const assets=walk(dir).filter(f=>!['_headers','_redirects'].includes(f)).sort();
const hash=crypto.createHash('sha256'); for(const f of assets)hash.update(fs.readFileSync(path.join(dir,f)));
const namespace=base ? 'pages-shell:'+root+':' : 'muzei-rossii-shell-';
const cache=namespace+hash.digest('hex').slice(0,16);
const sw = `
const CACHE = ${JSON.stringify(cache)};
const ROOT = ${JSON.stringify(root)};
const FILES = ${JSON.stringify(assets.map(f=>root+f))};
self.addEventListener('message',e=>{if(e.data==='apply-update')e.waitUntil(self.skipWaiting())});
self.addEventListener('install', e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  const pending=FILES.slice();
  async function fill(){
    while(pending.length){
      const file=pending.shift();
      const response=await fetch(file,{cache:'reload'});
      if(!response.ok||(!file.endsWith('.html')&&response.headers.get('content-type')?.includes('text/html')))throw Error(file);
      await cache.put(file,response);
    }
  }
  await Promise.all(Array.from({length:6},fill));
})()));
self.addEventListener('activate', e=>e.waitUntil((async()=>{for(const k of await caches.keys())if((k.startsWith(${JSON.stringify(namespace)})||(ROOT==='/'&&k.startsWith('test-museum-shell-')))&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch', e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(ROOT))return;
  if(u.pathname===ROOT+'version.json'||u.pathname===ROOT+'cabinet'||u.pathname.startsWith(ROOT+'content/')||u.pathname.startsWith(ROOT+'api/')||u.pathname.startsWith(ROOT+'cabinet/'))return;
  if(e.request.mode==='navigate'){e.respondWith(caches.open(CACHE).then(async c=>(await c.match(ROOT+'index.html'))||fetch(e.request)));return;}
  if(u.pathname.startsWith(ROOT+'voice/')&&e.request.headers.has('range')){
    e.respondWith((async()=>{
      const f=await caches.open(CACHE).then(c=>c.match(u.pathname));
      const match=/^bytes=(\\d+)-(\\d*)$/.exec(e.request.headers.get('range'));
      if(!f||!match)return fetch(e.request);
      const blob=await f.blob(),start=Number(match[1]),end=Math.min(blob.size-1,Number(match[2]||blob.size-1));
      if(start>end)return new Response(null,{status:416});
      return new Response(blob.slice(start,end+1),{status:206,headers:{'Content-Type':'audio/mpeg','Accept-Ranges':'bytes','Content-Length':String(end-start+1),'Content-Range':'bytes '+start+'-'+end+'/'+blob.size}});
    })());return;
  }
  if(FILES.includes(u.pathname))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(u.pathname))||fetch(e.request)));
});
`;
fs.writeFileSync(path.join(dir,'sw.js'),sw);
fs.writeFileSync(path.join(dir,'version.json'),JSON.stringify({name,version:require('../app.json').expo.version,channel:process.env.MUSEUM_CHANNEL||'test',build:cache,commit:process.env.GITHUB_SHA||null},null,2));
console.log('PWA',name,cache,assets.length,'assets');

