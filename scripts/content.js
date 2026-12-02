// Проверяет папки музеев и обновляет каталог: размер для скачивания, число экскурсий,
// выставки для главной. С аргументом копирует всё в папку сайта.
//
//   node scripts/content.js            проверить и обновить content/catalog.json
//   node scripts/content.js site/content   то же + выложить на сайт (GitHub Pages)

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'content');
const out = process.argv[2];
const catalogFile = path.join(ROOT, 'catalog.json');
const catalog = JSON.parse(fs.readFileSync(catalogFile, 'utf8'));
const errors = [];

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
  const ids = new Set(pack.exhibits.map((e) => e.id));
  for (const t of pack.tours) for (const s of t.stops) if (!ids.has(s)) errors.push(`${m.id}: в экскурсии «${t.title}» нет экспоната № ${s}`);
  for (const e of pack.exhibits) {
    if (!e.text || !(e.text.short || e.text.long)) errors.push(`${m.id}: у № ${e.id} нет текста`);
    for (const p of e.photos || []) if (!/^https?:/.test(p.src) && !fs.existsSync(path.join(dir, p.src))) errors.push(`${m.id}: нет файла ${p.src}`);
  }
  m.connected = true;
  m.packVersion = pack.version;
  m.packBytes = dirSize(dir);
  m.tours = pack.tours.length;
  m.hasKids = pack.exhibits.some((e) => e.text && e.text.kid);
  m.exhibitions = (pack.exhibitions || []).map((x) => ({ id: x.id, title: x.title, from: x.from, to: x.to, cover: x.cover }));
  if (!m.exhibitions.length) delete m.exhibitions;
  // Номера и названия экспонатов для поиска на главной, без текстов и фото
  m.exhibits = pack.exhibits.map((e) => ({ id: e.id, title: e.title }));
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
