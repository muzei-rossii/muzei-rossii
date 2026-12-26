// Build-time local copy of the exact locked MapLibre distribution. No CDN code.
const fs=require('node:fs');const path=require('node:path');
const root=path.dirname(require.resolve('maplibre-gl/package.json'));
const files=['maplibre-gl.js','maplibre-gl.css'].map(name=>fs.readFileSync(path.join(root,'dist',name),'utf8').replace(/\/\/[#@] sourceMappingURL=.*$/gm,''));
fs.writeFileSync(path.join(__dirname,'../src/components/map-assets.generated.ts'),`// Generated from locked maplibre-gl; do not edit.\nexport const mapScript=${JSON.stringify(files[0])};\nexport const mapCss=${JSON.stringify(files[1])};\n`);
