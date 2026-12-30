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

test('Пакет принимает текстовые условия посещения и отклоняет неверные типы',()=>{
 const x=copy(pack);Object.assign(x.museum,{price:'По записи',access:'Тестовый пропуск',accessibility:'Тестовая доступность'});
 assert.equal(isPack(x,'tv'),true);
 for(const field of ['price','access','accessibility']){const broken=copy(x);broken.museum[field]={};assert.equal(isPack(broken,'tv'),false);}
});
