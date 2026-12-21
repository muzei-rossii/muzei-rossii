// Installable Test Museum PWA. Build only on development.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const [dir, rawBase = ''] = process.argv.slice(2);
const base = rawBase.replace(/\/$/, '');
const name = require('../app.json').expo.name;
const root = base + '/';
fs.copyFileSync(path.join(__dirname, '../assets/images/icon.png'), path.join(dir,'apple-touch-icon.png'));
const manifest = {id: root, name, short_name: name, start_url: root, scope: root, display:'standalone',background_color:'#141416',theme_color:'#141416',icons:[{src:root+'apple-touch-icon.png',sizes:'1024x1024',type:'image/png',purpose:'any'}]};
fs.writeFileSync(path.join(dir,'manifest.json'), JSON.stringify(manifest,null,2));
const index = path.join(dir,'index.html');
const tags = '<link rel="manifest" href="'+root+'manifest.json"><link rel="apple-touch-icon" href="'+root+'apple-touch-icon.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="'+name+'"><meta name="theme-color" content="#141416">';
const register = '<script>if("serviceWorker" in navigator){window.addEventListener("load",()=>navigator.serviceWorker.register('+JSON.stringify(root+'sw.js')+').catch(console.warn));}</script>';
const html = fs.readFileSync(index,'utf8').replace('</head>',tags+register+'</head>');
fs.writeFileSync(index,html);
fs.writeFileSync(path.join(dir,'404.html'),html);
function walk(folder, prefix='') {return fs.readdirSync(folder,{withFileTypes:true}).flatMap(e=> e.isDirectory()? (e.name==='content'?[]:walk(path.join(folder,e.name),prefix+e.name+'/')) : (/\.(map|txt)$/.test(e.name)||e.name==='sw.js'?[]:[prefix+e.name]));}
const assets=walk(dir).sort();
const hash=crypto.createHash('sha256'); for(const f of assets)hash.update(fs.readFileSync(path.join(dir,f)));
const cache='test-museum-shell-'+hash.digest('hex').slice(0,16);
const sw = `
const CACHE = ${JSON.stringify(cache)};
const ROOT = ${JSON.stringify(root)};
const FILES = ${JSON.stringify(assets.map(f=>root+f))};
self.addEventListener('install', e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES))));
self.addEventListener('activate', e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith('test-museum-shell-')&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch', e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||!u.pathname.startsWith(ROOT))return;
  if(u.pathname.startsWith(ROOT+'content/'))return;
  if(e.request.mode==='navigate'){e.respondWith(fetch(e.request).catch(()=>caches.open(CACHE).then(c=>c.match(ROOT+'index.html'))));return;}
  if(FILES.includes(u.pathname))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(u.pathname))||fetch(e.request)));
});
`;
fs.writeFileSync(path.join(dir,'sw.js'),sw);
console.log('PWA',name,cache,assets.length,'assets');
