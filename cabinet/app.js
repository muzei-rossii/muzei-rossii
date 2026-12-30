'use strict';
const $=s=>document.querySelector(s),root=$('#root'),esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
let pending=false, saving=false, review=null, publishedVersion=null, publicationChanged=false, menuOpen=false, listQuery='', saveError='', recoveryConflict=null, recoveryStored=false, panelGeneration=0;
window.addEventListener('beforeunload',event=>{if(dirty||pending||saving||transientForm){event.preventDefault();event.returnValue='';}});
function status(){
 const label=$('#draft-state');
 if(label)label.textContent=saving?'Выполняется…':pending?'Форма изменена':dirty?'Черновик не сохранён':review?'На проверке · '+review.actor:'Черновик сохранён';
 const pub=$('#publication-state');if(pub)pub.textContent=!published?'Музей не опубликован':publicationChanged||dirty||pending?'Есть неопубликованные изменения · версия '+publishedVersion:'Опубликована версия '+publishedVersion;
 const alert=$('#save-alert');if(!alert)return;
 const message=recoveryConflict?'На сервере уже другая версия. Несохранённая копия из этой вкладки не применяется автоматически.':saveError||(!$('#draft-state')&&(dirty||pending)?'Есть несохранённые изменения.':'');
 alert.hidden=!message;
 if(message){
  const keep=dirty&&recoveryStored?' Копия черновика остаётся в этой вкладке.':dirty?' Не закрывайте вкладку до успешного сохранения.':'';
  alert.innerHTML='<p role="status">'+esc(message+keep)+'</p><div class="actions">'+(!recoveryConflict&&dirty?button('Повторить сохранение','retry-save','primary'):'')+((dirty||recoveryConflict)?button('Скачать копию','recovery-download')+button('Открыть версию сервера','recovery-reload'):'')+'</div>';
 }else alert.replaceChildren();
}
root.addEventListener('input',e=>{
 if(e.target.closest('#item,#edit,#guide,#links,#f-stamp')){pending=true;status()}
 if(e.target.closest('#new,#staff,#password-form'))transientForm=true;
});
function chooseUnsaved(message){
 return new Promise(resolve=>{
  const d=document.createElement('dialog');d.className='unsaved-dialog';d.innerHTML='<h2>Несохранённые изменения</h2><p>'+esc(message)+'</p><div class="fields"><button type="button" class="primary" data-choice="save">Сохранить и продолжить</button><button type="button" class="secondary" data-choice="stay">Остаться и редактировать</button><button type="button" class="danger" data-choice="discard">Не сохранять</button></div>';
  document.body.append(d);d.addEventListener('close',()=>{const answer=d.returnValue||'stay';d.remove();resolve(answer)},{once:true});
  d.querySelectorAll('[data-choice]').forEach(x=>x.onclick=()=>d.close(x.dataset.choice));d.showModal();d.querySelector('[data-choice="stay"]').focus();
 });
}
async function trySave(){
 if(recoveryConflict){notify('Сначала скачайте локальную копию и откройте актуальную версию.');return false}
 applyingFromToolbar=true;let valid;try{valid=applyPending()}finally{applyingFromToolbar=false}
 return valid?await persistDraft():false;
}
async function discard(){
 if(transientForm&&!confirm('Введённые данные формы не были отправлены. Закрыть форму?'))return false;
 if(!pending)return true;
 const choice=await chooseUnsaved('Форма изменена. Сохраните изменения или вернитесь к редактированию.');
 if(choice==='save')return trySave();
 if(choice!=='discard')return false;
 pending=false;status();return true;
}
async function leaveMuseum(){
 if(transientForm&&!confirm('Введённые данные формы не были отправлены. Покинуть раздел?'))return false;
 if(!dirty&&!pending&&!recoveryConflict)return true;
 const choice=await chooseUnsaved('Вы собираетесь покинуть рабочий раздел музея. Несохранённые изменения не попадут на сервер.');
 if(choice==='save'){if(recoveryConflict){notify('Сначала скачайте локальную копию и откройте актуальную версию.');return false}return trySave()}
 if(choice!=='discard')return false;
 return 'discard';
}
let editingLink=null, lastInvitation=null, transientForm=false;
let user,mid,pack,revision,published,section='overview',selected=null,dirty=false,noticeTimer;
const labels={platform:'Все музеи',overview:'Обзор',museum:'Карточка музея',exhibits:'Экспонаты',exhibitions:'Выставки',tours:'Экскурсии',halls:'Залы и планы',links:'Нити истории',guide:'Живой гид',stamps:'Штампы и QR-коды',analytics:'Аналитика',staff:'Сотрудники',history:'История изменений',preview:'Предпросмотр',account:'Мой аккаунт',help:'Справка',requests:'Обращения',new:'Подключить музей'};
const roleLabel=role=>({platform:'Владелец платформы',manager:'Администратор музея',editor:'Редактор',analyst:'Аналитик'})[role]||role;
const formatTime=value=>value?new Date(value).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'}):'Нет данных';
const singular={exhibits:'экспонат',exhibitions:'выставку',tours:'экскурсию',halls:'зал'};
async function api(url,method='GET',data){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 let r,b;
 try{
  r=await fetch('/api/'+url,{method,signal:controller.signal,headers:{'Content-Type':'application/json'},...(data!==undefined?{body:JSON.stringify(data)}:{})});
  try{b=await r.json()}catch(e){if(controller.signal.aborted)throw e;throw Error('Сервер временно недоступен. Повторите попытку.')}
 }catch(e){if(controller.signal.aborted)throw Error('Сервер слишком долго не отвечает. Повторите попытку.');if(e instanceof TypeError)throw Error('Нет соединения. Ваши правки остались в открытой вкладке. Попробуйте ещё раз.');throw e}
 finally{clearTimeout(timeout)}
 if(!r.ok)throw Object.assign(Error(b.error||'Ошибка запроса'),{status:r.status});return b
}
function recoveryKey(){return user?.login&&mid?'museum-cabinet/recovery/v1/'+encodeURIComponent(user.login)+'/'+encodeURIComponent(mid):''}
function writeRecovery(){
 try{const key=recoveryKey();if(!key||!pack)return false;sessionStorage.setItem(key,JSON.stringify({revision,pack}));return true}catch{return false}
}
function readRecovery(){try{const key=recoveryKey(),entry=key&&JSON.parse(sessionStorage.getItem(key)||'null');return entry&&entry.pack?.museum?.id===mid&&['halls','exhibits','tours','exhibitions'].every(k=>Array.isArray(entry.pack[k]))&&Number.isInteger(entry.revision)?entry:null}catch{return null}}
function clearRecovery(){try{const key=recoveryKey();if(key)sessionStorage.removeItem(key)}catch{} recoveryStored=false}
function pruneRecovery(owner){try{const prefix='museum-cabinet/recovery/v1/',keep=owner?prefix+encodeURIComponent(owner)+'/':'';for(let i=sessionStorage.length-1;i>=0;i--){const k=sessionStorage.key(i);if(k?.startsWith(prefix)&&(!keep||!k.startsWith(keep)))sessionStorage.removeItem(k)}}catch{}}
function downloadRecovery(){
 const value=recoveryConflict?.pack||pack;if(!value)return;
 const blob=new Blob([JSON.stringify({museum:mid,revision:recoveryConflict?.revision??revision,pack:value},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='museum-'+mid+'-unsaved.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function persistDraft(){
 if(saving)return false;
 if(recoveryConflict){notify('На сервере другая версия. Сначала сохраните локальную копию файла.');return false}
 if(!dirty){notify('Черновик сохранён');return true}
 recoveryStored=writeRecovery();saving=true;root.inert=true;status();
 try{const r=await api('museum/'+mid+'/draft','PUT',{pack,revision});revision=r.revision;publicationChanged=!!r.changed;dirty=false;saveError='';clearRecovery();notify('Черновик сохранён');return true}
 catch(err){if(err.status===409){recoveryConflict={revision,pack};render()}saveError=err.status===409?'Другой сотрудник уже сохранил изменения. Ваш черновик не перезаписал его работу. Скачайте свою копию перед открытием версии сервера.':err.status===401?'Сеанс закончился. Скачайте копию перед повторным входом либо оставьте вкладку открытой.':err.message;notify(err.message);return false}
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
const field=(key,title,val='',type='text',extra='')=>{
 const input='<input id="f-'+key+'" name="'+key+'" type="'+type+'" value="'+esc(val)+'" '+extra+'>';
 const control=type==='textarea'?'<textarea id="f-'+key+'" name="'+key+'">'+esc(val)+'</textarea>':type==='password'?'<div class="password-control">'+input+'<button type="button" class="password-toggle" data-password-toggle aria-controls="f-'+key+'" aria-label="Показать пароль" aria-pressed="false"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/><path class="eye-slash" d="M3 3l18 18"/></svg></button></div>':input;
 return '<div class="field"><label for="f-'+key+'">'+esc(title)+'</label>'+control+'</div>';
};
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-password-toggle]');if(!button)return;
 const input=button.parentElement.querySelector('input');const shown=input.type==='password';
 input.type=shown?'text':'password';button.setAttribute('aria-pressed',String(shown));button.setAttribute('aria-label',shown?'Скрыть пароль':'Показать пароль');
});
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
function fieldProblem(key,message){
 const input=$('#f-'+key);if(!input){notify(message);return false}
 for(let parent=input.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 input.setAttribute('aria-invalid','true');let label=input.closest('.field')?.querySelector('.field-error');
 if(!label){label=document.createElement('p');label.className='field-error';label.id='error-'+key;input.closest('.field')?.append(label)}
 label.textContent=message;input.setAttribute('aria-describedby',label.id);input.focus();notify(message);return false
}
root.addEventListener('input',e=>{const el=e.target;if(el.matches?.('[aria-invalid="true"]')){el.removeAttribute('aria-invalid');el.removeAttribute('aria-describedby');el.closest('.field')?.querySelector('.field-error')?.remove()}});
const mediaLink=(value,kind)=>!value||(/^https:\/\//i.test(value)&&goodLink(value))||(/^media\/[a-f0-9]{32}\.(jpg|png|webp|mp3)$/i.test(value)&&(kind==='audio'?/\.mp3$/i.test(value):/\.(jpg|png|webp)$/i.test(value)));
const goodLink=value=>{if(!value)return true;try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password}catch{return false}};
const knownId=x=>/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x)&&!['constructor','prototype','__proto__'].includes(x.toLowerCase());
const kindName=e=>({object:'Физический экспонат',story:'Историческая справка',external:'Внешний объект'})[e.visitKind]||'Тип не указан';
const eligible=e=>e.visitKind==='object'&&e.available!==false;
function readiness(){
 const m=pack.museum,w=[];
 const missing=[['режим работы',m.hours],['стоимость',m.price],['правила посещения',m.access],['контакты',m.phone],['доступность',m.accessibility],['обложка',m.cover]].filter(x=>!x[1]).map(x=>x[0]);
 if(missing.length)w.push('Карточка музея: не заполнены '+missing.join(', ')+'.');
 const drafts=pack.exhibits.filter(e=>e.draft!==false).length,noPhoto=pack.exhibits.filter(e=>e.visitKind==='object'&&!e.photos.length).length,untyped=pack.exhibits.filter(e=>!e.visitKind).length;
 if(drafts)w.push('Требуют сверки: '+drafts+' карточек.');
 if(noPhoto)w.push('Нет фото для поиска: '+noPhoto+' физических предметов.');
 if(untyped)w.push('Не определён тип: '+untyped+' карточек.');
 const blocked=pack.tours.filter(t=>t.stops.some(id=>pack.exhibits.find(e=>e.id===id)?.available===false));if(blocked.length)w.push('Маршруты с временно недоступными предметами: '+blocked.map(t=>t.title).join(', ')+'.');
 if(!pack.exhibits.length)w.push('Экспонаты ещё не добавлены.');
 if(!pack.tours.length)w.push('Нет готовых экскурсий.');
 return w;
}
function mapPicker(){
 const lat=$('#f-lat'),lon=$('#f-lon');if(!lat||!lon)return;
 const host=document.createElement('div');host.className='map-picker';host.innerHTML='<button type="button" class="secondary map-toggle">Выбрать точку на карте</button><div class="map-area" hidden><p class="hint">Карта OpenStreetMap загружается из интернета. Нажмите на карту, чтобы заполнить координаты. При отсутствии сети введите их вручную.</p><div class="actions"><button type="button" class="secondary map-minus" aria-label="Отдалить карту">−</button><button type="button" class="secondary map-plus" aria-label="Приблизить карту">+</button><button type="button" class="secondary map-center">К введённой точке</button></div><div class="map-tiles" role="group" aria-label="Карта выбора координат"></div><small><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></small><p class="hint map-status" role="status"></p></div>';
 lon.closest('.grid').after(host);const area=host.querySelector('.map-area'),tiles=host.querySelector('.map-tiles'),status=host.querySelector('.map-status');
 let z=13,la=55.75,lo=37.62;
 const read=()=>{if(lat.value!==''&&lon.value!==''&&Number.isFinite(+lat.value)&&Number.isFinite(+lon.value)){la=Math.max(-85,Math.min(85,+lat.value));lo=Math.max(-180,Math.min(180,+lon.value));return true}return false};
 const project=()=>{const n=2**z,rad=la*Math.PI/180;return {x:(lo+180)/360*n,y:(1-Math.asinh(Math.tan(rad))/Math.PI)/2*n}};
 function draw(){const n=2**z,{x,y}=project(),tx=Math.floor(x),ty=Math.floor(y);tiles.replaceChildren();let failed=false;
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const ix=tx+dx,iy=ty+dy;const tile=document.createElement('button');tile.type='button';tile.className='map-tile';tile.setAttribute('aria-label','Выбрать точку на участке карты');tile.style.gridColumn=String(dx+2);tile.style.gridRow=String(dy+2);
   if(iy>=0&&iy<n){const img=document.createElement('img');img.alt='';img.src='https://tile.openstreetmap.org/'+z+'/'+((ix%n+n)%n)+'/'+iy+'.png';img.onerror=()=>{if(!failed){failed=true;status.textContent='Карта не полностью загрузилась. Координаты можно ввести вручную.'}};tile.append(img)}
   tile.onclick=ev=>{const box=tile.getBoundingClientRect();const nx=ix+(ev.detail===0?.5:(ev.clientX-box.left)/box.width),ny=iy+(ev.detail===0?.5:(ev.clientY-box.top)/box.height);lo=((nx/n*360)%360+360)%360-180;la=Math.atan(Math.sinh(Math.PI*(1-2*ny/n)))*180/Math.PI;lat.value=la.toFixed(6);lon.value=lo.toFixed(6);lat.dispatchEvent(new Event('input',{bubbles:true}));lon.dispatchEvent(new Event('input',{bubbles:true}));status.textContent='Выбрана точка: '+lat.value+', '+lon.value;draw()};
   if(dx===0&&dy===0&&lat.value!==''&&lon.value!==''){const mark=document.createElement('i');mark.className='map-point';mark.style.left=((x-tx)*100)+'%';mark.style.top=((y-ty)*100)+'%';tile.append(mark)}tiles.append(tile)
  }
 }
 host.querySelector('.map-toggle').onclick=()=>{area.hidden=!area.hidden;if(!area.hidden){read();draw()}};
 host.querySelector('.map-minus').onclick=()=>{if(z>3){z--;draw()}};
 host.querySelector('.map-plus').onclick=()=>{if(z<18){z++;draw()}};
 host.querySelector('.map-center').onclick=()=>{if(read())draw();else status.textContent='Введите координаты или выберите точку на карте.'};
}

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
function dateInput(value){const s=String(value||'');if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;return /^\d{2}\.\d{2}\.\d{4}$/.test(s)?s.split('.').reverse().join('-'):''}
function dateDisplay(value){return value?value.split('-').reverse().join('.'):undefined}
function guideSlots(form,slots){
 const host=document.createElement('div');host.className='guide-slots';host.innerHTML='<h3>Расписание живых экскурсий</h3><p class="hint">Добавьте даты и время, которые посетители увидят после публикации. Запись проходит напрямую через музей.</p><div id="guide-slot-list"></div><button type="button" class="secondary" id="guide-slot-add">Добавить дату</button>';form.querySelector('button[type=submit]').before(host);
 const list=host.querySelector('#guide-slot-list');let number=0;
 function add(slot={}){const i=number++,row=document.createElement('div');row.className='guide-slot';row.innerHTML='<div class="grid">'+field('slot-date-'+i,'Дата',dateInput(slot.date),'date','required')+field('slot-time-'+i,'Время',slot.time||'','time','required')+'</div>'+field('slot-title-'+i,'Название экскурсии',slot.title||'','text','required')+field('slot-note-'+i,'Примечание',slot.note||'')+'<button type="button" class="danger">Удалить дату</button>';row.dataset.slot=String(i);list.append(row);row.querySelector('button').onclick=()=>{row.remove();setDirty()};return row}
 // Older arbitrary dates/times remain editable rather than being silently lost.
 for(const slot of slots||[]){const row=add(slot);const date=row.querySelector('input[type=date]'),time=row.querySelector('input[type=time]');if(slot.date&&!date.value){date.type='text';date.value=slot.date;date.placeholder='ДД.ММ.ГГГГ'}if(slot.time&&!time.value){time.type='text';time.value=slot.time;time.placeholder='ЧЧ:ММ'}}
 host.querySelector('#guide-slot-add').onclick=()=>{const row=add();setDirty();row.querySelector('input').focus()};
 return ()=>[...list.querySelectorAll('[data-slot]')].map(row=>{const i=row.dataset.slot,read=k=>row.querySelector('#f-slot-'+k+'-'+i).value.trim(),date=read('date'),normalized=dateInput(date);return unwrap({date:normalized?dateDisplay(normalized):date,time:read('time'),title:read('title'),note:read('note')})});
}
function optionalFields(target,keys,data){for(const k of keys)target[k]=data[k]?.trim()||undefined;return target}
function syncReview(){review=null;status()}

let registrationToken='';
const inviteFragment=/^#invite=([a-f0-9]{64})$/.exec(location.hash);
if(inviteFragment){registrationToken=inviteFragment[1];history.replaceState(null,'',location.pathname+location.search)}
function parseInvite(value){
 const raw=String(value||'').trim();if(/^[a-f0-9]{64}$/.test(raw))return raw;
 try{const u=new URL(raw);if(u.origin!==location.origin||!['/cabinet','/cabinet/'].includes(u.pathname))return '';return /^#invite=([a-f0-9]{64})$/.exec(u.hash)?.[1]||''}catch{return ''}
}
function registration(){
 root.innerHTML='<div class="login"><div class="card"><h1>Регистрация сотрудника</h1><p class="muted">Сотрудник создаёт свой аккаунт по одноразовому приглашению музея. После регистрации вы сразу войдёте в новый аккаунт.</p><form id="register" class="fields">'+field('invite','Ссылка или код приглашения',registrationToken,'password','required autocomplete="off" autocapitalize="none" spellcheck="false"')+'<button type="button" class="secondary" id="invite-check">Проверить приглашение</button><div id="invite-info" class="invite-info" role="status">Введите приглашение от администратора.</div>'+field('login','Логин','','text','required autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="64" pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{0,63}"')+'<p class="hint login-hint">Латинские буквы, цифры, дефис или подчёркивание. Регистр букв учитывается.</p>'+field('new-password','Придумайте пароль (9–256 символов)','','password','required minlength="9" maxlength="256" autocomplete="new-password"')+field('repeat-password','Повторите пароль','','password','required minlength="9" maxlength="256" autocomplete="new-password"')+'<button type="submit" disabled>Создать аккаунт и войти</button><button type="button" id="back-login" class="secondary">Назад ко входу</button></form></div></div>';
 const form=$('#register'),submit=form.querySelector('button[type=submit]'),info=$('#invite-info'),check=$('#invite-check');let verified='',attempt=0;
 const setInfo=(message,error=false)=>{info.textContent=message;info.classList.toggle('is-error',error)};
 const validate=async()=>{
  const token=parseInvite(raw('invite')),request=++attempt;verified='';submit.disabled=true;
  if(!token){setInfo('Вставьте полную ссылку или действительный код приглашения.',true);return}
  check.disabled=true;setInfo('Проверяем приглашение…');
  try{const result=await api('invite-info','POST',{token});if(request!==attempt||!form.isConnected)return;verified=token;setInfo(result.museum+' · '+roleLabel(result.role)+' · действует до '+formatTime(result.expires));submit.disabled=false}
  catch(err){if(request===attempt&&form.isConnected)setInfo(err.message,true)}
  finally{if(request===attempt)check.disabled=false}
 };
 $('#f-invite').oninput=()=>{attempt++;verified='';submit.disabled=true;check.disabled=false;setInfo('Проверьте новое приглашение.')};
 $('#f-invite').onchange=validate;check.onclick=validate;
 $('#back-login').onclick=()=>{registrationToken='';void init()};
 form.onsubmit=async e=>{
  e.preventDefault();if(submit.disabled||verified!==parseInvite(raw('invite')))return;
  if(!knownId(val('login')))return fieldProblem('login','Используйте латинские буквы, цифры, дефис или подчёркивание.');
  if(raw('new-password')!==raw('repeat-password'))return fieldProblem('repeat-password','Пароли не совпадают');
  const login=val('login');submit.disabled=true;check.disabled=true;submit.textContent='Создаём аккаунт…';setInfo('Регистрируем сотрудника…');
  try{await api('register','POST',{token:verified,login,password:raw('new-password')});registrationToken='';await init();notify('Аккаунт создан. Вы вошли в кабинет.')}
  catch(err){
   try{const current=await api('me');if(current.login===login){registrationToken='';await init();return}}catch{}
   setInfo(err.message+' Если аккаунт уже создан, вернитесь ко входу и используйте свой пароль.',true);notify(err.message);
  }finally{if(form.isConnected){submit.disabled=false;check.disabled=false;submit.textContent='Создать аккаунт и войти'}}
 };
 if(registrationToken)void validate();
}
function login(){lastInvitation=null;transientForm=false;if(registrationToken)return registration();root.innerHTML='<div class="login"><div class="card"><div class="tag">Музеи России</div><h1 style="margin-top:12px">Кабинет музея</h1><p class="muted">Управление цифровой экспозицией, маршрутами и музейным паспортом.</p><form id="login">'+field('login','Логин','','text','required autocomplete="username"')+field('password','Пароль','','password','required autocomplete="current-password"')+'<button type="submit" class="primary">Войти</button><button type="button" class="secondary" id="register-open">Регистрация по приглашению</button></form><details class="help"><summary>Забыли пароль?</summary><p>Обратитесь к администратору своего музея. Если вы администратор музея, обратитесь к владельцу платформы. Для владельца платформы восстановление выполняется через защищённое администрирование сервера. Пароль нельзя узнать из кабинета или получить по почте.</p></details><hr style="border:0;border-top:1px solid #e2e3e7;margin:24px 0"><h3>Подключение музея</h3><form id="request" class="fields">'+field('contact','Служебная почта','','email','required maxlength="200" autocomplete="email"')+field('body','Название музея и сообщение','','textarea')+'<button type="submit" class="secondary">Отправить заявку</button></form></div></div>';$('#register-open').onclick=registration;$('#login').onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('button[type=submit]');if(submit.disabled)return;submit.disabled=true;submit.textContent='Входим…';try{await api('login','POST',{login:val('login'),password:raw('password')});await init()}catch(err){notify(err.message)}finally{submit.disabled=false;submit.textContent='Войти'}};$('#request').onsubmit=async e=>{e.preventDefault();if(!val('body'))return fieldProblem('body','Укажите название музея и сообщение.');const submit=e.target.querySelector('button');if(submit.disabled)return;submit.disabled=true;try{await api('request','POST',{contact:val('contact'),body:val('body')});e.target.reset();notify('Заявка отправлена на проверку')}catch(e){notify(e.message)}finally{submit.disabled=false}}}
async function init(preferred){if(registrationToken)return registration();if(!root.childElementCount)root.innerHTML='<div class="login"><div class="card" role="status"><h1>Кабинет музея</h1><p>Проверяем подключение…</p></div></div>';try{user=await api('me');pruneRecovery(user.login);mid=user.mid||user.museums.find(m=>m.id===preferred)?.id||user.museums[0]?.id;await load();if(user.role==='platform'&&!preferred&&!dirty&&!recoveryConflict&&mid){section='platform';render()}}catch(e){if(e.status===401||registrationToken)return login();root.innerHTML='<div class="login"><div class="card"><h1>Не удалось подключиться</h1><p role="alert">'+esc(e.message)+'</p><button id="retry-connect">Повторить подключение</button></div></div>';$('#retry-connect').onclick=()=>init(preferred)}}
async function load(ignoreRecovery=false){
 let r=null;if(mid&&user.role!=='analyst')r=await api('museum/'+mid+'/draft');
 pack=r?.pack??null;revision=r?.revision;published=r?.published;publishedVersion=r?.publishedVersion;publicationChanged=!!r?.changed;review=r?.review??null;dirty=pending=false;saveError='';recoveryConflict=null;recoveryStored=false;
 if(ignoreRecovery)clearRecovery();
 else if(pack){const saved=readRecovery();if(saved){if(JSON.stringify(saved.pack)===JSON.stringify(pack))clearRecovery();else if(saved.revision===revision){pack=saved.pack;dirty=true;review=null;recoveryStored=true;saveError='Восстановлены изменения, не подтверждённые сервером. Проверьте и сохраните черновик.'}else recoveryConflict=saved}}
 section=user.role==='analyst'?'analytics':mid?'overview':'new';selected=null;editingLink=null;listQuery='';transientForm=false;render();
}
async function switchMuseum(next){
 if(saving||next===mid)return;
 const select=$('#museum-select'),choice=await leaveMuseum();if(!choice){if(select)select.value=mid;return}
 const previous=mid,previousKey=recoveryKey();mid=next;saving=true;root.inert=true;
 try{await load();if(choice==='discard'&&previousKey)try{sessionStorage.removeItem(previousKey)}catch{}}catch(err){mid=previous;render();notify(err.message)}
 finally{saving=false;root.inert=false;status()}
}
function mark(){pending=false;dirty=true;if(!recoveryConflict)recoveryStored=writeRecovery();syncReview();notify('Изменения внесены в черновик.')}
function commitForm(){mark();if(!applyingFromToolbar)void persistDraft()}
const navGroups=[['Рабочее пространство',['platform','overview','museum']],['Содержание',['exhibits','halls','tours','links','exhibitions','guide','stamps','preview']],['Управление',['analytics','staff','history','requests','new','account','help']]];
function navMarkup(allowed){return navGroups.map(([title,keys])=>{const list=keys.filter(k=>allowed.includes(k));return list.length?'<div class="nav-group"><p>'+title+'</p>'+list.map(k=>'<button type="button" data-section="'+k+'" class="'+(section===k?'active':'')+'">'+labels[k]+'</button>').join('')+'</div>':''}).join('')}
function render(){const allowed=user.role==='analyst'?['analytics','account','help']:Object.keys(labels).filter(k=>(!['platform','requests','new'].includes(k)||user.role==='platform')&&(!['staff'].includes(k)||user.role!=='editor'));root.innerHTML='<div class="shell"><aside><div class="brand">Музеи России<span>Управление музеями</span></div><button type="button" id="nav-toggle" aria-expanded="'+menuOpen+'" aria-controls="cabinet-nav">Разделы ☰</button><select id="museum-select" aria-label="Музей">'+user.museums.map(x=>'<option value="'+esc(x.id)+'" '+(mid===x.id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><nav id="cabinet-nav" class="'+(menuOpen?'is-open':'')+'">'+navMarkup(allowed)+'</nav><div class="logout-wrap" style="margin-top:20px">'+button('Выйти','logout')+'</div></aside><div class="content"><div class="top"><div><p class="muted">'+esc(pack?.museum.name||user.museums.find(x=>x.id===mid)?.name||'Платформа')+'</p><h1>'+labels[section]+'</h1></div><div class="actions">'+(pack&&user.role!=='analyst'&&!['new','staff','help','account','analytics','requests','platform'].includes(section)?'<span class="tag" id="publication-state"></span>'+'<span id="draft-state" role="status"></span>'+button('Сохранить черновик','save')+(user.role==='editor'?button('На проверку','review','primary'):button('Опубликовать','publish','primary')):'')+'<div id="save-alert" class="save-alert" hidden></div></div></div><div id="panel"></div></div></div>';
 $('#nav-toggle').onclick=()=>{menuOpen=!menuOpen;$('#cabinet-nav').classList.toggle('is-open',menuOpen);$('#nav-toggle').setAttribute('aria-expanded',String(menuOpen))};
 $('#museum-select').onchange=e=>void switchMuseum(e.target.value);
 const current=$('nav button.active');
 if(current){
  current.setAttribute('aria-current','page');
  const nav=$('nav');
  if(nav.scrollWidth>nav.clientWidth)nav.scrollLeft=current.offsetLeft-nav.offsetLeft-(nav.clientWidth-current.offsetWidth)/2;
  else if(current.offsetTop+current.offsetHeight>$('aside').clientHeight)$('aside').scrollTop=current.offsetTop-120;
 }
 status();renderPanel(); }
async function renderPanel(){const p=$('#panel');if(!p)return;const generation=++panelGeneration,active=()=>p.isConnected&&generation===panelGeneration;p.classList.remove('editing-list');if(['platform','requests','analytics','staff','history'].includes(section))p.innerHTML='<p class="empty" role="status">Загружаем данные…</p>';try{
 if(section==='platform'){
 const museums=await api('platform');if(!active()||section!=='platform')return;
 p.innerHTML=card('Музеи платформы','<div class="stats">'+[['Музеи',museums.length],['На проверке',museums.filter(m=>m.review).length],['Опубликованы',museums.filter(m=>m.publishedVersion).length],['События в приложении',museums.reduce((n,m)=>n+m.events,0)]].map(([k,v])=>'<div class="metric"><b>'+v+'</b>'+k+'</div>').join('')+'</div><div class="list">'+museums.map(m=>'<button type="button" class="museum-row" data-open-museum="'+esc(m.id)+'"><div><b>'+esc(m.name)+'</b><br><span>'+esc(m.city)+' · '+m.exhibits+' эксп. · '+m.staff+' сотр.</span></div><span class="tag">'+(m.review?'На проверке':m.changed?'Есть черновик':'Опубликовано')+'</span></button>').join('')+'</div>')+card('Подключение музеев',button('Добавить музей','new-museum','primary'));
 return;
 }
 if(section==='new'){p.innerHTML=card('Новый музей','<form id="new" class="fields">'+field('id','Внутренний код (заполняется автоматически)','m-'+crypto.randomUUID().slice(0,12),'text','required')+field('name','Название','','text','required')+field('city','Город','','text','required')+field('address','Адрес','','text','required')+'<div class="grid">'+field('lat','Широта','','number','step="any"')+field('lon','Долгота','','number','step="any"')+'</div><button class="primary">Создать черновик</button></form>');$('#new').onsubmit=async e=>{e.preventDefault();try{const data=Object.fromEntries(new FormData(e.target));if(!data.lat||!data.lon){fieldProblem(!data.lat?'lat':'lon','Выберите точку на карте или введите координаты.');return}if(Math.abs(+data.lat)>90||Math.abs(+data.lon)>180){fieldProblem(Math.abs(+data.lat)>90?'lat':'lon','Координата вне диапазона.');return}const submit=e.target.querySelector('button');if(submit.disabled||saving)return;submit.disabled=true;saving=true;root.inert=true;try{await api('museums','POST',data);transientForm=false;await init(data.id);notify('Музей создан. Заполните карточку и добавьте экспонаты.')}finally{saving=false;root.inert=false;submit.disabled=false;status()}}catch(err){notify(err.message)}};mapPicker();return}
 if(section==='requests'){const r=await api('requests');if(!active())return;p.innerHTML=card('Заявки и сообщения',r.length?r.map(x=>'<div class="card"><b>'+esc(x.contact)+'</b><p>'+esc(x.mid)+'</p><p>'+esc(x.body)+'</p><small>'+esc(x.created)+' · '+esc(x.status)+'</small><div class="actions"><button type="button" data-request-status="'+x.id+'/review">На рассмотрении</button><button type="button" class="secondary" data-request-status="'+x.id+'/closed">Закрыть</button></div></div>').join(''):'<p class="empty">Нет обращений.</p>');return}
 if(section==='analytics'){const r=await api('museum/'+mid+'/analytics');if(!active())return;const names={visit:'Подтверждённые визиты',exhibit:'Просмотры',tour:'Экскурсии',thread:'Нити',exhibition:'Выставки'};p.innerHTML=card('Статистика приложения','<p class="muted">Только события в приложении, не общая посещаемость музея. Просмотры без согласия не учитываются.</p><div class="stats">'+Object.entries(names).map(([k,t])=>'<div class="metric"><b>'+ (r.totals.find(x=>x.kind===k)?.n||0)+'</b>'+t+'</div>').join('')+'</div>')+card('Подтверждённые визиты по дням',r.days.length?r.days.map(x=>'<div class="row"><span>'+esc(x.day)+'</span><b>'+x.n+'</b></div><div class="bar"><i style="width:'+100*x.n/Math.max(...r.days.map(y=>y.n))+'%"></i></div>').join(''):'<p class="empty">Пока нет подтверждённых визитов.</p>')+card('Завершённые маршруты',r.routes.map(x=>'<p>'+esc(r.routeTitles?.[x.item]||x.item)+' · '+x.n+'</p>').join('')||'<p>Пока нет завершений.</p>')
 +card('Время прохождения',r.minutes.n?'<p>'+r.minutes.value+' мин в среднем · '+r.minutes.n+' замеров</p><p>От начала до завершения маршрута, включая короткие паузы. После перерыва в 30 минут отсчёт начинается заново.</p>':'<p>Пока нет замеров.</p>')
 +card('Отзывы об экскурсиях',r.scores.map(x=>'<p>'+esc(r.routeTitles?.[x.route]||x.route)+' · '+x.score+' из 5 ('+x.n+')</p>').join('')+r.reasons.filter(x=>x.reason).map(x=>'<p>'+esc(x.reason)+' · '+x.n+'</p>').join('')||'<p>Оценок пока нет.</p>')
 +card('Популярные экспонаты',r.items.map(x=>'<p>'+esc(r.exhibitTitles?.[x.item]||x.item)+' · '+x.n+'</p>').join('')||'<p class="empty">Нет событий.</p>');return}
 if(section==='account'){
 p.innerHTML=card('Мой аккаунт','<p><b>'+esc(user.login)+'</b> · '+esc(roleLabel(user.role))+'</p><p class="hint">'+esc(user.museums.find(m=>m.id===user.mid)?.name||'Владелец платформы')+'</p>')+card('Смена пароля','<p class="muted">После смены пароля все текущие сеансы завершатся.</p><form id="password-form" class="fields">'+field('current','Текущий пароль','','password','required autocomplete="current-password"')+field('new-password','Новый пароль (9–256 символов)','','password','required minlength="9" maxlength="256" autocomplete="new-password"')+field('repeat-password','Повторите пароль','','password','required autocomplete="new-password"')+'<button>Изменить пароль</button></form>');
 $('#password-form').onsubmit=async e=>{e.preventDefault();if(raw('new-password')!==raw('repeat-password'))return fieldProblem('repeat-password','Пароли не совпадают');try{if(!await leaveMuseum())return;await api('password','POST',{current:raw('current'),password:raw('new-password')});clearRecovery();pruneRecovery();recoveryConflict=null;saveError='';dirty=pending=false;login();notify('Пароль изменён. Войдите снова.')}catch(err){notify(err.message)}};return
 }
 if(section==='help'){p.innerHTML=card('Права доступа','<p>Ваша роль: <b>'+esc(roleLabel(user.role))+'</b>.</p><div class="list"><p><b>Владелец платформы:</b> подключает музеи, назначает администраторов, управляет всеми музеями и публикациями.</p><p><b>Администратор музея:</b> редактирует и публикует материалы своего музея, приглашает редакторов и аналитиков, управляет их доступом.</p><p><b>Редактор:</b> готовит и сохраняет черновики, отправляет их на проверку. Не публикует и не управляет сотрудниками.</p><p><b>Аналитик:</b> смотрит статистику своего музея, не меняет материалы и сотрудников.</p></div>')+card('Как работать','<p>Сохранение черновика не меняет приложение посетителя. Для публикации откройте раздел содержания и нажмите «Опубликовать». После регистрации по одноразовой ссылке сотрудник сразу входит в кабинет. Несохранённая копия отправленного черновика остаётся только в этой вкладке; при конфликте её можно скачать, но нельзя перезаписать правки коллеги. Пароли не отображаются; при смене роли или сбросе пароля старые сеансы завершаются.</p>');return}
 if(!pack){p.innerHTML='<p class="empty">Выберите музей.</p>';return}
 if(recoveryConflict){p.innerHTML=card('Черновик требует внимания','<p>Сначала скачайте свою несохранённую копию и откройте актуальную версию сервера. Это защищает изменения другого сотрудника от случайной перезаписи.</p>');return}
 if(section==='overview'){p.innerHTML=card('Цифровая экспозиция','<p class="muted">Редактируйте свою коллекцию. Сохранение черновика не меняет приложение; публикация обновляет каталог.</p><div class="stats">'+[['Экспонаты',pack.exhibits.length],['Выставки',pack.exhibitions.length],['Маршруты',pack.tours.length],['Залы',pack.halls.length]].map(([k,v])=>'<div class="metric"><b>'+v+'</b>'+k+'</div>').join('')+'</div>')+card('Быстрые действия','<div class="quick-actions">'+['museum','exhibits','tours','preview'].map(k=>'<button type="button" class="secondary" data-section="'+k+'">'+labels[k]+'</button>').join('')+'</div>')+card('Порядок работы','<p>Кнопка «Сохранить черновик» в форме и наверху выполняет одно действие. Данные посетителям видны только после публикации.</p><p>1. Заполните карточку музея и залы.</p><p>2. Добавьте экспонаты, выставки, экскурсии и связи.</p><p>3. Проверьте предпросмотр, сохраните и опубликуйте.</p><p class="hint">Минуты маршрутов и точность исторических сведений проверяет музейный сотрудник.</p>');return}
 if(section==='museum'){const x=pack.museum;p.innerHTML=card('Общие сведения','<form id="edit" class="fields">'+field('name','Название',x.name)+field('city','Город',x.city)+field('region','Регион',x.region)+field('district','Район / корпус',x.district)+field('address','Адрес',x.address)+field('about','Описание',x.about,'textarea')+field('hours','Режим работы',x.hours)+field('phone','Телефон',x.phone)+field('site','Сайт музея',x.site)+field('ticketsUrl','Ссылка на билеты или запись',x.ticketsUrl)+field('cover','Обложка музея',x.cover?.src)+field('price','Стоимость билетов',x.price)+field('access','Посещение и пропускной режим',x.access,'textarea')+field('accessibility','Доступность',x.accessibility,'textarea')+field('note','Дополнительная информация',x.note,'textarea')+'<div class="grid">'+field('lat','Широта',x.lat,'number','step="any"')+field('lon','Долгота',x.lon,'number','step="any"')+'</div><button>Сохранить черновик</button></form>');$('#edit').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));for(const [key,msg] of [['name','Укажите название'],['city','Укажите город'],['address','Укажите адрес'],['lat','Укажите широту'],['lon','Укажите долготу']])if(!val(key))return fieldProblem(key,msg);if(Math.abs(+val('lat'))>90||Math.abs(+val('lon'))>180)return fieldProblem(Math.abs(+val('lat'))>90?'lat':'lon','Координата вне диапазона');for(const key of ['site','ticketsUrl'])if(!goodLink(val(key)))return fieldProblem(key,'Укажите действительную ссылку, начинающуюся с https://');if(!mediaLink(val('cover'),'image'))return fieldProblem('cover','Загрузите фото или укажите прямую HTTPS-ссылку на изображение.');pack.museum={...x,name:val('name'),city:val('city'),address:val('address'),lat:Number(val('lat')),lon:Number(val('lon')),cover:val('cover')?{...((x.cover?.src===val('cover'))?x.cover:{}),src:val('cover')}:undefined};optionalFields(pack.museum,['region','district','about','hours','phone','site','ticketsUrl','price','access','accessibility','note'],data);commitForm()};fileControls('cover');mapPicker();groupFields($('#edit'),[['Основные сведения',['name','city','region','district','address','cover'],true],['Посещение и контакты',['hours','price','access','accessibility','phone','site','ticketsUrl'],true],['Описание и примечания',['about','note'],false]]);return}
 if(['exhibits','exhibitions','tours','halls'].includes(section)){const rows=pack[section];p.innerHTML=card(labels[section],'<div class="actions">'+button('Добавить '+singular[section],'add','primary')+(section==='exhibits'?button('Загрузить таблицу','csv')+button('Скачать шаблон для Excel','csv-template'): '')+'</div><input id="filter" type="search" aria-label="Найти запись" placeholder="Номер или название"><p id="count" class="muted" role="status"></p><div class="list" style="margin-top:15px">'+(rows.map(x=>'<button type="button" data-item="'+esc(x.id)+'">'+esc(x.title)+'<span>'+esc(x.id)+'</span></button>').join('')||'<p class="empty">Пока ничего не добавлено.</p>')+'</div>');const filter=$('#filter');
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
 if(section==='links'){
 const chosen=editingLink&&pack.exhibits.find(e=>e.id===editingLink.id)?.links?.[editingLink.index];
 const options=pack.exhibits.filter(eligible).map(e=>[e.id,e.title]);
 const unavailable=pack.exhibits.filter(e=>!eligible(e));
 p.innerHTML=card('Связи для Нитей истории','<p class="muted">Участвуют только доступные физические экспонаты. Создайте тему и объясните связь.</p><p class="hint">Подходящих предметов: '+options.length+' из '+pack.exhibits.length+'</p><form id="links" class="fields">'+select('from','От экспоната',editingLink?.id||'',options)+select('to','К экспонату',chosen?.to||'',options)+field('theme','Тема',chosen?.theme)+select('kind','Тип',chosen?.kind||'theme',[['theme','Тематика'],['chronology','Хронология'],['technology','Технология'],['biography','Биография'],['event','Событие']])+field('reason','Историческое объяснение',chosen?.reason,'textarea')+'<button>'+ (chosen?'Сохранить связь':'Добавить связь')+'</button>'+(chosen?button('Отменить редактирование','link-cancel'):'')+'</form>')+
 card('Существующие связи',pack.exhibits.flatMap(x=>(x.links||[]).map((l,i)=>'<div class="row"><span>'+esc(x.title)+' → '+esc(pack.exhibits.find(y=>y.id===l.to)?.title||l.to)+' · '+esc(l.reason)+'</span><div class="actions"><button type="button" class="secondary" data-edit-link="'+esc(x.id)+'/'+i+'">Изменить</button><button type="button" class="danger" data-link="'+esc(x.id)+'/'+i+'">Удалить</button></div></div>')).join('')||'<p class="empty">Нет связей.</p>')+
 card('Не участвуют в новых нитях',unavailable.map(e=>'<p>'+esc(e.title)+' — '+esc(e.available===false?'временно недоступен':kindName(e))+'</p>').join('')||'<p>Все предметы подходят.</p>');
 $('#links').onsubmit=e=>{e.preventDefault();const x=pack.exhibits.find(e=>e.id===val('from')),y=pack.exhibits.find(e=>e.id===val('to'));if(!x||!y||!eligible(x)||!eligible(y)||x.id===y.id)return fieldProblem('to','Выберите два разных доступных физических предмета.');if(!val('theme'))return fieldProblem('theme','Назовите общую тему.');if(!val('reason'))return fieldProblem('reason','Объясните историческую связь.');
 const previous=editingLink&&pack.exhibits.find(e=>e.id===editingLink.id);const link={to:y.id,theme:val('theme'),kind:val('kind'),reason:val('reason')};
 if((x.links||[]).some((l,i)=>l.to===link.to&&l.theme===link.theme&&!(previous===x&&i===editingLink?.index)))return fieldProblem('to','Такая связь с этой темой уже есть.');
 if(previous?.links&&editingLink)previous.links.splice(editingLink.index,1);
 x.tags=[...new Set([...(x.tags||[]),link.theme])];x.links=[...(x.links||[]),link];editingLink=null;renderPanel();commitForm()
 };return}
 if(section==='guide'){const x=pack.guide||{};p.innerHTML=card('Контакты экскурсионной службы','<form id="guide" class="fields">'+field('about','Описание',x.about,'textarea')+field('phone','Телефон',x.phone)+field('email','Почта',x.email)+field('hours','Часы работы',x.hours)+field('signupUrl','Ссылка записи',x.signupUrl)+field('telegram','Telegram',x.telegram)+'<button type="submit" class="primary">Сохранить черновик</button></form>');const readSlots=guideSlots($('#guide'),x.slots);$('#guide').onsubmit=e=>{e.preventDefault();if(!goodLink(val('signupUrl')))return fieldProblem('signupUrl','Введите ссылку, начинающуюся с https://');const data=Object.fromEntries(new FormData(e.target));const guide=optionalFields({...x},['about','phone','email','hours','signupUrl','telegram'],data),slots=readSlots();if(slots.some(s=>!s.date||!s.time||!s.title))return notify('Укажите дату, время и название каждой экскурсии.');guide.slots=slots.length?slots:undefined;pack.guide=guide;commitForm()};return}
 if(section==='stamps'){p.innerHTML=card('Штамп музея','<p class="hint">Уникальная отметка привязана к учреждению. Одноразовый код работает 10 минут, после использования становится недействительным.</p>'+field('stamp','Подпись штампа (до 12 знаков)',pack.museum.stamp||mid)+button('Обновить подпись','stamp')+(user.role==='editor'?'<p class="hint">Коды посещения выдаёт администратор музея.</p>':published?button('Выдать код посещения','code','primary'):'<p class="hint">Выдача кодов станет доступна после публикации музея.</p>')+'<div id="code-result"></div>')+card('QR для экспонатов','<p class="hint">Код открывает карточку после публикации экспоната. Не подтверждает физический визит.</p>'+select('qr-exhibit','Экспонат','',pack.exhibits.map(x=>[x.id,x.title]))+button('Показать QR','qr')+button('Подготовить лист QR-кодов','qr-batch')+'<div id="qr-result"></div><div id="qr-batch-result" aria-live="polite"></div>');return}
 if(section==='staff'){const museum=mid;const [r,invites,activity]=await Promise.all([api('museum/'+mid+'/staff'),api('museum/'+mid+'/invites'),api('museum/'+mid+'/staff-audit')]);if(!active()||section!=='staff'||museum!==mid)return;p.innerHTML=card('Сотрудники',r.map(x=>'<div class="row"><div><b>'+esc(x.login)+'</b><p class="muted">'+esc(roleLabel(x.role))+' · Последний вход: '+esc(formatTime(x.lastLogin))+'</p></div>'+((user.role==='platform'||x.role!=='manager')&&user.login!==x.login?'<button data-role-change="'+esc(x.login)+'" data-current-role="'+esc(x.role)+'">Изменить роль</button><button data-end-sessions="'+esc(x.login)+'">Завершить сеансы</button><button data-reset="'+esc(x.login)+'">Сбросить пароль</button><button data-revoke="'+esc(x.login)+'">Отозвать доступ</button>':'')+'</div>').join('')||'<p class="empty">Нет сотрудников.</p>')+card('Создать сотрудника вручную','<p class="hint">Резервный способ, если сотрудник не может зарегистрироваться по ссылке. Попросите его сменить выданный пароль после входа.</p><p class="hint"><b>Администратор музея:</b> публикует и управляет редакторами. <b>Редактор:</b> сохраняет черновики и отправляет на проверку. <b>Аналитик:</b> смотрит статистику.</p><form class="fields" id="staff" autocomplete="off">'+field('staff-login','Логин','','text','required maxlength="64" autocomplete="off" autocapitalize="none" spellcheck="false"')+field('staff-password','Пароль (9+ символов)','','password','required minlength="9" maxlength="256" autocomplete="new-password"')+select('role','Роль','analyst',[['analyst','Аналитик'],['editor','Редактор'],...(user.role==='platform'?[['manager','Администратор музея']]:[])])+'<button>Создать доступ</button></form>');p.insertAdjacentHTML('beforeend',card('Пригласить сотрудника','<p class="hint">Основной способ: выберите роль, создайте ссылку и передайте её лично. Ссылка действует 24 часа и один раз. Сотрудник сам выбирает пароль.</p><form id="invite-form" class="fields">'+select('invite-role','Права','analyst',[['analyst','Аналитик'],['editor','Редактор']])+'<button type="submit">Создать приглашение</button></form><div id="invite-result"></div><div class="list">'+invites.map(x=>'<div class="row"><span>'+esc(x.role==='editor'?'Редактор':'Аналитик')+' · до '+esc(formatTime(x.expires))+'</span><button type="button" class="secondary" data-invite-revoke="'+esc(x.id)+'">Отозвать</button></div>').join('')+'</div>'));
 p.children[1].before(p.children[2]);
 p.insertAdjacentHTML('beforeend',card('Журнал доступа сотрудников',activity.map(x=>'<div class="row"><div><b>'+esc(({login:'Вход',register:'Регистрация',role:'Смена роли',end_sessions:'Завершение сеансов',reset:'Сброс пароля',revoke:'Отзыв доступа',create:'Создание сотрудника',invite:'Создание приглашения',invite_revoke:'Отзыв приглашения'})[x.action]||x.action)+'</b><p class="muted">'+esc(x.actor)+' · '+esc(x.target)+' · '+esc(formatTime(x.created))+'</p></div></div>').join('')||'<p class="empty">Событий пока нет.</p>'));
 const drawInvite=()=>{const out=$('#invite-result');if(!out||!lastInvitation||lastInvitation.owner!==user.login||lastInvitation.museum!==mid||lastInvitation.expires<=Date.now()||!invites.some(i=>i.id===lastInvitation.id))return;
  const link=lastInvitation.link;out.innerHTML='<div class="invite-info"><p><b>Передайте ссылку сотруднику лично:</b></p><p>'+esc(roleLabel(lastInvitation.role)+' · до '+formatTime(lastInvitation.expires))+'</p><input readonly aria-label="Ссылка приглашения"><button type="button" class="secondary">Копировать ссылку</button><p class="hint">Эта ссылка доступна здесь до выхода или закрытия вкладки. Не публикуйте её.</p></div>';out.querySelector('input').value=link;out.querySelector('button').onclick=async()=>{try{await navigator.clipboard.writeText(link);notify('Ссылка скопирована')}catch{out.querySelector('input').select();notify('Скопируйте выделенную ссылку')}};
 };
 drawInvite();
 $('#invite-form').onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('button');if(submit.disabled||saving)return;const role=val('invite-role');submit.disabled=true;saving=true;root.inert=true;try{const invite=await api('museum/'+mid+'/invites','POST',{role});lastInvitation={owner:user.login,museum:mid,role,id:invite.id,expires:invite.expires,link:location.origin+'/cabinet/#invite='+invite.token};await renderPanel();notify('Приглашение готово. Скопируйте ссылку.')}catch(err){notify(err.message)}finally{saving=false;root.inert=false;submit.disabled=false;status()}};
 p.querySelectorAll('[data-invite-revoke]').forEach(b=>b.onclick=async()=>{if(!confirm('Отозвать приглашение?'))return;try{await api('museum/'+mid+'/invites','DELETE',{id:b.dataset.inviteRevoke});if(lastInvitation?.id===b.dataset.inviteRevoke)lastInvitation=null;await renderPanel();notify('Приглашение отозвано')}catch(err){notify(err.message)}});
 $('#staff').onsubmit=async e=>{e.preventDefault();const submit=e.target.querySelector('button[type=submit],button:not([type])');if(submit.disabled||saving)return;submit.disabled=true;saving=true;root.inert=true;try{await api('museum/'+mid+'/staff','POST',{login:val('staff-login'),password:raw('staff-password'),role:val('role')});transientForm=false;notify('Сотрудник добавлен');await renderPanel()}catch(e){notify(e.message)}finally{saving=false;root.inert=false;submit.disabled=false;status()}};return}
 if(section==='history'){const r=await api('museum/'+mid+'/history');if(!active())return;p.innerHTML=card('Журнал версий',r.map(x=>'<div class="row" style="margin:10px 0"><div><b>'+esc(({draft:'Изменение черновика',publish:'Публикация', 'before restore':'Снимок перед восстановлением'})[x.action]||x.action)+'</b><p class="muted">'+esc(x.actor)+' · '+esc(x.created)+'</p></div><button type="button" data-restore="'+x.id+'" class="secondary">В черновик</button></div>').join('')||'<p class="empty">Версий пока нет.</p>');return}
 if(section==='preview'){
 const m=pack.museum;
 p.innerHTML=card('Перед публикацией',readiness().length?'<ul class="readiness">'+readiness().map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<p>Основные сведения заполнены.</p>')+card('Предпросмотр черновика','<p class="muted">Мобильное представление содержимого. Это предварительный просмотр, не опубликованный экран приложения.</p><div class="preview app-preview">'+photoMarkup(m.cover?.src)+'<span class="tag">'+esc(m.city)+'</span><h2>'+esc(m.name)+'</h2><p>'+esc(m.address)+'</p>'+[['Часы работы',m.hours],['Билеты',m.price],['Посещение',m.access],['Доступность',m.accessibility],['Контакты',m.phone],['Описание',m.about],['Примечание',m.note]].filter(x=>x[1]).map(([k,v])=>'<p><b>'+esc(k)+'</b><br>'+esc(v)+'</p>').join('')+'<div class="preview-action">Экскурсии</div><div class="preview-action secondary">Самостоятельный осмотр</div>'+(pack.exhibits.some(eligible)?'<div class="preview-action thread">Нити истории</div>':'')+'</div>')+card('Экспонаты','<div class="fields">'+select('preview-exhibit','Выберите экспонат','',pack.exhibits.map(e=>[e.id,e.title]))+'<div id="exhibit-preview" class="preview"></div></div>')+card('Экскурсии',pack.tours.map(t=>'<details><summary>'+esc(t.title)+' · '+t.minutes+' мин</summary><ol>'+t.stops.map(id=>'<li>'+esc(pack.exhibits.find(e=>e.id===id)?.title||id)+'</li>').join('')+'</ol></details>').join('')||'<p>Нет экскурсий.</p>')+card('Выставки',pack.exhibitions.map(x=>'<p><b>'+esc(x.title)+'</b> '+esc([x.from,x.to].filter(Boolean).join(' — '))+'</p>').join('')||'<p>Нет выставок.</p>')+(published?card('Опубликованная версия','<a href="/museum/'+esc(mid)+'" target="_blank" rel="noopener">Открыть в приложении</a>'):'');
 const draw=()=>{const e=pack.exhibits.find(x=>x.id===val('preview-exhibit'));$('#exhibit-preview').innerHTML=e?'<div class="media-preview">'+e.photos.map(x=>photoMarkup(x.src)).join('')+'</div><h3>'+esc(e.title)+'</h3><p class="muted">'+esc([kindName(e),e.year,e.available===false?'Временно недоступен':'',e.draft!==false?'Требует сверки':''].filter(Boolean).join(' · '))+'</p>'+['short','long','kid'].filter(k=>e.text[k]).map(k=>'<details '+(k==='short'?'open':'')+'><summary>'+({short:'Коротко',long:'Подробно',kid:'Детям'})[k]+'</summary><p>'+esc(e.text[k])+'</p>'+(e.audio?.[k]?'<audio controls preload="none" src="'+esc(mediaUrl(e.audio[k]))+'"></audio>':'')+'</details>').join(''):'Нет экспонатов.'};$('#f-preview-exhibit').onchange=draw;draw();return
 }

 }catch(e){if(active())p.innerHTML='<div class="card"><p role="alert">'+esc(e.message)+'</p>'+button('Повторить загрузку','panel-retry')+'</div>'}}
function editItem(p){const rows=pack[section],x=rows.find(x=>x.id===selected)||{},fresh=!x.id;let fields=field('id',section==='exhibits'?'Номер или код на табличке (если нет - оставьте созданный код)':'Внутренний код (создаётся автоматически)',x.id||(fresh?randomId():''),'text',fresh?'required pattern="[A-Za-z0-9][A-Za-z0-9_\\-]{0,63}"':'readonly')+field('title','Название',x.title,'text','required');
 if(section==='exhibits')fields+=field('year','Датировка',x.year)+select('hall','Зал',x.hall||'',[['','Не указан'],...pack.halls.map(h=>[h.id,h.title])])+select('visitKind','Что увидит посетитель',x.visitKind||'object',[['object','Физический предмет в музее'],['story','Историческая справка'],['external','Объект вне экспозиции']])+field('short','Краткое описание',x.text?.short,'textarea')+field('long','Подробное описание',x.text?.long,'textarea')+field('kid','Детский текст',x.text?.kid,'textarea')+field('photos','Фотографии',(x.photos||[]).map(i=>i.src).join(', '))+field('audio','Аудио: подробное',x.audio?.long)+field('audioShort','Аудио: короткое',x.audio?.short)+field('audioKid','Аудио: детское',x.audio?.kid)+field('tags','Темы через запятую',(x.tags||[]).join(', '))+field('epoch','Эпоха',x.epoch)+field('purpose','Назначение',x.purpose)+field('people','Персоналии (через запятую)',(x.people||[]).join(', '))+field('inventors','Изобретатели',(x.inventors||[]).join(', '))+field('technologies','Технологии',(x.technologies||[]).join(', '))+field('events','События',(x.events||[]).join(', '))+field('facts','Факты: один на строку (название: значение)',(x.facts||[]).map(f=>f.label+': '+f.value).join('\n'),'textarea')+field('question','Вопрос посетителю',x.question)+select('available','Доступность',x.available===false?'no':'yes',[['yes','Доступен'],['no','Временно недоступен']])+select('draft','Сверка сведений',x.draft===false?'no':'yes',[['yes','Требует сверки'],['no','Проверено']]);
 if(section==='exhibitions')fields+=select('kind','Тип',x.kind||'temporary',[['temporary','Временная'],['permanent','Постоянная']])+field('from','Начало',dateInput(x.from),'date')+field('to','Окончание',dateInput(x.to),'date')+field('location','Зал',x.location)+field('price','Стоимость',x.price)+field('about','Описание',x.about,'textarea')+field('cover','Фотография',x.cover?.src)+select('tourId','Экскурсия',x.tourId||'',[['','Нет'],...pack.tours.map(t=>[t.id,t.title])])+select('inTicket','Входит в билет',x.inTicket===undefined?'':String(x.inTicket),[['','Не указано'],['true','Да'],['false','Нет']]);
 if(section==='tours')fields+=select('kind','Тип',x.kind||'overview',[['overview','Обзорная'],['theme','Тематическая'],['exhibition','Выставка']])+field('subtitle','Описание',x.subtitle)+field('minutes','Длительность, мин',x.minutes||30,'number','min="1"')+field('stops','ID экспонатов по порядку',(x.stops||[]).join(', '))+select('kids','Подходит детям',x.kids?'yes':'no',[['no','Нет'],['yes','Да']]);
 if(section==='halls')fields+=field('plan','Изображение плана зала',x.plan);
 p.insertAdjacentHTML('afterbegin',card(fresh?'Новая запись':'Редактирование','<button type="button" class="secondary back-list" data-action="cancel">← К списку</button><form class="fields" id="item">'+fields+'<div class="actions editor-actions"><button type="submit" class="primary">Сохранить черновик</button>'+(!fresh?button('Удалить','delete','danger'):'')+button('Отмена','cancel')+'</div></form>'));
 if(section==='exhibits'){fileControls('photos',true);fileControls('audio',false,true);fileControls('audioShort',false,true);fileControls('audioKid',false,true);
 groupFields($('#item'),[['Обязательно: код, название и описание',['id','title','visitKind','short'],true],['Дополнительно: датировка, зал и фотографии',['year','hall','photos'],true],['Расширенные тексты',['long','kid','question'],false],['Аудиогид',['audio','audioShort','audioKid'],false],['Исторические сведения и темы',['tags','epoch','purpose','people','inventors','technologies','events','facts'],false],['Статус экспоната',['available','draft'],false]]);
 }
 if(section==='exhibitions')fileControls('cover');
 if(section==='halls')fileControls('plan');
 if(section==='tours')routeEditor(x.stops||[]);
 $('#item').onsubmit=e=>{e.preventDefault();const b=Object.fromEntries(new FormData(e.target));if(!knownId(b.id)||(fresh&&rows.some(r=>r.id===b.id)))return fieldProblem('id','Введите уникальный номер или код (до 64 латинских букв, цифр, дефисов и подчёркиваний).');if(!b.title.trim())return fieldProblem('title','Введите название.');let o={...x,id:b.id,title:b.title.trim()};if(section==='exhibits'){if(csvList(b.photos).some(src=>!mediaLink(src,'image')))return fieldProblem('photos','Загрузите фото или укажите прямые HTTPS-ссылки.');for(const key of ['audio','audioShort','audioKid'])if(!mediaLink(b[key]?.trim(),'audio'))return fieldProblem(key,'Загрузите MP3 или укажите прямую HTTPS-ссылку.');if(!b.short.trim()&&!b.long.trim())return fieldProblem('short','Добавьте хотя бы краткое или подробное описание.');if(b.facts.split(/\r?\n/).some(f=>f.trim()&&(!f.includes(':')||!f.split(':')[0].trim()||!f.slice(f.indexOf(':')+1).trim())))return fieldProblem('facts','Укажите название и значение каждого факта через двоеточие.');Object.assign(o,{year:b.year||undefined,hall:b.hall||undefined,visitKind:b.visitKind,epoch:b.epoch||undefined,purpose:b.purpose||undefined,photos:csvList(b.photos).map(src=>x.photos?.find(p=>p.src===src)||{src}),tags:[...new Set([...csvList(b.tags),...(x.links||[]).map(l=>l.theme)])],text:unwrap({short:b.short.trim(),long:b.long.trim(),kid:b.kid.trim()}),audio:unwrap({long:b.audio,short:b.audioShort,kid:b.audioKid}),people:csvList(b.people),inventors:csvList(b.inventors),technologies:csvList(b.technologies),events:csvList(b.events),question:b.question.trim()||undefined,available:b.available==='yes',draft:b.draft==='yes',facts:b.facts.split(/\r?\n/).filter(f=>f.trim()).map(f=>({label:f.split(':')[0].trim(),value:f.slice(f.indexOf(':')+1).trim()}))})}
 if(section==='exhibitions'){if(!mediaLink(b.cover?.trim(),'image'))return fieldProblem('cover','Загрузите фото или укажите прямую HTTPS-ссылку.');if(b.from&&b.to&&b.from>b.to)return fieldProblem('to','Окончание выставки не может быть раньше начала.');Object.assign(o,unwrap(b),{from:dateDisplay(b.from),to:dateDisplay(b.to),tourId:b.tourId||undefined,cover:b.cover?{src:b.cover}:undefined,location:b.location||undefined,price:b.price||undefined,about:b.about||undefined,inTicket:b.inTicket===''?undefined:b.inTicket==='true'});}
 if(section==='tours'){if(!csvList(b.stops).length){notify('Добавьте хотя бы одну остановку из списка.');$('#stop-picker')?.focus();return}Object.assign(o,{kind:b.kind,subtitle:b.subtitle||undefined,minutes:Number(b.minutes),stops:csvList(b.stops),kids:b.kids==='yes'})}
 if(section==='halls'){if(!mediaLink(b.plan?.trim(),'image'))return fieldProblem('plan','Загрузите план зала или укажите HTTPS-ссылку.');o.plan=b.plan||undefined;}
 pack[section]=fresh?[...rows,o]:rows.map(r=>r.id===x.id?o:r);selected=null;renderPanel();commitForm()};
}
function parseCSV(input){let rows=[],r=[],s='',quoted=false;const sep=input.split(/\r?\n/)[0].includes(';')?';':',';for(let i=0;i<input.length;i++){const c=input[i];if(c==='"'){if(quoted&&input[i+1]==='"'){s+='"';i++}else quoted=!quoted}else if(!quoted&&c===sep){r.push(s);s=''}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&input[i+1]==='\n')i++;r.push(s);rows.push(r);r=[];s=''}else s+=c}if(quoted)throw Error('Незакрытые кавычки');if(s||r.length){r.push(s);rows.push(r)}return rows}
let applyingFromToolbar=false;

root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||saving)return;
 if(!b.dataset.action&&!b.dataset.section&&!b.dataset.item&&!b.dataset.link&&!b.dataset.editLink&&!b.dataset.openMuseum&&!b.dataset.requestStatus&&!b.dataset.reset&&!b.dataset.revoke&&!b.dataset.roleChange&&!b.dataset.endSessions&&!b.dataset.restore)return;
 try{
 const action=b.dataset.action;
 if(action==='save'||action==='retry-save'){await trySave();return}
 if(action==='panel-retry'){await renderPanel();return}
 if(action==='recovery-download'){downloadRecovery();return}
 if(action==='recovery-reload'){if(confirm('Открыть текущую версию сервера? Несохранённые изменения в этой вкладке будут удалены.'))await load(true);return}
 if(['publish','review'].includes(action)&&(pending||dirty||recoveryConflict)){if(!await trySave()||recoveryConflict)return}
 if((b.dataset.section||b.dataset.item||b.dataset.link||b.dataset.editLink||['add','cancel','csv','link-cancel'].includes(action))&&!await discard())return;
 
 if(b.dataset.openMuseum){await switchMuseum(b.dataset.openMuseum);if(b.dataset.openMuseum===mid&&section==='platform'){section='overview';render()}return}
 if(b.dataset.section){transientForm=false;section=b.dataset.section;selected=null;editingLink=null;menuOpen=false;listQuery='';render();window.scrollTo(0,0);return}
 if(b.dataset.item){selected=b.dataset.item;renderPanel();return}
 if(b.dataset.editLink){const [id,i]=b.dataset.editLink.split('/');editingLink={id,index:Number(i)};renderPanel();return}
 if(b.dataset.link){const [id,i]=b.dataset.link.split('/');if(!confirm('Удалить эту связь из черновика?'))return;pack.exhibits.find(x=>x.id===id).links.splice(+i,1);mark();renderPanel();await persistDraft();return}
 if(b.dataset.requestStatus){const [id,status]=b.dataset.requestStatus.split('/');await api('requests','PATCH',{id:Number(id),status});notify('Статус обновлён');renderPanel();return}
 if(b.dataset.endSessions){if(confirm('Завершить все сеансы сотрудника '+b.dataset.endSessions+'?')){await api('museum/'+mid+'/staff','PUT',{login:b.dataset.endSessions,operation:'endSessions'});await renderPanel();notify('Сеансы завершены')}return}
 if(b.dataset.roleChange){const login=b.dataset.roleChange,museum=mid,dialog=document.createElement('dialog');dialog.innerHTML='<form class="fields"><h2>Изменить роль</h2><p>'+esc(login)+' · При изменении все сеансы завершатся.</p>'+select('change-role','Новая роль',b.dataset.currentRole,[['analyst','Аналитик'],['editor','Редактор'],...(user.role==='platform'?[['manager','Администратор музея']]:[])])+'<div class="actions"><button type="submit">Сохранить</button><button type="button" class="secondary" id="role-cancel">Отмена</button></div></form>';document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.querySelector('#role-cancel').onclick=()=>dialog.close();dialog.querySelector('form').onsubmit=async ev=>{ev.preventDefault();const submit=ev.target.querySelector('button[type=submit]');if(submit.disabled)return;submit.disabled=true;try{await api('museum/'+museum+'/staff','PUT',{login,operation:'role',role:dialog.querySelector('#f-change-role').value});dialog.close();await renderPanel();notify('Роль сохранена')}catch(err){notify(err.message)}finally{submit.disabled=false}};dialog.showModal();return}
 if(b.dataset.reset){const login=b.dataset.reset,museum=mid;const dialog=document.createElement('dialog');dialog.innerHTML='<form class="fields"><h2>Смена пароля сотрудника</h2><p>'+esc(login)+' · все его сеансы завершатся.</p>'+field('reset-password','Новый пароль для сотрудника','','password','required minlength="9" maxlength="256" autocomplete="new-password"')+'<div class="actions"><button type="submit">Сменить пароль</button><button type="button" class="secondary" id="reset-cancel">Отмена</button></div></form>';document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove());dialog.querySelector('#reset-cancel').onclick=()=>dialog.close();dialog.querySelector('form').onsubmit=async ev=>{ev.preventDefault();try{const submit=ev.target.querySelector('button[type=submit]');if(submit.disabled)return;submit.disabled=true;try{await api('museum/'+museum+'/staff','PATCH',{login,password:dialog.querySelector('#f-reset-password').value});dialog.close();notify('Пароль изменён. Попросите сотрудника сменить его после входа.')}finally{submit.disabled=false}}catch(err){notify(err.message)}};dialog.showModal();return}
 if(b.dataset.revoke){if(confirm('Закрыть доступ для '+b.dataset.revoke+' и завершить все сеансы?')){await api('museum/'+mid+'/staff','DELETE',{login:b.dataset.revoke});await renderPanel();notify('Доступ отозван')}return}
 if(b.dataset.restore){if(confirm((dirty||pending?'Несохранённые правки будут потеряны. ':'')+'Восстановить в черновик?')){await api('museum/'+mid+'/restore','POST',{id:+b.dataset.restore,revision});await load(true);notify('Версия восстановлена')}return}
 const a=b.dataset.action;if(!a)return;
 if(['save','publish','review'].includes(a)){saving=true;root.inert=true;status()}
 if(a==='logout'){if(!await leaveMuseum())return;await api('logout','POST');clearRecovery();pruneRecovery();pending=dirty=false;saveError='';login();return}
 if(a==='review'){if(dirty)return notify('Сначала сохраните черновик');if(published&&!publicationChanged)return notify('Нет новых изменений для проверки.');review=await api('museum/'+mid+'/review','POST',{revision});status();notify('Черновик отправлен на проверку');return}
 if(a==='publish'){if(dirty)return notify('Сначала сохраните черновик');if(published&&!publicationChanged)return notify('Изменений для публикации нет.');const warnings=readiness();if(!confirm('Опубликовать сохранённый черновик? Посетители увидят изменения.'+(warnings.length?'\n\nПеред публикацией проверьте:\n• '+warnings.join('\n• '):'\nПроверка заполнения: основные сведения есть.')))return;const r=await api('museum/'+mid+'/publish','POST',{revision});revision=r.revision;pack=r.pack;published=true;publishedVersion=r.pack.version;publicationChanged=false;review=null;render();notify('Опубликовано в каталоге');return}
 if(a==='link-cancel'){editingLink=null;renderPanel();return}
 if(a==='new-museum'){section='new';render();return}if(a==='add'){selected='';renderPanel();return}if(a==='cancel'){selected=null;renderPanel();return}
 if(a==='delete'){
 const refs=section==='exhibits'?[...pack.tours.filter(t=>t.stops.includes(selected)).map(t=>t.title),...pack.exhibits.filter(e=>e.links?.some(l=>l.to===selected)).map(e=>e.title)]:section==='halls'?pack.exhibits.filter(e=>e.hall===selected).map(e=>e.title):section==='tours'?pack.exhibitions.filter(e=>e.tourId===selected).map(e=>e.title):[];
 if(refs.length)return notify('Сначала удалите связи: '+refs.slice(0,5).join(', '));
 if(confirm('Удалить запись из черновика?')){pending=false;pack[section]=pack[section].filter(x=>x.id!==selected);selected=null;mark();renderPanel();await persistDraft()}return}
 if(a==='csv-template'){const a=document.createElement('a'),blob=new Blob(['\uFEFFid;title;short;year;hall;long;kid;tags;visitKind;available;draft\n'],{type:'text/csv;charset=utf-8'});a.href=URL.createObjectURL(blob);a.download='exhibits-template.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);return}
 if(a==='csv'){
 const input=document.createElement('input'),target=pack;input.type='file';input.accept='.csv,text/csv';
 input.onchange=async()=>{try{
  if(pack!==target||section!=='exhibits')throw Error('Откройте список экспонатов снова');
  if(!input.files[0]||input.files[0].size>2_000_000)throw Error('Таблица не должна превышать 2 МБ');
  const [rawHeader,...rows]=parseCSV((await input.files[0].text()).replace(/^\uFEFF/,''));const header=(rawHeader||[]).map(h=>h.trim());const need=['title','short'];
  if(header.some(h=>!h)||new Set(header).size!==header.length)throw Error('Проверьте заголовки таблицы. У каждого столбца должно быть своё непустое название.');
  if(need.some(x=>!header.includes(x)))throw Error('В таблице обязательны столбцы title (название) и short (описание). Используйте шаблон.');
  const ids=new Set(pack.exhibits.map(x=>x.id)),add=[],errors=[];
  rows.forEach((row,i)=>{if(!row.some(v=>v.trim()))return;
   if(row.length!==header.length){
    errors.push({row:i+2,title:'Столбцы',error:'ожидается '+header.length+', получено '+row.length+'. Проверьте разделители и кавычки.'});
    return;
   }
   const x=Object.fromEntries(header.map((h,n)=>[h,(row[n]||'').trim()]));const id=x.id||randomId(),kind=x.visitKind||'object',error=[];
   if(!knownId(id)||ids.has(id))error.push('неверный или повторяющийся код');
   if(!x.title)error.push('нет названия');if(!x.short)error.push('нет краткого описания');if(x.hall&&!pack.halls.some(h=>h.id===x.hall))error.push('неизвестный зал');if(!['object','story','external'].includes(kind))error.push('неверный тип предмета');
   if(x.available&&!['true','false'].includes(x.available.toLowerCase()))error.push('доступность: true или false');
   if(x.draft&&!['true','false'].includes(x.draft.toLowerCase()))error.push('сверка: true или false');
   if(error.length){errors.push({row:i+2,title:x.title||id,error:error.join(', ')});return}
   ids.add(id);add.push({id,title:x.title,year:x.year||undefined,hall:x.hall||undefined,visitKind:kind,available:x.available?.toLowerCase()!=='false',draft:x.draft?.toLowerCase()!=='false',photos:[],tags:csvList(x.tags),text:unwrap({short:x.short,long:x.long,kid:x.kid})})
  });
  const d=document.createElement('dialog');d.className='import-dialog';d.innerHTML='<h2>Проверка таблицы</h2><p class="hint">Готово к добавлению: '+add.length+' · Ошибок: '+errors.length+'. Новые предметы по умолчанию требуют сверки.</p>'+(errors.length?'<ul class="readiness">'+errors.slice(0,100).map(e=>'<li>Строка '+e.row+' ('+esc(e.title)+'): '+esc(e.error)+'</li>').join('')+'</ul>':'')+'<div class="import-preview">'+add.slice(0,30).map(e=>'<p><b>'+esc(e.title)+'</b> · '+esc(kindName(e))+'</p>').join('')+'</div><div class="actions"><button type="button" id="import-confirm" '+(!add.length||errors.length?'disabled':'')+'>Добавить '+add.length+' в черновик</button><button type="button" class="secondary" id="import-cancel">Закрыть</button></div>';
  document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelector('#import-cancel').onclick=()=>d.close();
  d.querySelector('#import-confirm').onclick=async()=>{if(pack!==target||section!=='exhibits'){d.close();return notify('Откройте список экспонатов снова.')}pack.exhibits.push(...add);d.close();mark();renderPanel();await persistDraft()};d.showModal();
 }catch(err){notify(err.message)}};input.click();return}
 if(a==='stamp'){pack.museum.stamp=val('stamp').slice(0,12);mark();await persistDraft();return}
 if(a==='code'){const r=await api('museum/'+mid+'/codes','POST',{});$('#code-result').innerHTML='<p class="hint">Срок действия: 10 минут</p><img class="qr" alt="Одноразовый QR-код" src="'+esc(r.qr)+'"><input readonly value="'+esc(location.origin+r.url)+'"><a href="'+esc(r.url)+'" target="_blank">Открыть ссылку</a>';return}
 if(a==='qr-batch'){
 const target=$('#qr-batch-result');const exhibits=pack.exhibits.filter(e=>e.visitKind==='object'&&e.available!==false);
 if(!exhibits.length)return notify('Нет доступных физических экспонатов.');
 if(exhibits.length>100)return notify('Для одного листа поддерживается до 100 предметов. Подготовьте QR отдельно.');
 saving=true;root.inert=true;status();const result=[];const failures=[];
 for(const item of exhibits){target.textContent='Подготовка '+(result.length+failures.length+1)+' из '+exhibits.length;try{const r=await api('museum/'+mid+'/qr','POST',{id:item.id});result.push({item,qr:r.qr})}catch(err){failures.push(item.title+': '+err.message)}}
 target.innerHTML='<p class="hint">Готово: '+result.length+' из '+exhibits.length+'. '+esc(failures.join('; '))+'</p>'+(result.length?button('Распечатать QR-коды','qr-print')+'<div id="qr-print-sheet">'+result.map(({item,qr})=>'<div class="qr-label"><img alt="QR '+esc(item.title)+'" src="'+esc(qr)+'"><b>'+esc(item.title)+'</b><small>'+esc(pack.museum.name)+'</small></div>').join('')+'</div>':'');return}
 if(a==='qr-print'){window.print();return}
 if(a==='qr'){const id=val('qr-exhibit');if(!id)return notify('Сначала добавьте экспонат');const r=await api('museum/'+mid+'/qr','POST',{id});$('#qr-result').innerHTML='<img class="qr" alt="QR экспоната" src="'+esc(r.qr)+'"><input readonly value="'+esc(location.origin+r.url)+'">'+download(mid+'-'+id+'.png',r.qr);return}
 }catch(e){notify(e.message)}finally{saving=false;root.inert=false;status()}});
init();
