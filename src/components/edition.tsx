import React from 'react';
import {View,StyleSheet} from 'react-native';
import Svg,{G,Path,Circle,Rect} from 'react-native-svg';
import {LinearGradient} from 'expo-linear-gradient';
import {T} from './ui';
import {useColors} from '@/lib/store';
import {Tv,RadioTower,Monitor,Clock3,Video,SlidersHorizontal,Radio,Building2,Sparkles,Palette,Disc3,Mic2} from 'lucide-react-native';

export function Edition({title,kind,detail}:{title:string;kind:string;detail?:string}){
 const c=useColors();
 return <View style={{paddingTop:2,paddingBottom:18,gap:6,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.line}}>
  <T v="title" style={{fontSize:30,lineHeight:37,letterSpacing:-1}}>{title}</T>
  {detail&&<T v="small" color={c.muted}>{detail}</T>}
 </View>;
}

export function Artifact({id,small=false}:{id:string;small?:boolean}){
 const n=Number(id)-101;
 const Icon=[Disc3,Radio,RadioTower,Building2,Tv,Sparkles,RadioTower,Palette,Clock3,Mic2,Video,SlidersHorizontal][n]||Monitor;
 const [bg,ink]=[['#15345c','#8ed8ff'],['#492039','#ffa5bf'],['#173e39','#90f4d5'],['#432b65','#cfbaff']][Math.abs(n)%4]||['#252531','#fff'];
 return <LinearGradient colors={[bg,'#10121d']} style={{height:small?76:190,width:small?76:'100%',borderRadius:small?16:0,alignItems:'center',justifyContent:'center',overflow:'hidden'}}>
  <View style={StyleSheet.absoluteFill}><Svg width="100%" height="100%" viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice">
    <G fill="none" stroke={ink} opacity={.32}>{Array.from({length:15},(_,i)=><Circle key={i} cx={180} cy={95} r={66+i*8} strokeDasharray={i%3?'3 4':'0'}/>)}</G>
  </Svg></View>
  <Icon size={small?36:78} color={ink} strokeWidth={1.25}/>

 </LinearGradient>
}
