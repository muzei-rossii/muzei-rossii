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
