import React from 'react';
import {View,StyleSheet} from 'react-native';
import Svg,{G,Path,Circle,Rect} from 'react-native-svg';
import {LinearGradient} from 'expo-linear-gradient';
import {T} from './ui';
import {Tv,RadioTower,Monitor,Clock3,Video,SlidersHorizontal,Radio,Building2,Sparkles,Palette,Disc3,Mic2} from 'lucide-react-native';

export function Edition({title,kind,detail}:{title:string;kind:string;detail?:string}){
 const gold=kind==='thread',blue=['camera','city','search','profile'].includes(kind);
 const ink=gold?'#ffd052':blue?'#99c9ff':'#ff8297';
 const bg=gold?'#44351d':blue?'#213c64':'#671d37';
 return <LinearGradient colors={['#101218','#191a25',bg]} start={{x:0,y:.6}} end={{x:1,y:.3}} style={{borderRadius:22,minHeight:detail?126:96,padding:18,overflow:'hidden',justifyContent:'center',gap:6}}>
  <View pointerEvents="none" style={{position:'absolute',right:-20,top:-10,bottom:-10,width:'52%'}}>
   <Svg width="100%" height="100%" viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice">
    <G stroke={ink} strokeWidth={1.4} fill="none">
     {gold?<><Path strokeWidth={3} d="M0 94 C68 132 35 12 96 37 S95 135 205 44"/>{[[43,84],[96,37],[154,89]].map(([x,y])=><Circle key={x} cx={x} cy={y} r={6} fill={ink}/>)}</>:Array.from({length:18},(_,i)=>{
      if(kind==='camera'||kind==='gallery'||kind==='show')return <Rect key={i} x={66+i*2} y={15+i} width={90-i} height={90-i} rx={kind==='camera'?44:5} transform={'rotate('+(i*3-18)+' 121 62)'}/>;
      if(kind==='tour'||kind==='guide')return <Path key={i} strokeWidth={4} strokeLinecap="round" d={'M'+(45+i*8)+' '+(65-10-37*Math.sin(i*.65)**2)+' v'+(20+74*Math.sin(i*.65)**2)}/>;
      if(kind==='city'||kind==='stops')return <Path key={i} d={'M'+(20+i*7)+' 140 v-85 l54 -55 v150'}/>;
      return <Circle key={i} cx={150-i*3} cy={65+Math.cos(i*.3)*18} r={12+i*4}/>;
     })}
    </G>
   </Svg>
   <LinearGradient colors={['#181922','#18192200']} start={{x:0,y:0}} end={{x:.55,y:0}} style={StyleSheet.absoluteFill}/>
  </View>
  <T v="title" color={gold?ink:'#fff'} style={{fontSize:24,lineHeight:29,maxWidth:'82%'}}>{title}</T>
  {detail&&<T v="small" color="#f0edf4" style={{maxWidth:'74%'}}>{detail}</T>}
 </LinearGradient>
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
