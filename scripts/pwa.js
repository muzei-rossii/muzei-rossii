// Превращает веб-сборку в «приложение на главном экране» (PWA) для iPhone и Android.
// Запуск: node scripts/pwa.js <папка сборки> <базовый путь, например /muzei-rossii>
const fs = require('fs');
const path = require('path');
const [dir, base = ''] = process.argv.slice(2);
const manifest = {
  name: 'Музеи России',
  short_name: 'Музеи России',
  start_url: `${base}/`,
  scope: `${base}/`,
  display: 'standalone',
  background_color: '#000000',
  theme_color: '#000000',
  icons: [{ src: `${base}/apple-touch-icon.png`, sizes: '1024x1024', type: 'image/png', purpose: 'any' }],
};
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2));
const tags = [
  `<link rel="manifest" href="${base}/manifest.json">`,
  `<link rel="apple-touch-icon" href="${base}/apple-touch-icon.png">`,
  '<meta name="apple-mobile-web-app-capable" content="yes">',
  '<meta name="mobile-web-app-capable" content="yes">',
  '<meta name="apple-mobile-web-app-title" content="Музеи России">',
  '<meta name="theme-color" content="#000000">',
].join('');
const index = path.join(dir, 'index.html');
const html = fs.readFileSync(index, 'utf8').replace(/(<meta[^>]*name=["']viewport["'][^>]*content=["'])([^"']*)(["'][^>]*>)/i, (all, start, content, end) => content.includes('viewport-fit') ? all : start + content + ',viewport-fit=cover' + end).replace('</head>', `${tags}</head>`);
fs.writeFileSync(index, html);
fs.writeFileSync(path.join(dir, '404.html'), html); // чтобы прямые ссылки на экраны открывались
console.log('PWA готово');
