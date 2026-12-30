'use strict';
process.umask(0o077);
const http=require('node:http'), fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const QR=require('qrcode');
const {isPack,isCatalog}=require('../src/data/validate.ts');
const root=path.resolve(__dirname,'..'), web=path.resolve(process.env.WEB_ROOT||path.join(root,'dist'));
const db=new DatabaseSync(process.env.MUSEUM_DB||path.join(__dirname,'museum.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS museums(id TEXT PRIMARY KEY,draft TEXT NOT NULL,published TEXT,revision INTEGER NOT NULL DEFAULT 0); CREATE TABLE IF NOT EXISTS users(login TEXT PRIMARY KEY,hash TEXT NOT NULL,role TEXT NOT NULL,mid TEXT); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,login TEXT,expires INTEGER); CREATE TABLE IF NOT EXISTS revisions(id INTEGER PRIMARY KEY,mid TEXT,actor TEXT,action TEXT,created TEXT,pack TEXT); CREATE TABLE IF NOT EXISTS codes(code TEXT PRIMARY KEY,mid TEXT,expires INTEGER,used INTEGER DEFAULT 0); CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY,mid TEXT,kind TEXT,item TEXT,day TEXT); CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY,mid TEXT,contact TEXT,body TEXT,status TEXT DEFAULT 'new',created TEXT); CREATE TABLE IF NOT EXISTS staff_invites(digest TEXT PRIMARY KEY,mid TEXT NOT NULL,role TEXT NOT NULL,created_by TEXT NOT NULL,expires INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS reviews(mid TEXT PRIMARY KEY,revision INTEGER NOT NULL,actor TEXT NOT NULL,created TEXT NOT NULL);`);
// Additive tables preserve compatibility with the earlier cabinet and existing accounts.
db.exec(`CREATE TABLE IF NOT EXISTS staff_last_login(login TEXT PRIMARY KEY, created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS staff_audit(id INTEGER PRIMARY KEY, mid TEXT NOT NULL, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL, created TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS staff_audit_museum ON staff_audit(mid,id);`);
const base=JSON.parse(fs.readFileSync(path.join(root,'content/catalog.json')));
const q=(sql,...args)=>db.prepare(sql).get(...args),all=(sql,...args)=>db.prepare(sql).all(...args),run=(sql,...args)=>db.prepare(sql).run(...args);
function audit(mid,actor,action,target){if(mid)run('INSERT INTO staff_audit(mid,actor,action,target,created) VALUES(?,?,?,?,?)',mid,actor,action,target,iso())}
function transaction(work){db.exec('BEGIN IMMEDIATE');try{const result=work();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}
// Check the revision under the same lock as the history and draft writes.
function withRevision(mid,revision,change){
 db.exec('BEGIN IMMEDIATE');
 try{
  const fresh=q('SELECT * FROM museums WHERE id=?',mid);
  if(!fresh||revision!==fresh.revision)error(409,'Данные обновились. Откройте свежую версию в другой вкладке и сравните изменения.');
  const result=change(fresh);
  db.exec('COMMIT');
  return result;
 }catch(e){db.exec('ROLLBACK');throw e}
}
const hash=(p,s=crypto.randomBytes(16).toString('hex'))=>s+':'+crypto.scryptSync(p,s,64).toString('hex');
const valid=(p,h)=>{try{return crypto.timingSafeEqual(Buffer.from(hash(p,h.split(':')[0])),Buffer.from(h))}catch{return false}};
const pw=process.env.MUSEUM_ADMIN_PASSWORD;
const PROXY=process.env.HTTPS_PROXY_MODE==='1';
const publicOrigin=process.env.MUSEUM_PUBLIC_ORIGIN;
if(publicOrigin&&(!/^https:\/\/[^/]+$/i.test(publicOrigin)||new URL(publicOrigin).origin!==publicOrigin))throw Error('MUSEUM_PUBLIC_ORIGIN must be an HTTPS origin without a trailing slash');
const origin=req=>publicOrigin||('http'+(PROXY?'s':'')+'://'+req.headers.host);
// Only the two official visitor distribution hosts may call anonymous public APIs.
// Cabinet login, drafts, users, invites, audit and analytics remain same-origin.
const visitorOrigins=new Set(['https://muzei-rossii.github.io','https://muzei-rossii.gitverse.site']);
const visitorWrites=new Set(['/api/event','/api/rating','/api/redeem','/api/request']);
const visitorRead=p=>p==='/api/status'||p==='/content/catalog.json'||/^\/content\/museums\/[a-z0-9_-]+\/pack\.json$/i.test(p);
function permitVisitorCors(res,requestOrigin){res.setHeader('Access-Control-Allow-Origin',requestOrigin);res.setHeader('Vary','Origin');}

const maxMedia=32_000_000,maxImage=12_000_000;
const mediaQuota=Number(process.env.MUSEUM_MEDIA_QUOTA_BYTES||2_000_000_000);
if(!Number.isSafeInteger(mediaQuota)||mediaQuota<maxMedia)throw Error('Invalid MUSEUM_MEDIA_QUOTA_BYTES');
const newPassword=p=>typeof p==='string'&&p.length>=9&&p.length<=256;
if(!q('SELECT login FROM users LIMIT 1')){if(!newPassword(pw))throw new Error('Set MUSEUM_ADMIN_PASSWORD (at least 9 characters) before first run.');run('INSERT INTO users VALUES (?,?,?,?)','admin',hash(pw),'platform',null)}
for(const m of base.museums){const f=path.join(root,'content/museums',m.id,'pack.json');if(fs.existsSync(f)){const p=fs.readFileSync(f,'utf8');run('INSERT OR IGNORE INTO museums(id,draft,published,revision) VALUES(?,?,?,?)',m.id,p,p,JSON.parse(p).version)}}
function json(res,n,data){res.writeHead(n,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data))}
function error(n,m){throw Object.assign(new Error(m),{status:n})}
async function readBytes(req,limit){let a=[],n=0;for await(const s of req){n+=s.length;if(n>limit)error(413,'Слишком большой файл');a.push(s)}return Buffer.concat(a)}
async function body(req){const bytes=await readBytes(req,2_000_000);try{const data=JSON.parse(bytes.toString()||'{}');if(!data||typeof data!=='object'||Array.isArray(data))throw Error();return data}catch{error(400,'Некорректный JSON')}}
function auth(req){const token=(req.headers.cookie||'').match(/(?:^|; )museum_session=([a-f0-9]{64})/);return token&&q('SELECT users.* FROM sessions JOIN users USING(login) WHERE token=? AND expires>?',token[1],Date.now())}
function requireUser(req,mid,roles){const u=auth(req);if(!u)error(401,'Войдите в кабинет');if(u.role!=='platform'&&(u.mid!==mid||!roles.includes(u.role)))error(403,'Недостаточно прав');return u}
const safeId=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x)&&!['constructor','prototype','__proto__'].includes(x.toLowerCase());
const iso=()=>new Date().toISOString();
const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Moscow',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function catalog(){const records=all('SELECT * FROM museums WHERE published IS NOT NULL');let m=base.museums.map(x=>({...x}));for(const r of records){const p=JSON.parse(r.published);const item={...p.museum,connected:true,packVersion:p.version,packBytes:Buffer.byteLength(r.published),tours:p.tours.filter(t=>t.stops.some(id=>p.exhibits.some(e=>e.id===id&&e.available!==false))).length,hasKids:p.exhibits.some(e=>e.text.kid),exhibitions:p.exhibitions,exhibits:p.exhibits.map(e=>({id:e.id,title:e.title,available:e.available,visitKind:e.visitKind}))};m=m.filter(x=>x.id!==item.id);m.push(item)}return {...base,updated:day(),museums:m}}
function mediaSources(pack){
 const images=[pack.museum.cover?.src,...pack.halls.map(h=>h.plan),...pack.exhibitions.map(e=>e.cover?.src),...pack.exhibits.flatMap(e=>e.photos.map(p=>p.src))];
 const tracks=pack.exhibits.flatMap(e=>Object.values(e.audio||{}));
 return {images,tracks};
}
const loginAttempts=new Map();
const dummyHash=hash(crypto.randomBytes(32).toString('hex'));
const inviteDigest=token=>crypto.createHash('sha256').update(token).digest('hex');
function mediaExtension(type){return {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','audio/mpeg':'mp3'}[type]}
function storeMedia(mid,type,bytes){
 const ext=mediaExtension(type);if(!ext)error(415,'Поддерживаются JPG, PNG, WebP и MP3');
 if(!bytes.length||bytes.length>(ext==='mp3'?maxMedia:maxImage))error(413,'Фото до 12 МБ, MP3 до 32 МБ');
 const signature=bytes.subarray(0,12).toString('hex');
 const matches={jpg:signature.startsWith('ffd8ff'),png:signature.startsWith('89504e470d0a1a0a'),webp:signature.startsWith('52494646')&&signature.endsWith('57454250'),mp3:signature.startsWith('494433')||(bytes[0]===255&&(bytes[1]&224)===224)};
 if(!matches[ext])error(400,'Содержимое файла не соответствует формату');
 const dir=path.join(mediaRoot,mid);fs.mkdirSync(dir,{recursive:true});
 const size=fs.readdirSync(dir).reduce((n,f)=>n+fs.statSync(path.join(dir,f)).size,0);
 if(size+bytes.length>mediaQuota)error(413,'Исчерпан лимит хранения музея. Обратитесь к администратору.');
 const id=crypto.randomBytes(16).toString('hex')+'.'+ext;fs.writeFileSync(path.join(dir,id),bytes,{flag:'wx'});
 return {src:'media/'+id};
}
const mediaRoot=path.resolve(process.env.MUSEUM_MEDIA||path.join(__dirname,'media'));fs.mkdirSync(mediaRoot,{recursive:true});

const types={'.html':'text/html; charset=utf-8','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.mp3':'audio/mpeg','.ico':'image/x-icon','.woff2':'font/woff2','.ttf':'font/ttf','.webp':'image/webp'};
function serve(res,folder,file,req){
 const full=path.resolve(folder,file);
 if(!full.startsWith(folder+path.sep)||!fs.existsSync(full)||!fs.statSync(full).isFile())return false;
 const size=fs.statSync(full).size,headers={'Content-Type':types[path.extname(full)]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':folder===mediaRoot||folder===__dirname?'private, no-store':'no-cache','X-Robots-Tag':'noindex, nofollow'};
 const range=req?.headers.range;
 if(folder===mediaRoot&&range){
  const m=/^bytes=(\d*)-(\d*)$/.exec(range);let start,end;
  if(m&&(m[1]||m[2])){start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]));end=m[1]&&m[2]?Math.min(size-1,Number(m[2])):size-1}
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});res.end();return true}
  res.writeHead(206,{...headers,'Accept-Ranges':'bytes','Content-Range':'bytes '+start+'-'+end+'/'+size,'Content-Length':end-start+1});fs.createReadStream(full,{start,end}).pipe(res);return true
 }
 res.writeHead(200,{...headers,'Content-Length':size,...(folder===mediaRoot?{'Accept-Ranges':'bytes'}:{})});
 if(req?.method==='HEAD')res.end();else fs.createReadStream(full).pipe(res);return true
}
const quotas=new Map();
setInterval(()=>{
 const now=Date.now();
 for(const map of [quotas,loginAttempts])for(const [k,v] of map)if(now-v.t>600000)map.delete(k);
 run('DELETE FROM sessions WHERE expires<=?',now);
 run('DELETE FROM codes WHERE expires<=? OR used=1',now);
 run('DELETE FROM staff_invites WHERE expires<=?',now);
},600000).unref();
const server=http.createServer({requestTimeout:120000,headersTimeout:15000,maxHeaderSize:16384},async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost'),p=url.pathname,m=req.method;
 res.setHeader('X-Frame-Options','DENY');
 if(p.startsWith('/cabinet'))res.setHeader('Cache-Control','no-store');
 res.setHeader('Referrer-Policy','no-referrer');
 if(p.startsWith('/cabinet'))res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'");
 const client=process.env.HTTPS_PROXY_MODE==='1'&&req.socket.remoteAddress==='127.0.0.1'&&req.headers['x-real-ip']||req.socket.remoteAddress;
 const foreignVisitor=visitorOrigins.has(req.headers.origin),visitorWrite=foreignVisitor&&visitorWrites.has(p);
 if(m==='OPTIONS'&&visitorWrite){
   const requestedMethod=req.headers['access-control-request-method'];
   const requestedHeaders=String(req.headers['access-control-request-headers']||'').toLowerCase().split(',').map(h=>h.trim()).filter(Boolean);
   if(requestedMethod!=='POST'||requestedHeaders.some(h=>h!=='content-type'))error(403,'Недопустимый запрос');
   permitVisitorCors(res,req.headers.origin);res.setHeader('Access-Control-Allow-Methods','POST');res.setHeader('Access-Control-Allow-Headers','Content-Type');res.setHeader('Access-Control-Max-Age','600');res.writeHead(204);return res.end();
 }
 if(foreignVisitor&&((m==='GET'&&visitorRead(p))||(m==='POST'&&visitorWrite)))permitVisitorCors(res,req.headers.origin);
 if(m!=='GET'&&m!=='HEAD'&&req.headers.origin&&req.headers.origin!==origin(req)&&!(m==='POST'&&visitorWrite))error(403,'Недопустимый источник');
 if(p.startsWith('/api/')&&!['GET','HEAD'].includes(m)){
 if(req.headers['sec-fetch-site']==='cross-site'&&!(m==='POST'&&visitorWrite))error(403,'Недопустимый источник');
 const upload=m==='POST'&&/^\/api\/museum\/[^/]+\/media$/.test(p)&&mediaExtension(req.headers['content-type']);
 if(Number(req.headers['content-length'])>(upload?maxMedia:2000000))error(413,'Слишком большой файл');
 const max=new Map([['/api/rating',10],['/api/request',5],['/api/event',120],['/api/redeem',20],['/api/register',5],['/api/invite-info',20]]).get(p);
 if(max){const key=p+client,now=Date.now();let v=quotas.get(key);if(!v||now-v.t>=60000)v={n:0,t:now};quotas.set(key,v);if(++v.n>max)error(429,'Попробуйте через минуту')}
 }
 if(p==='/api/status'&&m==='GET')return json(res,200,{museumCabinet:true});
 if(p==='/api/login'&&m==='POST'){const key=client,old=loginAttempts.get(key)||{n:0,t:Date.now()};if(Date.now()-old.t>600000){old.n=0;old.t=Date.now()}if(old.n>=12)error(429,'Попробуйте позже');old.n++;loginAttempts.set(key,old);const b=await body(req),u=q('SELECT * FROM users WHERE login=?',typeof b.login==='string'&&b.login.length<=64?b.login:'');const matches=typeof b.password==='string'&&b.password.length<=256&&valid(b.password,u?.hash||dummyHash);if(!u||!matches)error(401,'Неверный логин или пароль');loginAttempts.delete(key);const token=crypto.randomBytes(32).toString('hex');transaction(()=>{run('INSERT INTO sessions VALUES (?,?,?)',token,u.login,Date.now()+43200000);run('INSERT OR REPLACE INTO staff_last_login VALUES(?,?)',u.login,iso());audit(u.mid,u.login,'login',u.login)});res.setHeader('Set-Cookie','museum_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'+(process.env.HTTPS_PROXY_MODE==='1'?'; Secure':''));return json(res,200,{login:u.login,role:u.role,mid:u.mid})}
 // Invitation details are available only to a bearer of the one-use token.
 if(p==='/api/invite-info'&&m==='POST'){
  const b=await body(req);
  if(typeof b.token!=='string'||!/^[a-f0-9]{64}$/.test(b.token))error(400,'Вставьте полную ссылку или код приглашения');
  const invitation=q('SELECT staff_invites.role,staff_invites.expires,museums.draft FROM staff_invites JOIN museums ON museums.id=staff_invites.mid WHERE digest=? AND expires>?',inviteDigest(b.token),Date.now());
  if(!invitation||!['editor','analyst'].includes(invitation.role))error(400,'Приглашение недействительно, уже использовано или истекло');
  return json(res,200,{museum:JSON.parse(invitation.draft).museum.name,role:invitation.role,expires:invitation.expires});
 }
 if(p==='/api/register'&&m==='POST'){
 const b=await body(req);
 if(typeof b.token!=='string'||!/^[a-f0-9]{64}$/.test(b.token)||!safeId(b.login)||!newPassword(b.password))error(400,'Проверьте код приглашения, логин и пароль (9–256 символов)');
 const digest=inviteDigest(b.token),session=crypto.randomBytes(32).toString('hex');
 db.exec('BEGIN IMMEDIATE');
 try{
  const invitation=q('SELECT * FROM staff_invites WHERE digest=? AND expires>?',digest,Date.now());
  if(!invitation||!['editor','analyst'].includes(invitation.role)||!q('SELECT id FROM museums WHERE id=?',invitation.mid))error(400,'Приглашение недействительно или истекло');
  if(q('SELECT login FROM users WHERE login=?',b.login))error(400,'Логин недоступен');
  run('INSERT INTO users VALUES(?,?,?,?)',b.login,hash(b.password),invitation.role,invitation.mid);
  run('DELETE FROM staff_invites WHERE digest=?',digest);audit(invitation.mid,b.login,'register',invitation.role);
  run('INSERT INTO sessions VALUES (?,?,?)',session,b.login,Date.now()+43200000);
  run('INSERT OR REPLACE INTO staff_last_login VALUES(?,?)',b.login,iso());
  audit(invitation.mid,b.login,'login',b.login);
  // Switching accounts on this browser ends only its previous session.
  const prior=(req.headers.cookie||'').match(/(?:^|; )museum_session=([a-f0-9]{64})/);
  if(prior)run('DELETE FROM sessions WHERE token=?',prior[1]);
  db.exec('COMMIT');
 }catch(e){db.exec('ROLLBACK');throw e}
 res.setHeader('Set-Cookie','museum_session='+session+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200'+(PROXY?'; Secure':''));
 return json(res,201,{ok:true})
 }
 if(p==='/api/logout'&&m==='POST'){const token=(req.headers.cookie||'').match(/museum_session=([a-f0-9]{64})/);if(token)run('DELETE FROM sessions WHERE token=?',token[1]);res.setHeader('Set-Cookie','museum_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict'+(process.env.HTTPS_PROXY_MODE==='1'?'; Secure':''));return json(res,200,{ok:true})}
 if(p==='/api/password'&&m==='POST'){
 let u=auth(req);if(!u)error(401,'Войдите');
 const b=await body(req);u=auth(req);if(!u)error(401,'Войдите');
 if(typeof b.current!=='string'||b.current.length>256||!valid(b.current,u.hash))error(400,'Неверный текущий пароль');
 if(!newPassword(b.password)||b.password===b.current)error(400,'Новый пароль: 9–256 символов, отличный от прежнего');
 db.exec('BEGIN IMMEDIATE');try{run('UPDATE users SET hash=? WHERE login=?',hash(b.password),u.login);run('DELETE FROM sessions WHERE login=?',u.login);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 res.setHeader('Set-Cookie','museum_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict'+(PROXY?'; Secure':''));return json(res,200,{ok:true})
 }
 if(p==='/api/me'&&m==='GET'){let u=auth(req);if(!u)error(401,'Войдите');return json(res,200,{login:u.login,role:u.role,mid:u.mid,museums:all('SELECT id,draft FROM museums').filter(x=>u.role==='platform'||x.id===u.mid).map(x=>({id:x.id,name:JSON.parse(x.draft).museum.name}))})}
 if(p==='/content/catalog.json'&&m==='GET')return json(res,200,catalog());
 let match=p.match(/^\/content\/museums\/([^/]+)\/pack.json$/);if(match&&m==='GET'){const row=q('SELECT published FROM museums WHERE id=?',match[1]);if(!row?.published)error(404,'Нет опубликованного пакета');return json(res,200,JSON.parse(row.published))}
 if(p==='/api/redeem'&&m==='POST'){const b=await body(req);if(!safeId(b.mid)||typeof b.code!=='string'||!/^[a-f0-9]{32}$/.test(b.code))error(400,'Неверный код');const r=run('UPDATE codes SET used=1 WHERE code=? AND mid=? AND used=0 AND expires>?',b.code,b.mid,Date.now());if(!r.changes)error(400,'Код истёк или уже использован');run('INSERT INTO events VALUES(?,?,?,?,?)',crypto.randomUUID(),b.mid,'visit','',day());return json(res,200,{ok:true})}
 if(p==='/api/rating'&&m==='POST'){
   const b=await body(req);
   if(!safeId(b.mid)||!safeId(b.tour)||!safeId(b.id)||!Number.isInteger(b.rating)||b.rating<1||b.rating>5||
      !['','Понятный рассказ','Удобный маршрут','Проблема со звуком','Трудно найти предмет','Слишком длинно'].includes(b.reason))
     error(400,'Проверьте оценку');
   const pack=q('SELECT published FROM museums WHERE id=?',b.mid);
   if(!pack?.published||!JSON.parse(pack.published).tours.some(t=>t.id===b.tour))error(404,'Маршрут не найден');
   run('INSERT OR IGNORE INTO events VALUES(?,?,?,?,?)',b.id,b.mid,'rating',JSON.stringify([b.tour,b.rating,b.reason]),day());
   return json(res,200,{ok:true})
 }
 if(p==='/api/event'&&m==='POST'){const b=await body(req);if(!safeId(b.mid)||!['exhibit','tour','thread','exhibition','duration'].includes(b.kind)||(b.kind==='duration'&&(!/^[1-9][0-9]{0,2}$/.test(b.item)||Number(b.item)>360))||!safeId(b.id)||typeof b.item!=='string'||b.item.length>200||!q('SELECT id FROM museums WHERE id=? AND published IS NOT NULL',b.mid))error(400,'Некорректное событие');run('INSERT OR IGNORE INTO events VALUES(?,?,?,?,?)',b.id,b.mid,b.kind,b.item,day());return json(res,200,{ok:true})}
 if(p==='/api/request'&&m==='POST'){const b=await body(req);if(typeof b.contact!=='string'||b.contact.length>200||typeof b.body!=='string'||b.body.length>3000||!b.body.trim())error(400,'Заполните обращение');run('INSERT INTO requests(mid,contact,body,created) VALUES(?,?,?,?)',String(b.mid||'').slice(0,64),b.contact,b.body,iso());return json(res,200,{ok:true})}
 if(p==='/api/requests'){requireUser(req,null,[]);if(m==='PATCH'){const b=await body(req);requireUser(req,null,[]);if(!['review','closed'].includes(b.status))error(400,'Недопустимый статус');run('UPDATE requests SET status=? WHERE id=?',b.status,Number(b.id));return json(res,200,{ok:true})}return json(res,200,all('SELECT * FROM requests ORDER BY id DESC'))}
 if(p==='/api/platform'&&m==='GET'){
 requireUser(req,null,[]);
 return json(res,200,all('SELECT id,draft,published,revision FROM museums ORDER BY id').map(r=>{
  const d=JSON.parse(r.draft),pub=r.published?JSON.parse(r.published):null;
  return {id:r.id,name:d.museum.name,city:d.museum.city,exhibits:d.exhibits.length,staff:q('SELECT count(*) n FROM users WHERE mid=?',r.id).n,events:q('SELECT count(*) n FROM events WHERE mid=?',r.id).n,publishedVersion:pub?.version??null,changed:!r.published||r.draft!==r.published,review:q('SELECT actor,created FROM reviews WHERE mid=? AND revision=?',r.id,r.revision)||null};
 }));
 }
 if(p==='/api/museums'&&m==='POST'){requireUser(req,null,[]);const b=await body(req);requireUser(req,null,[]);if(b.lat===''||b.lon===''||b.lat==null||b.lon==null)error(400,'Укажите координаты');if(!safeId(b.id)||q('SELECT id FROM museums WHERE id=?',b.id))error(400,'Идентификатор недоступен');const pack={formatVersion:1,version:1,museum:{id:b.id,name:b.name,city:b.city,address:b.address,lat:Number(b.lat),lon:Number(b.lon)},halls:[],exhibits:[],tours:[],exhibitions:[]};if(!isPack(pack,b.id))error(400,'Проверьте название, адрес и координаты');run('INSERT INTO museums(id,draft) VALUES(?,?)',b.id,JSON.stringify(pack));return json(res,201,{ok:true})}
 match=p.match(/^\/api\/museum\/([^/]+)\/(draft|publish|review|history|restore|staff|staff-audit|invites|codes|qr|media|analytics)$/);
 if(match){const [,mid,action]=match,r=q('SELECT * FROM museums WHERE id=?',mid);if(!r)error(404,'Музей не найден');const u=requireUser(req,mid,action==='analytics'?['manager','editor','analyst']:['manager','editor']);if(action==='draft'&&m==='GET')return json(res,200,{pack:JSON.parse(r.draft),revision:r.revision,published:!!r.published,publishedVersion:r.published?JSON.parse(r.published).version:null,changed:!r.published||r.draft!==r.published,lastSaved:q('SELECT created FROM revisions WHERE mid=? ORDER BY id DESC LIMIT 1',mid)?.created??null,review:q('SELECT * FROM reviews WHERE mid=? AND revision=?',mid,r.revision)||null});
 if(action==='draft'&&m==='PUT'){
  const b=await body(req),actor=requireUser(req,mid,['manager','editor']);if(!isPack(b.pack,mid))error(400,'Проверьте обязательные поля, ссылки, даты, уникальность ID');
  if(!Number.isInteger(b.revision)||b.revision<0)error(400,'Не указана версия черновика');
  const payload=JSON.stringify(b.pack),fresh=q('SELECT * FROM museums WHERE id=?',mid);
  // A retry after a lost response must not create another revision or conflict.
  if(fresh.draft===payload&&b.revision<=fresh.revision)return json(res,200,{revision:fresh.revision,changed:!fresh.published||payload!==fresh.published,duplicate:true});
  return json(res,200,withRevision(mid,b.revision,r=>{run('UPDATE museums SET draft=?,revision=revision+1 WHERE id=?',payload,mid);run('INSERT INTO revisions(mid,actor,action,created,pack) VALUES(?,?,?,?,?)',mid,actor.login,'draft',iso(),r.draft);return {revision:r.revision+1,changed:!r.published||payload!==r.published}}))
 }
 if(action==='review'&&m==='POST'){const b=await body(req),actor=requireUser(req,mid,['manager','editor']);return json(res,200,withRevision(mid,b.revision,r=>{
 const review={mid,revision:r.revision,actor:actor.login,created:iso()};
 run('INSERT OR REPLACE INTO reviews(mid,revision,actor,created) VALUES(?,?,?,?)',mid,r.revision,actor.login,review.created);return review;
 }))}
 if(action==='publish'&&m==='POST'){if(u.role==='editor')error(403,'Публикует только администратор музея');const b=await body(req),actor=requireUser(req,mid,['manager']);return json(res,200,withRevision(mid,b.revision,r=>{const pack=JSON.parse(r.draft);if(!isPack(pack,mid))error(400,'Некорректный пакет');
 const {images,tracks}=mediaSources(pack);
 for(const [sources,pattern] of [[images,/\.(jpg|webp|png)$/],[tracks,/\.mp3$/]]){
   for(const src of sources.filter(Boolean)){
     if(/^https:\/\//i.test(src))continue;
     if(!/^media\/[a-f0-9]{32}\.[a-z0-9]+$/.test(src)||!pattern.test(src)||!fs.statSync(path.join(mediaRoot,mid,src.slice(6)),{throwIfNoEntry:false})?.size)
       error(400,'Не найден файл или неверный формат: '+src);
   }
 }
 pack.version=Math.max(pack.version,JSON.parse(r.published||'{"version":0}').version+1);const value=JSON.stringify(pack);run('UPDATE museums SET published=?,draft=?,revision=revision+1 WHERE id=?',value,value,mid);run('INSERT INTO revisions(mid,actor,action,created,pack) VALUES(?,?,?,?,?)',mid,actor.login,'publish',iso(),value);return {revision:r.revision+1,pack}}))}
 if(action==='history'&&m==='GET')return json(res,200,all('SELECT id,actor,action,created FROM revisions WHERE mid=? ORDER BY id DESC LIMIT 100',mid))
 if(action==='restore'&&m==='POST'){const b=await body(req),actor=requireUser(req,mid,['manager','editor']),v=q('SELECT pack FROM revisions WHERE mid=? AND id=?',mid,Number(b.id));if(!v)error(404,'Версия не найдена');return json(res,200,withRevision(mid,b.revision,r=>{run('INSERT INTO revisions(mid,actor,action,created,pack) VALUES(?,?,?,?,?)',mid,actor.login,'before restore',iso(),r.draft);run('UPDATE museums SET draft=?,revision=revision+1 WHERE id=?',v.pack,mid);return {ok:true,revision:r.revision+1}}))}
 if(action==='invites'){
 if(!['platform','manager'].includes(u.role))error(403,'Только администратор музея');
 if(m==='GET')return json(res,200,all('SELECT digest AS id,role,created_by,expires FROM staff_invites WHERE mid=? AND expires>? ORDER BY expires DESC',mid,Date.now()));
 const b=await body(req),actor=requireUser(req,mid,['manager']);
 if(m==='DELETE'){if(typeof b.id!=='string'||!/^[a-f0-9]{64}$/.test(b.id))error(400,'Некорректное приглашение');transaction(()=>{if(run('DELETE FROM staff_invites WHERE digest=? AND mid=?',b.id,mid).changes)audit(mid,actor.login,'invite_revoke','')});return json(res,200,{ok:true})}
 if(m!=='POST')error(405,'Метод недоступен');
 const role=b.role??'analyst';
 if(!['editor','analyst'].includes(role))error(400,'Недопустимая роль');
 if(q('SELECT count(*) n FROM staff_invites WHERE mid=? AND expires>?',mid,Date.now()).n>=20)error(429,'Слишком много действующих приглашений');
 const token=crypto.randomBytes(32).toString('hex'),expires=Date.now()+86400000;
 transaction(()=>{run('INSERT INTO staff_invites VALUES(?,?,?,?,?)',inviteDigest(token),mid,role,actor.login,expires);audit(mid,actor.login,'invite',role)});
 return json(res,201,{token,expires,id:inviteDigest(token)})
 }
 if(action==='staff-audit'){if(!['platform','manager'].includes(u.role))error(403,'Только администратор музея');if(m!=='GET')error(405,'Метод недоступен');return json(res,200,all('SELECT actor,action,target,created FROM staff_audit WHERE mid=? ORDER BY id DESC LIMIT 100',mid))}
 if(action==='staff'){if(u.role==='editor')error(403,'Только администратор музея');if(m==='GET')return json(res,200,all('SELECT users.login,role,staff_last_login.created AS lastLogin FROM users LEFT JOIN staff_last_login USING(login) WHERE mid=? ORDER BY users.login',mid));const b=await body(req);
 // Authorize again after asynchronous request parsing, before mutating staff.
 const actor=requireUser(req,mid,['manager']);
 if(m==='PUT'){
 const target=q('SELECT role FROM users WHERE login=? AND mid=?',String(b.login),mid);
 if(!target||target.role==='platform'||actor.login===b.login||(target.role==='manager'&&actor.role!=='platform'))error(403,'Недостаточно прав');
 if(b.operation==='endSessions'){transaction(()=>{run('DELETE FROM sessions WHERE login=?',b.login);audit(mid,actor.login,'end_sessions',b.login)});return json(res,200,{ok:true})}
 if(b.operation!=='role'||!['manager','editor','analyst'].includes(b.role))error(400,'Недопустимая роль');
 if(b.role==='manager'&&actor.role!=='platform')error(403,'Руководителя назначает администратор платформы');
 if(target.role!==b.role)transaction(()=>{run('UPDATE users SET role=? WHERE login=? AND mid=?',b.role,b.login,mid);run('DELETE FROM sessions WHERE login=?',b.login);run('DELETE FROM staff_invites WHERE created_by=? AND mid=?',b.login,mid);audit(mid,actor.login,'role',b.login+' ('+target.role+' → '+b.role+')')});
 return json(res,200,{ok:true});
 }
 if(m==='DELETE'){
 const target=q('SELECT role FROM users WHERE login=? AND mid=?',String(b.login),mid);
 if(!target||target.role==='platform'||actor.login===b.login||(target.role==='manager'&&actor.role!=='platform'))error(403,'Недостаточно прав');
 db.exec('BEGIN IMMEDIATE');try{run('DELETE FROM sessions WHERE login=?',b.login);run('DELETE FROM staff_invites WHERE created_by=? AND mid=?',b.login,mid);run('DELETE FROM users WHERE login=? AND mid=?',b.login,mid);run('DELETE FROM staff_last_login WHERE login=?',b.login);audit(mid,actor.login,'revoke',b.login);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 return json(res,200,{ok:true})}
 if(m==='PATCH'){
 const target=q('SELECT role FROM users WHERE login=? AND mid=?',String(b.login),mid);
 if(!target||target.role==='platform'||actor.login===b.login||(target.role==='manager'&&actor.role!=='platform'))error(403,'Недостаточно прав');
 if(!newPassword(b.password))error(400,'Пароль: 9–256 символов');
 db.exec('BEGIN IMMEDIATE');try{run('UPDATE users SET hash=? WHERE login=? AND mid=?',hash(b.password),b.login,mid);run('DELETE FROM sessions WHERE login=?',b.login);audit(mid,actor.login,'reset',b.login);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}
 return json(res,200,{ok:true});
 }
 if(m!=='POST')error(405,'Метод недоступен');
 if(b.role==='manager'&&actor.role!=='platform')error(403,'Руководителя назначает администратор платформы');
 if(!safeId(b.login)||!['manager','editor','analyst'].includes(b.role)||typeof b.password!=='string'||b.password.length<9||b.password.length>256||q('SELECT login FROM users WHERE login=?',b.login))error(400,'Проверьте логин, роль и пароль (9+ символов)');transaction(()=>{run('INSERT INTO users VALUES(?,?,?,?)',b.login,hash(b.password),b.role,mid);audit(mid,actor.login,'create',b.login+' ('+b.role+')')});return json(res,200,{ok:true})}
 if(action==='codes'&&m==='POST'){requireUser(req,mid,['manager']);if(!r.published)error(400,'Сначала опубликуйте музей');const code=crypto.randomBytes(16).toString('hex');run('INSERT INTO codes(code,mid,expires) VALUES(?,?,?)',code,mid,Date.now()+600000);const url='/visit/'+mid+'/'+code;return json(res,200,{code,expires:600,url,qr:await QR.toDataURL(origin(req)+url,{width:512,margin:4})})}
 if(action==='media'&&m==='POST'){
 const type=req.headers['content-type'];
 if(mediaExtension(type)){const bytes=await readBytes(req,type==='audio/mpeg'?maxMedia:maxImage);requireUser(req,mid,['manager','editor']);return json(res,201,storeMedia(mid,type,bytes))}
 const b=await body(req);requireUser(req,mid,['manager','editor']);const match=typeof b.data==='string'&&b.data.match(/^data:(image\/jpeg|image\/png|image\/webp|audio\/mpeg);base64,([A-Za-z0-9+/=]+)$/);
 if(!match)error(400,'Недопустимый формат');
 return json(res,201,storeMedia(mid,match[1],Buffer.from(match[2],'base64')))
 }
 if(action==='qr'&&m==='POST'){const b=await body(req);requireUser(req,mid,['manager','editor']);if(!safeId(b.id)||!JSON.parse(r.draft).exhibits.some(x=>x.id===b.id))error(400,'Экспонат не найден');const url='/e/'+mid+'/'+b.id;return json(res,200,{url,qr:await QR.toDataURL(origin(req)+url,{width:512,margin:4})})}
 if(action==='analytics'&&m==='GET'){const pub=r.published?JSON.parse(r.published):null;return json(res,200,{
   routeTitles:Object.fromEntries((pub?.tours||[]).map(t=>[t.id,t.title])),
   exhibitTitles:Object.fromEntries((pub?.exhibits||[]).map(e=>[e.id,e.title])),
   routes:all("SELECT item,count(*) n FROM events WHERE mid=? AND kind='tour' GROUP BY item ORDER BY n DESC LIMIT 20",mid),
   minutes:q("SELECT round(avg(CAST(item AS INTEGER)),1) value,count(*) n FROM events WHERE mid=? AND kind='duration'",mid),
   scores:all("SELECT json_extract(item,'$[0]') route,round(avg(json_extract(item,'$[1]')),1) score,count(*) n FROM events WHERE mid=? AND kind='rating' GROUP BY route ORDER BY n DESC",mid),
   reasons:all("SELECT json_extract(item,'$[2]') reason,count(*) n FROM events WHERE mid=? AND kind='rating' GROUP BY reason ORDER BY n DESC",mid),
   totals:all('SELECT kind,count(*) n FROM events WHERE mid=? GROUP BY kind',mid),days:all('SELECT day,count(*) n FROM events WHERE mid=? AND kind=? GROUP BY day ORDER BY day DESC LIMIT 60',mid,'visit'),items:all('SELECT item,count(*) n FROM events WHERE mid=? AND kind=? GROUP BY item ORDER BY n DESC LIMIT 20',mid,'exhibit')});}}
 if(p.startsWith('/content/museums/')){const t=p.match(/^\/content\/museums\/([a-z0-9_-]+)\/media\/([a-f0-9]{32}\.(?:jpg|png|webp|mp3))$/i);if(t){const r=q('SELECT published FROM museums WHERE id=?',t[1]);const u=auth(req);
 const {images,tracks}=r?.published?mediaSources(JSON.parse(r.published)):{images:[],tracks:[]};
 const published=[...images,...tracks].includes('media/'+t[2]);
 const canPreview=u&&(u.role==='platform'||(u.mid===t[1]&&['editor','manager'].includes(u.role)));
 if(published||canPreview){res.setHeader('Cross-Origin-Resource-Policy',published?'cross-origin':'same-origin');if(published&&foreignVisitor)permitVisitorCors(res,req.headers.origin);if(serve(res,mediaRoot,t[1]+'/'+t[2],req))return}error(404,'Нет файла')}}
 if(p.startsWith('/api/')||p.startsWith('/content/'))error(404,'Нет такого метода');
 if(p==='/cabinet'||p==='/cabinet/')return serve(res,__dirname,'index.html');
 if(p.startsWith('/cabinet/')){if(['app.js','style.css'].includes(p.slice(9))&&serve(res,__dirname,p.slice(9)))return;error(404,'Нет файла')}
 if(serve(res,web,p.replace(/^\//,'')||'index.html'))return;
 if(serve(res,web,'index.html'))return;
 error(404,'Сначала соберите Expo');
 }catch(e){if(!res.headersSent)json(res,e.status||500,{error:e.status?e.message:'Ошибка сервера'});else res.end();if(!e.status)console.error(e)}});
server.listen(Number(process.env.PORT||8787),process.env.HOST||'127.0.0.1',()=>console.log('Museum cabinet: http://'+(process.env.HOST||'127.0.0.1')+':'+(process.env.PORT||8787)+'/cabinet/'));
