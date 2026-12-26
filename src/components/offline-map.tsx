import React from 'react';
import {View} from 'react-native';
import Svg,{G,Path,Circle,Text} from 'react-native-svg';
import {T} from './ui';
import {useColors} from '@/lib/store';
import type {MapPoint} from './map-html';

export function OfflineMap({points,open}:{points:MapPoint[];open:(id:string)=>void}){
 const c=useColors();
 if(!points.length)return <T>Нет отмеченных музеев</T>;
 const lat=points.map(m=>m.lat),lon=points.map(m=>m.lon);
 const mid=(values:number[])=>(Math.min(...values)+Math.max(...values))/2;
 const angle=Math.cos(mid(lat)*Math.PI/180);
 const scale=Math.min(250/Math.max(.001,(Math.max(...lon)-Math.min(...lon))*angle),180/Math.max(.001,Math.max(...lat)-Math.min(...lat)));
 const labels:{x:number;y:number}[]=[];
 const pins=points.map(p=>{
   const a=160+(p.lon-mid(lon))*angle*scale,b=125-(p.lat-mid(lat))*scale;
   let x=a,y=b;
   for(let j=0;j<320;j++){
     const r=6*Math.sqrt(j);
     x=a+Math.cos(j*2.4)*r;y=b+Math.sin(j*2.4)*r;
     if(x>18&&x<302&&y>18&&y<232&&labels.every(l=>Math.hypot(l.x-x,l.y-y)>34))break;
   }
   labels.push({x,y});return {...p,x,y,a,b}
 });
 return <View style={{backgroundColor:c.surface,borderRadius:22,padding:12}}>
  <T v="h3">Схема музеев</T>
  <T v="small" color={c.muted}>Без улиц · север сверху. Нажмите на номер.</T>
  <Svg width="100%" height={246} viewBox="0 0 320 250">
   {Array.from({length:11},(_,i)=><Path key={i} stroke={c.line} strokeWidth={.65} d={'M0 '+i*25+' h320 M'+i*32+' 0 v250'}/>)}
   {pins.map((p,i)=><G key={p.id} onPress={()=>open(p.id)}>
    <Path d={'M'+p.a+' '+p.b+' L'+p.x+' '+p.y} stroke={c.muted}/>
    <Circle cx={p.a} cy={p.b} r={3} fill={c.text}/>
    <Circle cx={p.x} cy={p.y} r={15} fill={p.on?c.accent:c.inverse}/>
    <Text x={p.x} y={p.y+5} fill={p.on?'#fff':c.onInverse} textAnchor="middle" fontSize={14} fontWeight="bold">{i+1}</Text>
   </G>)}
  </Svg>
 </View>
}
