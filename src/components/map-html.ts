// MapLibre assets are packaged locally, not executed from a mutable CDN.
import { mapScript, mapCss } from './map-assets.generated';
export type MapPoint = { id: string; name: string; lat: number; lon: number; on: boolean };
const js = (value:unknown)=>JSON.stringify(value).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
export function mapHtml(points: MapPoint[], _me: { lat: number; lon: number } | null, dark: boolean, accent: string) {
  const valid=points.filter(p=>Number.isFinite(p.lat)&&Math.abs(p.lat)<=90&&Number.isFinite(p.lon)&&Math.abs(p.lon)<=180);
  const center=valid.find(p=>p.on)??valid[0]??{lat:55.7558,lon:37.6173};
  const style = `https://tiles.openfreemap.org/styles/${dark?'dark':'positron'}`;
  const safeAccent=/^#[0-9a-f]{6}$/i.test(accent)?accent:'#B9102D';
  // Geolocation is deliberately never sent to map iframe or tile provider.
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' blob:; style-src 'unsafe-inline'; worker-src blob:; connect-src https://tiles.openfreemap.org; img-src https://tiles.openfreemap.org data: blob:; font-src data: blob:; base-uri 'none'; form-action 'none'">
<style>${mapCss.replace(/<\/style/ig,'<\\/style')}\nhtml,body,#map{margin:0;height:100%;background:${dark?'#302e2b':'#e8ebe7'};font-family:sans-serif}.pin{width:24px;height:24px;border-radius:50%;border:3px solid white;box-shadow:0 2px 6px #0008;cursor:pointer}.pin:focus-visible{outline:3px solid #D6B275}#err{display:flex;position:absolute;inset:0;align-items:center;justify-content:center;text-align:center;padding:24px;background:${dark?'#302e2b':'#e8ebe7'};color:${dark?'#fff':'#333'};line-height:1.5}#err[hidden]{display:none}</style>
<script>${mapScript.replace(/<\/script/ig,'<\\/script')}</script></head><body><div id="map"></div><div id="err" role="status">Загрузка карты…</div>
<script>
function send(m){var s=JSON.stringify(m);if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(s)}else{parent.postMessage(s,'*')}}
var loaded=false, err=document.getElementById('err'), timer; function fail(){if(!loaded){err.hidden=false;err.textContent='Карта недоступна. Откройте список музеев.';send({type:'error'})}}
try{
var map=new maplibregl.Map({container:'map',style:${js(style)},center:[${center.lon},${center.lat}],zoom:11,attributionControl:{compact:true}});
map.addControl(new maplibregl.NavigationControl({showCompass:false}),'bottom-right');
map.on('load',function(){loaded=true;clearTimeout(timer);err.hidden=true;send({type:'ready'});var pts=${js(valid)};pts.forEach(function(p){var el=document.createElement('button');el.className='pin';el.style.background=p.on?${js(safeAccent)}:'#777';el.title=p.name;el.setAttribute('aria-label',p.name);el.onclick=function(ev){ev.stopPropagation();send({type:'pick',id:p.id})};new maplibregl.Marker({element:el}).setLngLat([p.lon,p.lat]).addTo(map)})});
map.on('click',function(){send({type:'pick',id:null})});
map.on('error',function(e){if(!loaded&&e.error&&/401|403|404|network|fetch/i.test(String(e.error)))fail()});
}catch(e){fail()}
timer=setTimeout(fail,15000);
</script></body></html>`;
}
