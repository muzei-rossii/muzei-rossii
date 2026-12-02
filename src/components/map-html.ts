// Страница карты: MapLibre + бесплатные карты OpenFreeMap (данные OpenStreetMap).
// Без ключей и лимитов. Нужен интернет. Для госпроекта карты лучше раздавать со своего сервера.

export type MapPoint = { id: string; name: string; lat: number; lon: number; on: boolean };

export function mapHtml(points: MapPoint[], me: { lat: number; lon: number } | null, dark: boolean, accent: string) {
  const center = me ?? points.find((p) => p.on) ?? points[0] ?? { lat: 55.7558, lon: 37.6173 };
  const style = dark ? 'https://tiles.openfreemap.org/styles/dark' : 'https://tiles.openfreemap.org/styles/positron';
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link href="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css" rel="stylesheet">
<script src="https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js"></script>
<style>
html,body,#map{margin:0;height:100%;background:${dark ? '#111' : '#eee'};font-family:sans-serif}
.pin{width:18px;height:18px;border-radius:9px;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.45);cursor:pointer}
.me{width:14px;height:14px;border-radius:7px;background:#2D6BE0;border:3px solid #fff}
#err{display:none;position:absolute;inset:0;align-items:center;justify-content:center;color:${dark ? '#bbb' : '#444'};text-align:center;padding:24px}
</style></head><body><div id="map"></div><div id="err">Карта не загрузилась. Проверьте интернет.</div>
<script>
function send(m){var s=JSON.stringify(m);if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(s)}else{parent.postMessage(s,'*')}}
try{
var map=new maplibregl.Map({container:'map',style:${JSON.stringify(style)},center:[${center.lon},${center.lat}],zoom:${me ? 13 : 11},attributionControl:{compact:true}});
var fellBack=false;
map.on('error',function(e){if(!fellBack&&${dark}){fellBack=true;map.setStyle('https://tiles.openfreemap.org/styles/positron')}});
var pts=${JSON.stringify(points)};
pts.forEach(function(p){var el=document.createElement('div');el.className='pin';el.style.background=p.on?'${accent}':'#6b6b6b';el.title=p.name;el.onclick=function(ev){ev.stopPropagation();send({type:'pick',id:p.id})};new maplibregl.Marker({element:el}).setLngLat([p.lon,p.lat]).addTo(map)});
${me ? `var me=document.createElement('div');me.className='me';new maplibregl.Marker({element:me}).setLngLat([${me.lon},${me.lat}]).addTo(map);` : ''}
map.on('click',function(){send({type:'pick',id:null})});
}catch(e){document.getElementById('err').style.display='flex'}
setTimeout(function(){if(typeof maplibregl==='undefined'){document.getElementById('err').style.display='flex'}},8000);
</script></body></html>`;
}
