'use strict';
// Run separately from all cabinet versions. Access only through an authenticated reverse proxy.
const http = require('node:http');
const fs = require('node:fs');
const { URL } = require('node:url');
const path = require('node:path');
const versions = [
  { id: 'release', name: 'Чистовая', branch: 'cabinet-release', note: 'Стабильный кабинет' },
  { id: 'a', name: 'Версия А', branch: 'cabinet-a', note: 'Роман и ChatGPT' },
  { id: 'b', name: 'Версия Б', branch: 'cabinet-b', note: 'Друг и Claude' }
];
const repo = 'https://github.com/muzei-rossii/muzei-rossii';
const escape = s => String(s).replace(/[&<>"']/g, x => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function httpsUrl(value, originOnly=false) {
  if (!value) return null;
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.username || u.password ||
      (originOnly && u.origin !== value)) throw Error('Invalid HTTPS URL');
  return u.href;
}
function validateConfig(config) {
  if (!config.origin || !Array.isArray(config.owners) || !config.owners.length ||
      !Array.isArray(config.developers) || !config.versions) throw Error('Missing configuration');
  httpsUrl(config.origin, true);
  const owners = new Set(config.owners), developers = new Set(config.developers);
  if ([...owners,...developers].some(x => typeof x !== 'string' || !/^[a-zA-Z0-9._-]{1,64}$/.test(x)) ||
      [...owners].some(x => developers.has(x))) throw Error('Invalid account mapping');
  const targets = {};
  const origins = new Set([config.origin]);
  for (const v of versions) {
    const data = config.versions[v.id] || {};
    const ownerUrl = httpsUrl(data.ownerUrl), developerUrl = httpsUrl(data.developerUrl);
    const ownOrigins = new Set([ownerUrl,developerUrl].filter(Boolean).map(x => new URL(x).origin));
    for (const o of ownOrigins) {
      if (origins.has(o)) throw Error('Version origins must be isolated');
      origins.add(o);
    }
    // Never direct the developer to the production URL; a read-only demo mirror is required.
    if (v.id !== 'b' && ownerUrl && developerUrl && new URL(ownerUrl).origin === new URL(developerUrl).origin)
      throw Error('Editable and read-only mirrors must be separate');
    if (data.updateEnabled === true && (!ownerUrl || (v.id === 'b' && !developerUrl) || !config.updateSocket))
      throw Error('Updates require configured destinations and worker');
    targets[v.id] = {ownerUrl, developerUrl, updateEnabled: data.updateEnabled === true};
  }
  if (config.updateSocket && (typeof config.updateSocket !== 'string' || !config.updateSocket.startsWith('/run/') || path.posix.normalize(config.updateSocket) !== config.updateSocket || !config.updateSocket.endsWith('.sock')))
    throw Error('Update service must use a private Unix socket');
  return {...config,owners,developers,versions:targets};
}
function roleFor(c,user) { return c.owners.has(user) ? 'owner' : c.developers.has(user) ? 'developer' : null; }
function canUpdate(role,id) { return versions.some(v=>v.id===id) && (role==='owner' || (role==='developer'&&id==='b')); }
const stateLabels={queued:'В очереди',running:'Проверяем и обновляем',succeeded:'Обновление подтверждено',failed:'Обновление не подтверждено',interrupted:'Обновление прервано — нужна проверка'};
function page(c,role,message='',statuses={}) {
  const tiles = versions.map(v=>{
    const d=c.versions[v.id], url=role==='owner'?d.ownerUrl:d.developerUrl;
    const writable=canUpdate(role,v.id);
    return '<section><h2>'+v.name+'</h2><p>'+v.note+'</p><p class="pill">'+(writable?'Разработка':'Просмотр')+'</p>'+
      (url?'<a class="open" href="'+escape(url)+'" rel="noopener">Открыть кабинет</a>':'<p class="muted">Кабинет ещё не подключён</p>')+
      '<a class="code" href="'+repo+'/tree/'+v.branch+'" rel="noopener">Код в GitHub</a>'+
      (writable&&c.updateSocket&&d.updateEnabled?'<small role="status">'+escape(statuses[v.id]===undefined?'Состояние не подтверждено':statuses[v.id]===null?'Нет запросов':(stateLabels[statuses[v.id].state]||'Состояние неизвестно')+(statuses[v.id].commit?' · '+statuses[v.id].commit.slice(0,8):''))+'</small><form action="/update/'+v.id+'" method="post"><button '+(['queued','running','interrupted'].includes(statuses[v.id]?.state)?'disabled':'')+'>Обновить сайт</button></form><a class="code" href="/">Проверить состояние</a>':'')+
      (writable&&(!c.updateSocket||!d.updateEnabled)?'<small>Обновление сервера ещё не подключено</small>':'')+'</section>';
  }).join('');
  return '<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Версии кабинета · Музеи России</title><style>body{font-family:system-ui,sans-serif;background:#f3f5f8;color:#182b3e;margin:0}main{max-width:980px;margin:auto;padding:28px}h1{font-size:clamp(24px,4vw,36px)}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:16px}section{display:flex;flex-direction:column;gap:12px;padding:22px;border:1px solid #d5dee6;background:#fff;border-radius:16px}h2,p{margin:0}.pill{font-size:13px;font-weight:600;color:#285d67}.muted,small{color:#53677b}.open,button{padding:12px;border-radius:9px;background:#1d5560;color:#fff;text-decoration:none;text-align:center;border:0;font:inherit;cursor:pointer}.code{color:#285d67}button{width:100%;margin:0}aside{padding:12px;border:1px solid #b4ced5;background:#e8f4f4;border-radius:10px;margin-bottom:16px}a:focus-visible,button:focus-visible{outline:3px solid #e8ab3d;outline-offset:3px}</style></head><body><main><h1>Версии кабинета</h1><p>Музеи России · '+(role==='owner'?'Владелец':'Разработчик')+'</p><p style="margin:16px 0">Выберите кабинет для работы или сравнения.</p>'+(message?'<aside role="status">'+escape(message)+'</aside>':'')+'<div class="grid">'+tiles+'</div></main></body></html>';
}
function send(res,status,html) {
  res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex,nofollow'});res.end(html);
}
function queueRequest(socket,id,user,action,expectedStatus) {
  return new Promise((resolve,reject)=>{
    const payload=JSON.stringify({version:id,actor:user});
    const req=http.request({socketPath:socket,path:action,method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)},timeout:3000},res=>{
      const chunks=[];let size=0;res.on('data',chunk=>{size+=chunk.length;if(size>4096)req.destroy(Error('Queue response too large'));else chunks.push(chunk)});res.once('error',reject);res.once('end',()=>{if(res.statusCode!==expectedStatus)return reject(Error('Update service refused'));try{const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));const j=data.job;if(j!==null&&(!j||j.version!==id||!Object.hasOwn(stateLabels,j.state)||(j.commit!==null&&!/^[a-f0-9]{40}$/.test(j.commit))))throw Error('Invalid queue response');resolve(j)}catch(e){reject(e)}});
    });
    req.once('timeout',()=>req.destroy(Error('Update service timed out')));req.once('error',reject);req.end(payload);
  });
}
const requestUpdate=(socket,id,user)=>queueRequest(socket,id,user,'/queue',202);
const requestStatus=(socket,id,user)=>queueRequest(socket,id,user,'/status',200);
async function statusesFor(c,role,user,getStatus){
  const results=await Promise.all(versions.filter(v=>canUpdate(role,v.id)&&c.updateSocket&&c.versions[v.id].updateEnabled).map(async v=>{try{return [v.id,await getStatus(c.updateSocket,v.id,user)]}catch{return [v.id,undefined]}}));return Object.fromEntries(results);
}
function createHandler(c, enqueue=requestUpdate, getStatus=requestStatus) {
  return async(req,res)=>{
    // The proxy must authenticate and overwrite X-Museum-User. Never expose this socket publicly.
    const identities=req.headersDistinct?.['x-museum-user'];
    const user=identities?.length===1?identities[0]:undefined, role=roleFor(c,user);
    if(!role) return send(res,403,'Доступ запрещён');
    if(req.url==='/'&&req.method==='GET') return send(res,200,page(c,role,'',await statusesFor(c,role,user,getStatus)));
    const match=/^\/update\/(release|a|b)$/.exec(req.url);
    if(!match||req.method!=='POST') return send(res,404,'Не найдено');
    if(req.headersDistinct?.origin?.length!==1||req.headers.origin!==c.origin||!canUpdate(role,match[1])) return send(res,403,'Доступ запрещён');
    if(!c.updateSocket||!c.versions[match[1]].updateEnabled) return send(res,503,page(c,role,'Механизм обновления пока недоступен.'));
    try { const job=await enqueue(c.updateSocket,match[1],user); return send(res,202,page(c,role,'Запрос на обновление принят. Это ещё не означает, что новая версия установлена.',{[match[1]]:job})); }
    catch { return send(res,503,page(c,role,'Подтверждение очереди не получено. Если обновление прервано, дождитесь проверки администратором перед повтором.',await statusesFor(c,role,user,getStatus))); }
  };
}
if (require.main===module) {
  const config=validateConfig(JSON.parse(fs.readFileSync(process.env.MUSEUM_PORTAL_CONFIG||'/etc/museum-portal/config.json','utf8')));
  const socket=process.env.MUSEUM_PORTAL_SOCKET||'/run/museum-portal/portal.sock';
  process.umask(0o007);
  http.createServer(createHandler(config)).listen(socket);
}
module.exports={validateConfig,roleFor,canUpdate,createHandler,page};

