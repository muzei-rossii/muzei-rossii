const {execFileSync} = require('node:child_process');
const fs = require('node:fs');
const channel = process.argv[2];
if(!['main','test'].includes(channel))throw new Error('Choose main or test');
const base = channel === 'main' ? '/muzei-rossii-web' : '/test-museum';
const out = 'release-pages-' + channel;
if(fs.existsSync(out))throw new Error('Output already exists: '+out);
const env = {...process.env, MUSEUM_CHANNEL:channel, EXPO_BASE_URL:base, EXPO_PUBLIC_PAGES_BASE:base, LAB_MUZEI_CONTENT_URL:'', LAB_MUZEI_SITE_URL:'', CI:'1'};
const run = (...args) => execFileSync(process.execPath,args,{env,stdio:'inherit'});
run('--experimental-strip-types','scripts/content.js');
run('scripts/map-assets.cjs');
run('node_modules/expo/bin/cli','export','--platform','web','--output-dir',out);
run('scripts/pwa.js',out,base);
run('--experimental-strip-types','scripts/content.js',out+'/content');
for (const f of ['_headers','_redirects']) fs.unlinkSync(out+'/'+f);
fs.writeFileSync(out+'/.nojekyll','');
// Direct QR and shared links before the service worker is installed.
require('./pages-links.cjs')(out);
