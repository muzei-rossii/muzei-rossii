import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/lib/store';
export function BrandMark({size=42, dark=false}:{size?:number;dark?:boolean}){
 const c=useColors();
 return <View style={{width:size,height:size,borderRadius:size*.25,backgroundColor:dark?'#18191D':c.inverse,alignItems:'center',justifyContent:'center'}}>
   <Text allowFontScaling={false} style={{color:dark?'#FFF':c.onInverse,fontSize:size*.68,lineHeight:size*.8,fontWeight:'900',letterSpacing:-size*.06}}>М</Text>
   <View style={{position:'absolute',right:size*.13,top:size*.14,width:size*.18,height:size*.18,borderRadius:size*.09,backgroundColor:'#DF173A'}}/>
   <View style={{position:'absolute',bottom:size*.15,width:size*.39,height:Math.max(2,size*.045),backgroundColor:'#DF173A'}}/>
 </View>;
}
export function LaunchScreen(){
 return <View accessibilityLabel="Музеи России. Загрузка" style={[StyleSheet.absoluteFill,{zIndex:1000,backgroundColor:'#0C0D10',alignItems:'center',justifyContent:'center',gap:24}]}>
   <BrandMark size={124} dark/>
   <Text style={{color:'#FFF',fontSize:35,lineHeight:39,fontWeight:'700',letterSpacing:-1.3,textAlign:'center'}}>Музеи{'\n'}России</Text>
 </View>;
}
