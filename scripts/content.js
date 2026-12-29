// Проверяет папки музеев и обновляет каталог: размер для скачивания, число экскурсий,
// выставки для главной. С аргументом копирует всё в папку сайта.
//
//   node scripts/content.js            проверить и обновить content/catalog.json
//   node scripts/content.js site/content   то же + выложить на сайт (GitHub Pages)

const fs = require('fs');
const path = require('path');
const { isCatalog, isPack } = require('../src/data/validate.ts');

const ROOT = path.join(__dirname, '..', 'content');
const out = process.argv[2];
const catalogFile = path.join(ROOT, 'catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const errors = [];
if (!isCatalog(catalog)) throw new Error('Некорректная структура каталога');

function dirSize(dir) {
  let n = 0;
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, f.name);
    n += f.isDirectory() ? dirSize(p) : fs.statSync(p).size;
  }
  return n;
}

for (const m of catalog.museums) {
  const dir = path.join(ROOT, 'museums', m.id);
  const file = path.join(dir, 'pack.json');
  if (!fs.existsSync(file)) {
    m.connected = false;
    continue;
  }
  const pack = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!isPack(pack, m.id)) {
    errors.push(`${m.id}: некорректная структура пакета, формат или ссылки на экспонаты и залы`);
    continue;
  }
  const sources = [
    pack.museum.cover?.src,
    ...pack.halls.map(h=>h.plan),
    ...pack.exhibits.flatMap((e) => [...e.photos.map((p) => p.src), ...Object.values(e.audio ?? {})]),
    ...pack.exhibitions.map((x) => x.cover?.src),
  ].filter(Boolean);
  for (const src of sources) {
    if (!/^https?:/.test(src) && (!fs.existsSync(path.join(dir, src)) || !fs.statSync(path.join(dir, src)).isFile()))
      errors.push(`${m.id}: нет медиафайла ${src}`);
  }
  Object.assign(m,pack.museum);
  m.connected = true;
  m.packVersion = pack.version;
  m.packBytes = dirSize(dir);
  m.tours = pack.tours.filter(t=>t.stops.some(id=>pack.exhibits.some(e=>e.id===id&&e.available!==false))).length;
  m.hasKids = pack.exhibits.some((e) => e.text && e.text.kid);
  m.exhibitions = (pack.exhibitions || []).map((x) => ({ ...x }));
  if (!m.exhibitions.length) delete m.exhibitions;
  // Номера и названия экспонатов для поиска на главной, без текстов и фото
  m.exhibits = pack.exhibits.map((e) => ({ id: e.id, title: e.title, available:e.available, visitKind:e.visitKind }));
}

if (errors.length) {
  console.error('Ошибки в данных музеев:\n' + errors.join('\n'));
  process.exit(1);
}

fs.writeFileSync(catalogFile, JSON.stringify(catalog, null, 1) + '\n');
console.log(`Каталог: ${catalog.museums.length} музеев, подключено ${catalog.museums.filter((m) => m.connected).length}`);

if (out) {
  fs.cpSync(ROOT, out, { recursive: true });
  console.log(`Данные выложены в ${out}`);
}
