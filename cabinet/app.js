'use strict';
const $=s=>document.querySelector(s),root=$('#root'),esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let pending=false, saving=false, review=null, publishedVersion=null, menuOpen=false, listQuery='';
function status(){
 const label=$('#draft-state');
 if(label)label.textContent=saving?'Выполняется…':pending?'Форма изменена':dirty?'Черновик не сохранён':review?'На проверке · '+review.actor:'Черновик сохранён';
}
root.addEventListener('input',e=>{
 if(e.target.closest('#item,#edit,#guide,#links,#f-stamp')){pending=true;status()}
});
function discard(){
 if(pending&&!confirm('Закрыть форму без применения изменений?'))return false;
 pending=false;status();return true;
}
let user,mid,pack,revision,published,section='overview',selected=null,dirty=false,noticeTimer;
const labels={platform:'Все музеи',overview:'Обзор',museum:'Карточка музея',exhibits:'Экспонаты',exhibitions:'Выставки',tours:'Экскурсии',halls:'Залы и планы',links:'Нити истории',guide:'Живой гид',stamps:'Штампы и QR-коды',analytics:'Аналитика',staff:'Сотрудники',history:'История изменений',preview:'Предпросмотр',account:'Мой аккаунт',requests:'Обращения',new:'Подключить музей'};
const singular={exhibits:'экспонат',exhibitions:'выставку',tours:'экскурсию',halls:'зал'};
async function api(url,method='GET',data){let r;try{r=await fetch('/api/'+url,{method,headers:{'Content-Type':'application/json'},...(data!==undefined?{body:JSON.stringify(data)}:{})})}catch{throw Error('Нет соединения. Ваши правки остались в открытой вкладке. Попробуйте ещё раз.')}let b;try{b=await r.json()}catch{throw Error('Сервер временно недоступен. Повторите попытку.')}if(!r.ok)throw Error(b.error||'Ошибка запроса');return b}
async function persistDraft(){
 if(saving)return false;
 if(!dirty){notify('Черновик сохранён');return true}
 saving=true;root.inert=true;status();
 try{const r=await api('museum/'+mid+'/draft','PUT',{pack,revision});revision=r.revision;dirty=false;notify('Черновик сохранён');return true}
 catch(err){notify(err.message);return false}
 finally{saving=false;root.inert=false;status()}
}
function applyPending(){
 if(!pending)return true;
 const form=$('#item')||$('#edit')||$('#guide')||$('#links');
 if(form){const invalid=form.querySelector(':invalid');if(invalid){const details=invalid.closest('details');if(details)details.open=true;}if(!form.reportValidity())return false;form.requestSubmit();return !pending}
 if($('#f-stamp')){pack.museum.stamp=val('stamp').slice(0,12);mark();return true}
 return false
}
function groupFields(form,groups){
 for(const [title,keys,open] of groups){
  const nodes=keys.map(k=>form.querySelector('#f-'+k)?.closest('.field')).filter(Boolean);if(!nodes.length)continue;
  const details=document.createElement('details');details.className='form-group';details.open=open;const summary=document.createElement('summary');summary.textContent=title;details.append(summary);const inner=document.createElement('div');inner.className='fields group-fields';details.append(inner);nodes[0].before(details);for(const node of nodes)inner.append(node);
 }
}

function notify(text){const e=$('#toast');e.textContent=text;e.style.display='block';clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>e.style.display='none',4500)}
const field=(key,title,val='',type='text',extra='')=>'<div class="field"><label for="f-'+key+'">'+esc(title)+'</label>'+ (type==='textarea'?'<textarea id="f-'+key+'" name="'+key+'">'+esc(val)+'</textarea>':'<input id="f-'+key+'" name="'+key+'" type="'+type+'" value="'+esc(val)+'" '+extra+'>')+'</div>';
const select=(key,title,val,opts)=>'<div class="field"><label for="f-'+key+'">'+esc(title)+'</label><select id="f-'+key+'" name="'+key+'">'+opts.map(([k,t])=>'<option value="'+esc(k)+'" '+(k===val?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></div>';
const button=(title,act,kind='secondary')=>'<button type="button" class="'+kind+'" data-action="'+act+'">'+esc(title)+'</button>';
const card=(title,body)=>'<div class="card"><h2>'+esc(title)+'</h2>'+body+'</div>';
const unwrap=o=>Object.fromEntries(Object.entries(o).filter(([k,v])=>v!==''&&v!==undefined));
const csvList=s=>String(s||'').split(',').map(x=>x.trim()).filter(Boolean);
const val=k=>$('#f-'+k)?.value.trim()||'';
const raw=k=>$('#f-'+k)?.value||'';
const mediaUrl=src=>/^https:\/\//i.test(src)?src:src.split('/').some(x=>!x||x==='.'||x==='..')?'':'/content/museums/'+encodeURIComponent(mid)+'/'+src.split('/').map(encodeURIComponent).join('/');
const photoMarkup=src=>src?'<img class="thumb" loading="lazy" alt="Фото" src="'+esc(mediaUrl(src))+'">':'';
const download=(name,src)=>'<a class="download" download="'+esc(name)+'" href="'+esc(src)+'">Скачать PNG</a>';
const randomId=()=> 'e-'+crypto.randomUUID().slice(0,12);
function setDirty(){pending=true;status()}
function fileControls(key,multiple=false,audio=false){
 const field=$('#f-'+key),host=field?.closest('.field');if(!host)return;
 const uid='upload-'+key,allowed=audio?'audio/mpeg,.mp3':'image/jpeg,image/png,image/webp,.heic,.heif';
 const advanced=document.createElement('details');advanced.className='media-path';advanced.innerHTML='<summary>Ссылка на готовый файл (необязательно)</summary>';field.before(advanced);advanced.append(field);
 host.insertAdjacentHTML('beforeend','<div class="dropzone"><label for="'+uid+'" class="upload-label">'+(audio?'Выберите MP3 (до 32 МБ)':'Выберите фото'+(multiple?' (можно несколько)':'')+' · до 12 МБ')+'</label><input id="'+uid+'" type="file" '+(multiple?'multiple ':'')+'accept="'+allowed+'">'+(!audio?'<label class="camera-label" for="camera-'+key+'">Сделать фото</label><input class="camera-input" id="camera-'+key+'" type="file" accept="image/*" capture="environment">':'')+'<p class="muted drop-hint">Можно перетащить файл сюда</p></div><div class="upload-state" role="status" aria-live="polite"></div><button type="button" class="secondary retry-upload" hidden>Повторить неудачные</button><div class="media-preview" id="media-'+key+'"></div>');
 const preview=$('#media-'+key),progress=host.querySelector('.upload-state'),retry=host.querySelector('.retry-upload'),zone=host.querySelector('.dropzone');
 let failed=[];
 function draw(){
  const sources=multiple?csvList(field.value):[field.value.trim()].filter(Boolean);
  preview.innerHTML=sources.map((src,i)=>'<div class="media-tile">'+(audio?'<audio controls preload="none" src="'+esc(mediaUrl(src))+'"></audio>':photoMarkup(src))+'<button type="button" class="secondary" data-remove-media="'+i+'">Убрать</button></div>').join('');
 }
 preview.onclick=e=>{const b=e.target.closest('[data-remove-media]');if(!b)return;const sources=multiple?csvList(field.value):[field.value];sources.splice(Number(b.dataset.removeMedia),1);field.value=sources.join(', ');setDirty();draw()};
 field.addEventListener('change',draw);draw();
 async function prepare(file){
  if(audio)return file;
  const supported=['image/jpeg','image/png','image/webp'].includes(file.type);
  if(supported&&file.size<=1_500_000)return file;
  if(file.size>40_000_000)throw Error('Фото слишком большое (выберите до 40 МБ для преобразования)');
  try{const img=await createImageBitmap(file);const scale=Math.min(1,2400/Math.max(img.width,img.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.88));if(!blob)throw Error();return blob}catch{if(supported&&file.size<=12_000_000)return file;throw Error('Не удалось открыть фото. Выберите JPEG или PNG.')}
 }
 async function upload(files){
  if(saving||!files.length)return;
  if(!multiple)files=files.slice(0,1);
  saving=true;root.inert=true;status();let done=0;failed=[];retry.hidden=true;
  const errors=[];
  try{for(const original of files){
   progress.textContent='Загрузка '+(done+failed.length+1)+' из '+files.length+' · '+original.name;
   try{const f=await prepare(original),type=audio?'audio/mpeg':f.type;
    if(f.size>(audio?32_000_000:12_000_000))throw Error('Файл превышает лимит');
    const r=await fetch('/api/museum/'+encodeURIComponent(mid)+'/media',{method:'POST',headers:{'Content-Type':type},body:f,signal:AbortSignal.timeout(120000)});
    const result=await r.json();if(!r.ok)throw Error(result.error||'Ошибка загрузки');
    field.value=(multiple&&field.value?field.value+', ':'')+result.src;done++;setDirty();
    if(done%10===0)draw();
   }catch(err){failed.push(original);errors.push(original.name+': '+err.message)}
  }}finally{saving=false;root.inert=false;draw();status();progress.textContent='Загружено '+done+' из '+files.length+(failed.length?' · Не удалось: '+failed.length+' ('+errors.slice(0,3).join('; ')+')':'');retry.hidden=!failed.length;notify(failed.length?'Часть файлов не загружена. Успешные сохранены в форме.':'Файлы загружены. Сохраните запись.')}
 }
 $('#'+uid).onchange=e=>{const files=[...e.target.files];e.target.value='';upload(files)};
 const camera=$('#camera-'+key);if(camera)camera.onchange=e=>{const files=[...e.target.files];e.target.value='';upload(files)};
 retry.onclick=()=>upload([...failed]);
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('dragover')};
 zone.ondragleave=()=>zone.classList.remove('dragover');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('dragover');upload([...e.dataTransfer.files])};
}
function routeEditor(stops){
 const host=$('#f-stops').closest('.field');host.hidden=true;
 host.insertAdjacentHTML('afterend','<div class="field"><label for="stop-picker">Остановки экскурсии по порядку</label><div class="actions"><select id="stop-picker">'+pack.exhibits.map(e=>'<option value="'+esc(e.id)+'">'+esc(e.id+' · '+e.title)+'</option>').join('')+'</select><button type="button" id="stop-add" class="secondary">Добавить</button></div><div id="stop-list"></div></div>');
 const field=$('#f-stops'),list=$('#stop-list');let ids=[...stops];
 function draw(){field.value=ids.join(', ');list.innerHTML=ids.map((id,i)=>'<div class="stop-row"><span>'+esc((i+1)+'. '+(pack.exhibits.find(e=>e.id===id)?.title||id))+'</span><div class="stop-buttons"><button type="button" class="secondary" data-move="'+i+'/-1" aria-label="Выше" '+(!i?'disabled':'')+'>↑</button><button type="button" class="secondary" data-move="'+i+'/1" aria-label="Ниже" '+(i===ids.length-1?'disabled':'')+'>↓</button><button type="button" class="danger" data-move="'+i+'/0" aria-label="Удалить остановку">×</button></div></div>').join('')||'<p class="empty">Добавьте первую остановку.</p>'}
 $('#stop-add').onclick=()=>{const id=$('#stop-picker').value;if(id&&!ids.includes(id)){ids.push(id);setDirty();draw()}};
 list.onclick=e=>{const b=e.target.closest('[data-move]');if(!b)return;const [i,d]=b.dataset.move.split('/').map(Number);if(d){if(i+d<0||i+d>=ids.length)return;[ids[i],ids[i+d]]=[ids[i+d],ids[i]]}else ids.splice(i,1);setDirty();draw()};
 draw();
}
function optionalFields(target,keys,data){for(const k of keys)target[k]=data[k]?.trim()||undefined;return target}
function syncReview(){review=null;status()}

function login(){root.innerHTML='<div class="login"><div class="card"><div class="tag">Музеи России</div><h1 style="margin-top:12px">Кабинет музея</h1><p class="muted">Управление цифровой экспозицией, маршрутами и музейным паспортом.</p><form id="login">'+field('login','Логин','','text','required autocomplete="username"')+field('password','Пароль','','password','required autocomplete="current-password"')+'<button class="primary">Войти</button></form><hr style="border:0;border-top:1px solid #e2e3e7;margin:24px 0"><h3>Подключение музея</h3><form id="request" class="fields">'+field('contact','Служебная почта')+field('body','Название музея и сообщение','','textarea')+'<button type="submit" class="secondary">Отправить заявку</button></form></div></div>';$('#login').onsubmit=async e=>{e.preventDefault();try{await api('login','POST',{login:val('login'),password:raw('password')});await init()}catch(e){notify(e.message)}};$('#request').onsubmit=async e=>{e.preventDefault();try{await api('request','POST',{contact:val('contact'),body:val('body')});e.target.reset();notify('Заявка отправлена на проверку')}catch(e){notify(e.message)}}}
async function init(preferred){try{user=await api('me');mid=user.mid||user.museums.find(m=>m.id===preferred)?.id||user.museums[0]?.id;await load()}catch(e){login()}}
async function load(){if(mid&&user.role!=='analyst'){let r=await api('museum/'+mid+'/draft');pack=r.pack;revision=r.revision;published=r.published;publishedVersion=r.publishedVersion;review=r.review}else pack=null;section=user.role==='analyst'?'analytics':mid?'overview':'new';selected=null;dirty=false;pending=false;render()}
function mark(){pending=false;dirty=true;syncReview();notify('Изменения внесены в черновик.')}
const navGroups=[['Рабочее пространство',['platform','overview','museum']],['Содержание',['exhibits','halls','tours','links','exhibitions','guide','stamps','preview']],['Управление',['analytics','staff','history','requests','new','account']]];
function navMarkup(allowed){return navGroups.map(([title,keys])=>{const list=keys.filter(k=>allowed.includes(k));return list.length?'<div class="nav-group"><p>'+title+'</p>'+list.map(k=>'<button type="button" data-section="'+k+'" class="'+(section===k?'active':'')+'">'+labels[k]+'</button>').join('')+'</div>':''}).join('')}
function render(){const allowed=user.role==='analyst'?['analytics','account']:Object.keys(labels).filter(k=>(!['platform','requests','new'].includes(k)||user.role==='platform')&&(!['staff'].includes(k)||user.role!=='editor'));root.innerHTML='<div class="shell"><aside><div class="brand">Музеи России<span>Управление музеями</span></div><button type="button" id="nav-toggle" aria-expanded="'+menuOpen+'" aria-controls="cabinet-nav">Разделы ☰</button><select id="museum-select" aria-label="Музей">'+user.museums.map(x=>'<option value="'+esc(x.id)+'" '+(mid===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><nav id="cabinet-nav" class="'+(menuOpen?'is-open':'')+'">'+navMarkup(allowed)+'</nav><div class="logout-wrap" style="margin-top:20px">'+button('Выйти','logout')+'</div></aside><div class="content"><div class="top"><div><p class="muted">'+esc(pack?.museum.name||user.museums.find(x=>x.id===mid)?.name||'Платформа')+'</p><h1>'+labels[section]+'</h1></div><div class="actions">'+(pack&&user.role!=='analyst'?'<span class="tag">'+(published?'Опубликована версия '+publishedVersion:'Не опубликован')+'</span>'+'<span id="draft-state" role="status"></span>'+button('Сохранить черновик','save')+(user.role==='editor'?button('На проверку','review','primary'):button('Опубликовать','publish','primary')):'')+'</div></div><div id="panel"></div></div></div>';
 $('#nav-toggle').onclick=()=>{menuOpen=!menuOpen;$('#cabinet-nav').classList.toggle('is-open',menuOpen);$('#nav-toggle').setAttribute('aria-expanded',String(menuOpen))};
 $('#museum-select').onchange=async e=>{if(saving){e.target.value=mid;return}if((dirty||pending)&&!confirm('Несохранённые изменения будут потеряны. Продолжить?')){e.target.value=mid;return}const previous=mid;mid=e.target.value;try{await load()}catch(err){mid=previous;render();notify(err.message)}};
 const current=$('nav button.active');
 if(current){
  current.setAttribute('aria-current','page');
  const nav=$('nav');
  if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=current.offsetLeft-nav.offsetLeft-(nav.clientWidth-current.offsetWidth)/2;
  else if(current.offsetTop+current.offsetHeight>$('aside').clientHeight)$('aside').scrollTop=current.offsetTop-120;
 }
 status();renderPanel(); }
async function renderPanel(){const p=$('#panel');if(!p)return;p.classList.remove('editing-list');try{
 if(section==='platform'){
 const museums=await api('platform');if(section!=='platform')return;
 p.innerHTML=card('Музеи платформы','<div class="stats">'+[['Музеи',museums.length],['На проверке',museums.filter(m=>m.review).length],['Опубликованы',museums.filter(m=>m.publishedVersion).length],['События в приложении',museums.reduce((n,m)=>n+m.events,0)]].map(([k,v])=>'<div class="metric"><b>'+v+'</b>'+k+'</div>').join('')+'</div><div class="list">'+museums.map(m=>'<button type="button" class="museum-row" data-open-museum="'+esc(m.id)+'"><div><b>'+esc(m.name)+'</b><br><span>'+esc(m.city)+' · '+m.exhibits+' эксп. · '+m.staff+' сотр.</span></div><span class="tag">'+(m.review?'На проверке':m.changed?'Есть черновик':'Опубликовано')+'</span></button>').join('')+'</div>')+card('Подключение музеев',button('Добавить музей','new-museum','primary'));
 return;
 }
 if(section==='new'){p.innerHTML=card('Новый музей','<form id="new" class="fields">'+field('id','Код музея (латиница, создаётся автоматически)','m-'+crypto.randomUUID().slice(0,12),'text','required')+field('name','Название','','text','required')+field('city','Город')+field('address','Адрес')+'<div class="grid">'+field('lat','Широта','','number','step="any"')+field('lon','Долгота','','number','step="any"')+'</div><button class="primary">Создать черновик</button></form>');$('#new').onsubmit=async e=>{e.preventDefault();try{const data=Object.fromEntries(new FormData(e.target));if(!data.lat||!data.lon)throw Error('Укажите координаты');await api('museums','POST',data);await init(data.id);notify('Музей создан')}catch(err){notify(err.message)}};return}
 if(section==='requests'){const r=await api('requests');p.innerHTML=card('Заявки и сообщения',r.length?r.map(x=>'<div class="card"><b>'+esc(x.contact)+'</b><p>'+esc(x.mid)+'</p><p>'+esc(x.body)+'</p><small>'+esc(x.created)+' · '+esc(x.status)+'</small><div class="actions"><button type="button" data-request-status="'+x.id+'/review">На рассмотрении</button><button type="button" class="secondary" data-request-status="'+x.id+'/closed">Закрыть</button></div></div>').join(''):'<p class="empty">Нет обращений.</p>');return}
 if(section==='analytics'){const r=await api('museum/'+mid+'/analytics');const names={visit:'Подтверждённые визиты',exhibit:'Просмотры',tour:'Экскурсии',thread:'Нити',exhibition:'Выставки'};p.innerHTML=card('Статистика приложения','<p class="muted">Только события в приложении, не общая посещаемость музея. Просмотры без согласия не учитываются.</p><div class="stats">'+Object.entries(names).map(([k,t])=>'<div class="metric"><b>'+ (r.totals.find(x=>x.kind===k)?.n||0)+'</b>'+t+'</div>').join('')+'</div>')+card('Подтверждённые визиты по дням',r.days.length?r.days.map(x=>'<div class="row"><span>'+esc(x.day)+'</span><b>'+x.n+'</b></div><div class="bar"><i style="width:'+100*x.n/Math.max(...r.days.map(y=>y.n))+'%"></i></div>').join(''):'<p class="empty">Пока нет подтверждённых визитов.</p>')+card('Завершённые маршруты',r.routes.map(x=>'<p>'+esc(pack?.tours.find(t=>t.id===x.item)?.title||x.item)+' · '+x.n+'</p>').join('')||'<p>Пока нет завершений.</p>')
 +card('Время прохождения',r.minutes.n?'<p>'+r.minutes.value+' мин в среднем · '+r.minutes.n+' замеров</p><p>От начала до завершения маршрута, включая короткие паузы. После перерыва в 30 минут отсчёт начинается заново.</p>':'<p>Пока нет замеров.</p>')
 +card('Отзывы об экскурсиях',r.scores.map(x=>'<p>'+esc(pack?.tours.find(t=>t.id===x.route)?.title||x.route)+' · '+x.score+' из 5 ('+x.n+')</p>').join('')+r.reasons.filter(x=>x.reason).map(x=>'<p>'+esc(x.reason)+' · '+x.n+'</p>').join('')||'<p>Оценок пока нет.</p>')
 +card('Популярные экспонаты',r.items.map(x=>'<p>'+esc(pack?.exhibits.find(e=>e.id===x.item)?.title||x.item)+' · '+x.n+'</p>').join('')||'<p class="empty">Нет событий.</p>');return}
 if(section==='account'){
 p.innerHTML=card('Смена пароля','<p class="muted">После смены пароля все текущие сеансы завершатся.</p><form id="password-form" class="fields">'+field('current','Текущий пароль','','password','required autocomplete="current-password"')+field('new-password','Новый пароль (12–256 символов)','','password','required minlength="12" maxlength="256" autocomplete="new-password"')+field('repeat-password','Повторите пароль','','password','required autocomplete="new-password"')+'<button>Изменить пароль</button></form>');
 $('#password-form').onsubmit=async e=>{e.preventDefault();if(raw('new-password')!==raw('repeat-password'))return notify('Пароли не совпадают');try{if((dirty||pending)&&!confirm('Несохранённые правки будут потеряны. Продолжить?'))return;await api('password','POST',{current:raw('current'),password:raw('new-password')});dirty=pending=false;login();notify('Пароль изменён. Войдите снова.')}catch(err){notify(err.message)}};return
 }
 if(!pack){p.innerHTML='<p class="empty">Выберите музей.</p>';return}
 if(section==='overview'){p.innerHTML=card('Цифровая экспозиция','<p class="muted">Редактируйте свою коллекцию. Сохранение черновика не меняет приложение; публикация обновляет каталог.</p><div class="stats">'+[['Экспонаты',pack.exhibits.length],['Выставки',pack.exhibitions.length],['Маршруты',pack.tours.length],['Залы',pack.halls.length]].map(([k,v])=>'<div class="metric"><b>'+v+'</b>'+k+'</div>').join('')+'</div>')+card('Быстрые действия','<div class="quick-actions">'+['museum','exhibits','tours','preview'].map(k=>'<button type="button" class="secondary" data-section="'+k+'">'+labels[k]+'</button>').join('')+'</div>')+card('Порядок работы','<p>1. Заполните карточку музея и залы.</p><p>2. Добавьте экспонаты, выставки, экскурсии и связи.</p><p>3. Проверьте предпросмотр, сохраните и опубликуйте.</p><p class="hint">Минуты маршрутов и точность исторических сведений проверяет музейный сотрудник.</p>');return}
 if(section==='museum'){const x=pack.museum;p.innerHTML=card('Общие сведения','<form id="edit" class="fields">'+field('name','Название',x.name)+field('city','Город',x.city)+field('region','Регион',x.region)+field('district','Район / корпус',x.district)+field('address','Адрес',x.address)+field('about','Описание',x.about,'textarea')+field('hours','Режим работы',x.hours)+field('phone','Телефон',x.phone)+field('site','Сайт (HTTPS)',x.site)+field('ticketsUrl','Билеты (HTTPS)',x.ticketsUrl)+field('cover','Фото / HTTPS-ссылка',x.cover?.src)+field('price','Стоимость билетов',x.price)+field('access','Посещение и пропускной режим',x.access,'textarea')+field('accessibility','Доступность',x.accessibility,'textarea')+field('note','Дополнительная информация',x.note,'textarea')+'<div class="grid">'+field('lat','Широта',x.lat,'number','step="any"')+field('lon','Долгота',x.lon,'number','step="any"')+'</div><button>Сохранить сведения</button></form>');$('#edit').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));if(!val('name')||!val('city')||!val('address')||!val('lat')||!val('lon'))return notify('Заполните название, адрес, город и координаты');pack.museum={...x,name:val('name'),city:val('city'),address:val('address'),lat:Number(val('lat')),lon:Number(val('lon')),cover:val('cover')?{...((x.cover?.src===val('cover'))?x.cover:{}),src:val('cover')}:undefined};optionalFields(pack.museum,['region','district','about','hours','phone','site','ticketsUrl','price','access','accessibility','note'],data);mark()};fileControls('cover');return}
 if(['exhibits','exhibitions','tours','halls'].includes(section)){const rows=pack[section];p.innerHTML=card(labels[section],'<div class="actions">'+button('Добавить '+singular[section],'add','primary')+(section==='exhibits'?button('Импорт CSV','csv')+button('Шаблон Excel / CSV','csv-template'): '')+'</div><input id="filter" type="search" aria-label="Найти запись" placeholder="Номер или название"><p id="count" class="muted" role="status"></p><div class="list" style="margin-top:15px">'+(rows.map(x=>'<button type="button" data-item="'+esc(x.id)+'">'+esc(x.title)+'<span>'+esc(x.id)+'</span></button>').join('')||'<p class="empty">Пока ничего не добавлено.</p>')+'</div>');const filter=$('#filter');
 filter.oninput=()=>{
  const query=filter.value.trim().toLowerCase().replace(/^№\s*/,'');
  let n=0;
  for(const entry of p.querySelectorAll('[data-item]')){
   const visible=(entry.dataset.item+' '+entry.textContent).toLowerCase().includes(query);
   entry.hidden=!visible;if(visible)n++;
  }
  $('#count').textContent=n?'Показано '+n+' из '+rows.length:'Нет подходящих записей';
 };
 filter.value=listQuery;filter.addEventListener('input',()=>{listQuery=filter.value});filter.oninput();
 if(selected!==null){p.classList.add('editing-list');editItem(p);if(matchMedia('(max-width:760px)').matches)$('#item').scrollIntoView({block:'start'})}else p.classList.remove('editing-list');return}
 if(section==='links'){p.innerHTML=card('Связи экспонатов','<p class="muted">Связи используются алгоритмом внутри этого музея. Укажите общую тему и объяснение перехода.</p><form id="links" class="fields" style="margin-top:15px">'+select('from','От экспоната','',pack.exhibits.map(x=>[x.id,x.title]))+select('to','К экспонату','',pack.exhibits.map(x=>[x.id,x.title]))+field('theme','Тема')+select('kind','Тип','theme',[['theme','Тематика'],['chronology','Хронология'],['technology','Технология'],['biography','Биография'],['event','Событие']])+field('reason','Историческое объяснение','','textarea')+'<button>Добавить связь</button></form>')+card('Существующие связи',pack.exhibits.flatMap(x=>(x.links||[]).map((l,i)=>'<div class="row"><span>'+esc(x.title)+' → '+esc(pack.exhibits.find(y=>y.id===l.to)?.title||l.to)+' · '+esc(l.reason)+'</span><button class="danger" data-link="'+esc(x.id)+'/'+i+'">Удалить</button></div>')).join('')||'<p class="empty">Нет связей.</p>');$('#links').onsubmit=e=>{e.preventDefault();const x=pack.exhibits.find(x=>x.id===val('from'));if(!x||!val('to')||val('from')===val('to')||!val('theme')||!val('reason'))return notify('Выберите два разных экспоната и заполните поля');x.tags=[...new Set([...(x.tags||[]),val('theme')])];x.links=[...(x.links||[]),{to:val('to'),theme:val('theme'),kind:val('kind'),reason:val('reason')}];mark();renderPanel()};return}
 if(section==='guide'){const x=pack.guide||{};p.innerHTML=card('Контакты экскурсионной службы','<form id="guide" class="fields">'+field('about','Описание',x.about,'textarea')+field('phone','Телефон',x.phone)+field('email','Почта',x.email)+field('hours','Часы работы',x.hours)+field('signupUrl','Ссылка записи',x.signupUrl)+field('telegram','Telegram (HTTPS)',x.telegram)+'<button type="submit" class="primary">Сохранить контакты</button></form>');$('#guide').onsubmit=e=>{e.preventDefault();pack.guide=unwrap({...x,...Object.fromEntries(new FormData(e.target))});mark()};return}
 if(section==='stamps'){p.innerHTML=card('Штамп музея','<p class="hint">Уникальная отметка привязана к учреждению. Одноразовый код работает 10 минут, после использования становится недействительным.</p>'+field('stamp','Подпись штампа (до 12 знаков)',pack.museum.stamp||mid)+button('Обновить подпись','stamp')+button('Выдать код посещения','code','primary')+'<div id="code-result"></div>')+card('QR для экспонатов','<p class="hint">Код открывает карточку после публикации экспоната. Не подтверждает физический визит.</p>'+select('qr-exhibit','Экспонат','',pack.exhibits.map(x=>[x.id,x.title]))+button('Показать QR','qr')+'<div id="qr-result"></div>');return}
 if(section==='staff'){const r=await api('museum/'+mid+'/staff');p.innerHTML=card('Сотрудники',r.map(x=>'<div class="row"><b>'+esc(x.login)+'</b><span>'+esc(({manager:'Администратор',editor:'Редактор',analyst:'Аналитик'})[x.role]||x.role)+'</span>'+((user.role==='platform'||x.role!=='manager')?'<button data-reset="'+esc(x.login)+'">Сбросить пароль</button><button data-revoke="'+esc(x.login)+'">Отозвать доступ</button>':'')+'</div>').join('')||'<p class="empty">Нет сотрудников.</p>')+card('Добавить сотрудника','<form class="fields" id="staff">'+field('login','Логин')+field('password','Пароль (12+ символов)','','password')+select('role','Роль','editor',[...(user.role==='platform'?[['manager','Администратор музея']]:[]),['editor','Редактор'],['analyst','Аналитик']])+'<button>Создать доступ</button></form>');$('#staff').onsubmit=async e=>{e.preventDefault();try{await api('museum/'+mid+'/staff','POST',Object.fromEntries(new FormData(e.target)));notify('Сотрудник добавлен');renderPanel()}catch(e){notify(e.message)}};return}
 if(section==='history'){const r=await api('museum/'+mid+'/history');p.innerHTML=card('Журнал версий',r.map(x=>'<div class="row" style="margin:10px 0"><div><b>'+esc(x.action)+'</b><p class="muted">'+esc(x.actor)+' · '+esc(x.created)+'</p></div><button type="button" data-restore="'+x.id+'" class="secondary">В черновик</button></div>').join('')||'<p class="empty">Версий пока нет.</p>');return}
 if(section==='preview'){
 const m=pack.museum;
 p.innerHTML=card('Предпросмотр черновика','<p class="muted">Эти данные ещё не обязательно видны посетителям.</p><div class="preview">'+photoMarkup(m.cover?.src)+'<span class="tag">'+esc(m.city)+'</span><h2>'+esc(m.name)+'</h2><p>'+esc(m.address)+'</p>'+[['Часы работы',m.hours],['Билеты',m.price],['Посещение',m.access],['Доступность',m.accessibility],['Контакты',m.phone],['Описание',m.about],['Примечание',m.note]].filter(x=>x[1]).map(([k,v])=>'<p><b>'+esc(k)+'</b><br>'+esc(v)+'</p>').join('')+'</div>')+card('Экспонаты','<div class="fields">'+select('preview-exhibit','Выберите экспонат','',pack.exhibits.map(e=>[e.id,e.title]))+'<div id="exhibit-preview" class="preview"></div></div>')+card('Экскурсии',pack.tours.map(t=>'<details><summary>'+esc(t.title)+' · '+t.minutes+' мин</summary><ol>'+t.stops.map(id=>'<li>'+esc(pack.exhibits.find(e=>e.id===id)?.title||id)+'</li>').join('')+'</ol></details>').join('')||'<p>Нет экскурсий.</p>')+card('Выставки',pack.exhibitions.map(x=>'<p><b>'+esc(x.title)+'</b> '+esc([x.from,x.to].filter(Boolean).join(' — '))+'</p>').join('')||'<p>Нет выставок.</p>')+(published?card('Опубликованная версия','<a href="/museum/'+esc(mid)+'" target="_blank" rel="noopener">Открыть в приложении</a>'):'');
 const draw=()=>{const e=pack.exhibits.find(x=>x.id===val('preview-exhibit'));$('#exhibit-preview').innerHTML=e?'<div class="media-preview">'+e.photos.map(x=>photoMarkup(x.src)).join('')+'</div><h3>'+esc(e.title)+'</h3><p class="muted">'+esc(e.year)+'</p>'+['short','long','kid'].filter(k=>e.text[k]).map(k=>'<details '+(k==='short'?'open':'')+'><summary>'+({short:'Коротко',long:'Подробно',kid:'Детям'})[k]+'</summary><p>'+esc(e.text[k])+'</p>'+(e.audio?.[k]?'<audio controls preload="none" src="'+esc(mediaUrl(e.audio[k]))+'"></audio>':'')+'</details>').join(''):'Нет экспонатов.'};$('#f-preview-exhibit').onchange=draw;draw();return
 }

 }catch(e){p.innerHTML='<p class="empty">'+esc(e.message)+'</p>'}}
function editItem(p){const rows=pack[section],x=rows.find(x=>x.id===selected)||{},fresh=!x.id;let fields=field('id',section==='exhibits'?'Номер экспоната или ID (латиница)':'ID (латиница)',x.id||(fresh?randomId():''),'text',fresh?'required':'readonly')+field('title','Название',x.title,'text','required');
 if(section==='exhibits')fields+=field('year','Датировка',x.year)+select('hall','Зал',x.hall||'',[['','Не указан'],...pack.halls.map(h=>[h.id,h.title])])+select('visitKind','Тип',x.visitKind||'object',[['object','Экспонат'],['story','История'],['external','Внешний объект']])+field('short','Краткое описание',x.text?.short,'textarea')+field('long','Подробное описание',x.text?.long,'textarea')+field('kid','Детский текст',x.text?.kid,'textarea')+field('photos','Фотографии (HTTPS / пути, через запятую)',(x.photos||[]).map(i=>i.src).join(', '))+field('audio','Аудио: подробное',x.audio?.long)+field('audioShort','Аудио: короткое',x.audio?.short)+field('audioKid','Аудио: детское',x.audio?.kid)+field('tags','Темы через запятую',(x.tags||[]).join(', '))+field('epoch','Эпоха',x.epoch)+field('purpose','Назначение',x.purpose)+field('people','Персоналии (через запятую)',(x.people||[]).join(', '))+field('inventors','Изобретатели',(x.inventors||[]).join(', '))+field('technologies','Технологии',(x.technologies||[]).join(', '))+field('events','События',(x.events||[]).join(', '))+field('facts','Факты: один на строку (название: значение)',(x.facts||[]).map(f=>f.label+': '+f.value).join('\n'),'textarea')+field('question','Вопрос посетителю',x.question)+select('available','Доступность',x.available===false?'no':'yes',[['yes','Доступен'],['no','Временно недоступен']])+select('draft','Сверка сведений',x.draft===false?'no':'yes',[['yes','Требует сверки'],['no','Проверено']]);
 if(section==='exhibitions')fields+=select('kind','Тип',x.kind||'temporary',[['temporary','Временная'],['permanent','Постоянная']])+field('from','Начало (ДД.ММ.ГГГГ)',x.from)+field('to','Окончание (ДД.ММ.ГГГГ)',x.to)+field('location','Зал',x.location)+field('price','Стоимость',x.price)+field('about','Описание',x.about,'textarea')+field('cover','Фотография',x.cover?.src)+select('tourId','Экскурсия',x.tourId||'',[['','Нет'],...pack.tours.map(t=>[t.id,t.title])])+select('inTicket','Входит в билет',x.inTicket===undefined?'':String(x.inTicket),[['','Не указано'],['true','Да'],['false','Нет']]);
 if(section==='tours')fields+=select('kind','Тип',x.kind||'overview',[['overview','Обзорная'],['theme','Тематическая'],['exhibition','Выставка']])+field('subtitle','Описание',x.subtitle)+field('minutes','Длительность, мин',x.minutes||30,'number','min="1"')+field('stops','ID экспонатов по порядку',(x.stops||[]).join(', '))+select('kids','Подходит детям',x.kids?'yes':'no',[['no','Нет'],['yes','Да']]);
 if(section==='halls')fields+=field('plan','План зала (HTTPS / путь)',x.plan);
 p.insertAdjacentHTML('afterbegin',card(fresh?'Новая запись':'Редактирование','<button type="button" class="secondary back-list" data-action="cancel">← К списку</button><form class="fields" id="item">'+fields+'<div class="actions editor-actions"><button type="submit" class="primary">Сохранить запись</button>'+(!fresh?button('Удалить','delete','danger'):'')+button('Отмена','cancel')+'</div></form>'));
 if(section==='exhibits'){fileControls('photos',true);fileControls('audio',false,true);fileControls('audioShort',false,true);fileControls('audioKid',false,true);
 groupFields($('#item'),[['Основное',['id','title','year','hall','visitKind','short','photos'],true],['Расширенные тексты',['long','kid','question'],false],['Аудиогид',['audio','audioShort','audioKid'],false],['Исторические сведения и темы',['tags','epoch','purpose','people','inventors','technologies','events','facts'],false],['Статус экспоната',['available','draft'],false]]);
 }
 if(section==='exhibitions')fileControls('cover');
 if(section==='halls')fileControls('plan');
 if(section==='tours')routeEditor(x.stops||[]);
 $('#item').onsubmit=e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target));if(!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(b.id)||!b.title.trim()||(fresh&&rows.some(r=>r.id===b.id)))return notify('Проверьте ID и название');let o={...x,id:b.id,title:b.title};if(section==='exhibits'){if(!b.short.trim()&&!b.long.trim())return notify('Нужно описание');if(b.facts.split(/\r?\n/).some(f=>f.trim()&&(!f.includes(':')||!f.split(':')[0].trim()||!f.slice(f.indexOf(':')+1).trim())))return notify('Факты: название и значение через двоеточие');Object.assign(o,{year:b.year||undefined,hall:b.hall||undefined,visitKind:b.visitKind,epoch:b.epoch||undefined,purpose:b.purpose||undefined,photos:csvList(b.photos).map(src=>x.photos?.find(p=>p.src===src)||{src}),tags:[...new Set([...csvList(b.tags),...(x.links||[]).map(l=>l.theme)])],text:unwrap({short:b.short.trim(),long:b.long.trim(),kid:b.kid.trim()}),audio:unwrap({long:b.audio,short:b.audioShort,kid:b.audioKid}),people:csvList(b.people),inventors:csvList(b.inventors),technologies:csvList(b.technologies),events:csvList(b.events),question:b.question.trim()||undefined,available:b.available==='yes',draft:b.draft==='yes',facts:b.facts.split(/\r?\n/).filter(f=>f.trim()).map(f=>({label:f.split(':')[0].trim(),value:f.slice(f.indexOf(':')+1).trim()}))})}
 if(section==='exhibitions')Object.assign(o,unwrap(b),{from:b.from||undefined,to:b.to||undefined,tourId:b.tourId||undefined,cover:b.cover?{src:b.cover}:undefined,location:b.location||undefined,price:b.price||undefined,about:b.about||undefined,inTicket:b.inTicket===''?undefined:b.inTicket==='true'});
 if(section==='tours'){if(!csvList(b.stops).length)return notify('Добавьте остановки');Object.assign(o,{kind:b.kind,subtitle:b.subtitle||undefined,minutes:Number(b.minutes),stops:csvList(b.stops),kids:b.kids==='yes'})}
 if(section==='halls')o.plan=b.plan||undefined;
 pack[section]=fresh?[...rows,o]:rows.map(r=>r.id===x.id?o:r);selected=null;mark();renderPanel()};
}
function parseCSV(input){let rows=[],r=[],s='',quoted=false;const sep=input.split(/\r?\n/)[0].includes(';')?';':',';for(let i=0;i<input.length;i++){const c=input[i];if(c==='"'){if(quoted&&input[i+1]==='"'){s+='"';i++}else quoted=!quoted}else if(!quoted&&c===sep){r.push(s);s=''}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&input[i+1]==='\n')i++;r.push(s);rows.push(r);r=[];s=''}else s+=c}if(quoted)throw Error('Незакрытые кавычки');if(s||r.length){r.push(s);rows.push(r)}return rows}
let applyingFromToolbar=false;
root.addEventListener('submit',e=>{if(!applyingFromToolbar&&['item','edit','guide','links'].includes(e.target.id)&&dirty&&!pending)persistDraft()});
root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||saving)return;
 if(!b.dataset.action&&!b.dataset.section&&!b.dataset.item&&!b.dataset.link&&!b.dataset.openMuseum&&!b.dataset.requestStatus&&!b.dataset.reset&&!b.dataset.revoke&&!b.dataset.restore)return;
 try{
 const action=b.dataset.action;
 if(action==='save'){applyingFromToolbar=true;let valid;try{valid=applyPending()}finally{applyingFromToolbar=false}if(valid)await persistDraft();return}
 if(pending&&['publish','review'].includes(action))return notify('Сначала сохраните открытые изменения.');
 if((b.dataset.section||b.dataset.item||b.dataset.link||['add','cancel','csv'].includes(action))&&!discard())return;
 
 if(b.dataset.openMuseum){if((dirty||pending)&&!confirm('Несохранённые изменения будут потеряны. Продолжить?'))return;mid=b.dataset.openMuseum;await load();return}
 if(b.dataset.section){section=b.dataset.section;selected=null;menuOpen=false;listQuery='';render();window.scrollTo(0,0);return}
 if(b.dataset.item){selected=b.dataset.item;renderPanel();return}
 if(b.dataset.link){const [id,i]=b.dataset.link.split('/');if(!confirm('Удалить эту связь из черновика?'))return;pack.exhibits.find(x=>x.id===id).links.splice(+i,1);mark();renderPanel();await persistDraft();return}
 if(b.dataset.requestStatus){const [id,status]=b.dataset.requestStatus.split('/');await api('requests','PATCH',{id:Number(id),status});notify('Статус обновлён');renderPanel();return}
 if(b.dataset.reset){const login=b.dataset.reset;const dialog=document.createElement('dialog');dialog.innerHTML='<form class="fields"><h2>Смена пароля сотрудника</h2><p>'+esc(login)+' · все его сеансы завершатся.</p>'+field('reset-password','Временный пароль','','password','required minlength="12" maxlength="256" autocomplete="new-password"')+'<div class="actions"><button type="submit">Сменить пароль</button><button type="button" class="secondary" id="reset-cancel">Отмена</button></div></form>';document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.querySelector('#reset-cancel').onclick=()=>dialog.close();dialog.querySelector('form').onsubmit=async ev=>{ev.preventDefault();try{await api('museum/'+mid+'/staff','PATCH',{login,password:dialog.querySelector('#f-reset-password').value});dialog.close();notify('Пароль изменён. Передайте его защищённым способом.')}catch(err){notify(err.message)}};dialog.showModal();return}
 if(b.dataset.revoke){if(confirm('Закрыть доступ для '+b.dataset.revoke+' и завершить все сеансы?')){await api('museum/'+mid+'/staff','DELETE',{login:b.dataset.revoke});await renderPanel();notify('Доступ отозван')}return}
 if(b.dataset.restore){if(confirm((dirty||pending?'Несохранённые правки будут потеряны. ':'')+'Восстановить в черновик?')){await api('museum/'+mid+'/restore','POST',{id:+b.dataset.restore,revision});await load();notify('Версия восстановлена')}return}
 const a=b.dataset.action;if(!a)return;
 if(['save','publish','review'].includes(a)){saving=true;root.inert=true;status()}
 if(a==='logout'){if((dirty||pending)&&!confirm('Выйти без сохранения?'))return;await api('logout','POST');pending=dirty=false;login();return}
 if(a==='save'){if(!dirty)return notify('Изменений нет');const r=await api('museum/'+mid+'/draft','PUT',{pack,revision});revision=r.revision;dirty=false;status();notify('Черновик сохранён');return}
 if(a==='review'){if(dirty)return notify('Сначала сохраните черновик');review=await api('museum/'+mid+'/review','POST',{revision});status();notify('Черновик отправлен на проверку');return}
 if(a==='publish'){if(dirty)return notify('Сначала сохраните черновик');if(!confirm('Опубликовать сохранённый черновик? Посетители увидят изменения.'))return;const r=await api('museum/'+mid+'/publish','POST',{revision});revision=r.revision;pack=r.pack;published=true;publishedVersion=r.pack.version;review=null;render();notify('Опубликовано в каталоге');return}
 if(a==='new-museum'){section='new';render();return}if(a==='add'){selected='';renderPanel();return}if(a==='cancel'){selected=null;renderPanel();return}
 if(a==='delete'){
 const refs=section==='exhibits'?[...pack.tours.filter(t=>t.stops.includes(selected)).map(t=>t.title),...pack.exhibits.filter(e=>e.links?.some(l=>l.to===selected)).map(e=>e.title)]:section==='halls'?pack.exhibits.filter(e=>e.hall===selected).map(e=>e.title):section==='tours'?pack.exhibitions.filter(e=>e.tourId===selected).map(e=>e.title):[];
 if(refs.length)return notify('Сначала удалите связи: '+refs.slice(0,5).join(', '));
 if(confirm('Удалить запись из черновика?')){pending=false;pack[section]=pack[section].filter(x=>x.id!==selected);selected=null;mark();renderPanel();await persistDraft()}return}
 if(a==='csv-template'){const a=document.createElement('a'),blob=new Blob(['\uFEFFid;title;short;year;hall;long;kid;tags\n'],{type:'text/csv;charset=utf-8'});a.href=URL.createObjectURL(blob);a.download='exhibits-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
 if(a==='csv'){const input=document.createElement('input'),target=pack;input.type='file';input.accept='.csv,text/csv';input.onchange=async()=>{try{if(pack!==target||section!=='exhibits')throw Error('Откройте список экспонатов снова');if(!input.files[0]||input.files[0].size>2_000_000)throw Error('CSV до 2 МБ');const [rawHeader,...rows]=parseCSV((await input.files[0].text()).replace(/^\uFEFF/,''));const header=(rawHeader||[]).map(h=>h.trim());const need=['id','title','short'];if(need.some(x=>!header.includes(x)))throw Error('Колонки: id,title,short; дополнительно year,hall,long,kid,tags');const add=rows.filter(r=>r.some(Boolean)).map(r=>Object.fromEntries(header.map((h,i)=>[h,r[i]||''])));const ids=new Set(pack.exhibits.map(x=>x.id));for(const x of add){if(!/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x.id)||!x.title||!x.short||ids.has(x.id)||x.hall&&!pack.halls.some(h=>h.id===x.hall))throw Error('Проверьте строки и уникальность ID: '+x.id);ids.add(x.id)}if(!add.length)return notify('Нет строк для импорта');if(!confirm('Добавить '+add.length+' экспонатов в черновик?'))return;pack.exhibits.push(...add.map(x=>({id:x.id,title:x.title,year:x.year||undefined,hall:x.hall||undefined,photos:[],tags:csvList(x.tags),text:unwrap({short:x.short,long:x.long,kid:x.kid})})));mark();renderPanel();await persistDraft()}catch(e){notify(e.message)}};input.click();return}
 if(a==='stamp'){pack.museum.stamp=val('stamp').slice(0,12);mark();await persistDraft();return}
 if(a==='code'){const r=await api('museum/'+mid+'/codes','POST',{});$('#code-result').innerHTML='<p class="hint">Срок действия: 10 минут</p><img class="qr" alt="Одноразовый QR-код" src="'+esc(r.qr)+'"><input readonly value="'+esc(location.origin+r.url)+'"><a href="'+esc(r.url)+'" target="_blank">Открыть ссылку</a>';return}
 if(a==='qr'){const id=val('qr-exhibit');if(!id)return notify('Сначала добавьте экспонат');const r=await api('museum/'+mid+'/qr','POST',{id});$('#qr-result').innerHTML='<img class="qr" alt="QR экспоната" src="'+esc(r.qr)+'"><input readonly value="'+esc(location.origin+r.url)+'">'+download(mid+'-'+id+'.png',r.qr);return}
 }catch(e){notify(e.message)}finally{saving=false;root.inert=false;status()}});
window.addEventListener('beforeunload',e=>{if(dirty||pending||saving){e.preventDefault();e.returnValue=''}});
init();
