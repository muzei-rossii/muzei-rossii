const test = require('node:test');
const assert = require('node:assert/strict');
const { isCatalog, isPack } = require('../src/data/validate.ts');
const { parseCode } = require('../src/lib/qr.ts');
const catalog = require('../content/catalog.json');
const pack = require('../content/museums/tv/pack.json');
const copy = (data) => JSON.parse(JSON.stringify(data));

test('Пилотный каталог и пакет валидны', () => {
  assert.equal(isCatalog(catalog), true);
  assert.equal(isPack(pack, 'tv'), true);
});
test('Каталог отклоняет несовместимый формат, дубликаты и неверные координаты', () => {
  for (const edit of [
    (x) => x.formatVersion = 2,
    (x) => x.museums.push(x.museums[0]),
    (x) => x.museums[0].lat = 100,
    (x) => x.museums[0].connected = 'yes',
  ]) { const x = copy(catalog); edit(x); assert.equal(isCatalog(x), false); }
});
test('Пакет отклоняет неверный музей, версию, массивы, ссылки и тексты', () => {
  assert.equal(isPack(pack, 'other'), false);
  for (const edit of [
    (x) => x.version = 0,
    (x) => x.exhibits = null,
    (x) => x.exhibits.push(x.exhibits[0]),
    (x) => x.exhibits[0].text = {},
    (x) => x.exhibits[0].hall = 'missing',
    (x) => x.exhibits[0].photos = [{ src: '../foo.jpg' }],
    (x) => x.tours[0].stops = [],
    (x) => x.tours[0].stops.push('99999'),
  ]) { const x = copy(pack); edit(x); assert.equal(isPack(x, 'tv'), false); }
});
test('Локальные URI допустимы только для скачанного пакета', () => {
  const x = copy(pack); x.exhibits[0].photos = [{ src: 'file:///local/media/1.jpg' }];
  assert.equal(isPack(x, 'tv'), false);
  assert.equal(isPack(x, 'tv', true), true);
});
test('QR открывает музей или экспонат без предварительного выбора музея', () => {
  assert.deepEqual(parseCode('https://muzei-rossii.github.io/muzei-rossii/m/tv'), { museumId: 'tv' });
  assert.deepEqual(parseCode('https://muzei-rossii.github.io/muzei-rossii/e/tv/105'), { museumId: 'tv', exhibitId: '105' });
  assert.deepEqual(parseCode('https://museum.example/e/tv/105', 'https://museum.example'), { museumId: 'tv', exhibitId: '105' });
  assert.deepEqual(parseCode('105'), { exhibitId: '105' });
  assert.deepEqual(parseCode('muzei://exhibit/105'), { exhibitId: '105' });
});
test('QR не принимает посторонние ссылки и случайные цифры', () => {
  for (const x of ['https://example.com/e/tv/105', 'random105', '123456', '/e/tv/../105', '']) assert.equal(parseCode(x), null);
});
test('Граф отклоняет неизвестные связи и связи с самим собой',()=>{
 for(const to of ['999','101','constructor']){const x=copy(pack);x.exhibits[0].links[0].to=to;assert.equal(isPack(x,'tv'),false);}
});
test('Безопасность QR: никакой произвольной схемы, управляющих символов, зарезервированных идентификаторов и слишком длинных кодов',()=>{
 for(const x of ['javascript:alert(1)','https://muzei-rossii.github.io@evil.test/e/tv/105','/e/constructor/105','/e/tv/__proto__','/e/tv/%2e%2e','muzei://e/tv/105?foo=x','/e/tv/105\u0000','x'.repeat(513)])assert.equal(parseCode(x),null);
 assert.deepEqual(parseCode('muzei-lab://e/tv/105'),{museumId:'tv',exhibitId:'105'});
});
test('Музейный пакет принимает только защищенные внешние медиа и ссылки',()=>{
 for(const target of ['http://example.test/a.jpg','javascript:alert(1)','https://example.test/has space']){const x=copy(pack);x.exhibits[0].photos=[{src:target}];assert.equal(isPack(x,'tv'),false);}
});

 test('Official QR works across main and test; lookalike domains rejected',()=>{
 for(const host of ['https://muzei-rossii.netlify.app','https://test-museum-rossii.netlify.app','https://muzei-rossii.gitverse.site/test-museum','https://muzei-rossii.gitverse.site/muzei-rossii-web']) assert.deepEqual(parseCode(host+'/e/tv/105'),{museumId:'tv',exhibitId:'105'});
 for(const host of ['https://muzei-rossii.netlify.app.evil.test','https://muzei-rossii.netlify.app@evil.test']) assert.equal(parseCode(host+'/e/tv/105'),null);
 });
 test('Guide links cannot use unsafe URI schemes or embedded credentials',()=>{
 for(const url of ['javascript:alert(1)','http://t.me/x','https://user:pass@example.org/x','https://','https://example.org\\x']){const x=copy(pack);x.guide.telegram=url;assert.equal(isPack(x,'tv'),false);}
 const x=copy(pack);x.guide.telegram='https://t.me/example';assert.equal(isPack(x,'tv'),true);
 });

test('Буквенный номер вводится вручную, а чужая QR-ссылка остаётся запрещена',()=>{const {parseManualId}=require('../src/lib/qr.ts');assert.equal(parseManualId('А-1'),null);assert.equal(parseManualId('A-100'), 'A-100');assert.equal(parseManualId('№ 123456'), '123456');assert.equal(parseManualId('constructor'),null);assert.equal(parseManualId('https://bad.test/e/tv/a'),null);assert.deepEqual(parseCode('https://ros-muzei.ru/e/tv/A-100'),{museumId:'tv',exhibitId:'A-100'});});
test('Каталог передаёт условия посещения, обложку и статус экспоната',()=>{const x=copy(catalog);Object.assign(x.museums[0],{hours:'10:00–18:00',access:'По записи',price:'Бесплатно',accessibility:'Лифт',cover:{src:'media/cover.jpg'},exhibits:[{id:'A-1',title:'Предмет',visitKind:'object',available:false}]});assert.equal(isCatalog(x),true);x.museums[0].cover={src:'../x.jpg'};assert.equal(isCatalog(x),false)});
test('Недоступные предметы исключаются из готового и короткого маршрута',()=>{const {tourById,timed}=require('../src/lib/museum.ts');const x=copy(pack);x.exhibits[0].available=false;assert.ok(!tourById(x,'overview').stops.includes(x.exhibits[0].id));assert.ok(!timed(x,30,'short',1).stops.includes(x.exhibits[0].id));x.exhibits.forEach(e=>e.available=false);assert.equal(tourById(x,'overview'),undefined);assert.equal(timed(x,30,'short',1),undefined)});
