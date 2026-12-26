import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { mapHtml, MapPoint } from './map-html';
export type { MapPoint };
export type MapProps = { points:MapPoint[];me:{lat:number;lon:number}|null;dark:boolean;accent:string;onPick:(id:string|null)=>void;onError:()=>void;onReady:()=>void };
export function MapView({points,me,dark,accent,onPick,onError,onReady}:MapProps) {
  const frame=useRef<HTMLIFrameElement>(null);
  const html=useMemo(()=>mapHtml(points,me,dark,accent),[points,me,dark,accent]);
  useLayoutEffect(()=>{
    const h=(event:MessageEvent)=>{
      if(event.source!==frame.current?.contentWindow || typeof event.data!=='string' || event.data.length>2048)return;
      try{const m=JSON.parse(event.data);if(m.type==='pick'&&(m.id===null||points.some(p=>p.id===m.id)))onPick(m.id);else if(m.type==='error')onError();else if(m.type==='ready')onReady();}catch{}
    };window.addEventListener('message',h);return()=>window.removeEventListener('message',h);
  },[points,onPick,onError,onReady]);
  return React.createElement('iframe',{ref:frame,srcDoc:html,title:'Карта музеев',sandbox:'allow-scripts',referrerPolicy:'no-referrer',style:{border:0,width:'100%',height:'100%',flex:1,background:dark?'#302e2b':'#e8ebe7'}});
}
