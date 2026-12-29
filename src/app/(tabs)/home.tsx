import {Image} from 'expo-image';
import {exhibitionDates,exhibitionStatus} from '@/lib/exhibitions';
import {photoUri} from '@/lib/content';
import {ResumeTour} from '@/components/resume-tour';
import { router, useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronRight, MapIcon, MapPin, Search, ArrowUpRight, Info, Headphones, Navigation2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, View, ScrollView, useWindowDimensions, Linking, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import {Poster} from '@/components/poster';
import { EmptyState, T } from '@/components/ui';
import { TopScroll } from '@/components/top-scroll';
import { BrandMark } from '@/components/brand';
import { MuseumCover, covers } from '@/components/museum-cover';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance, refreshLocation } from '@/lib/geo';
import { useColors, useStore } from '@/lib/store';


export default function Home(){
 const c=useColors(), insets=useSafeAreaInsets();
 const {state,set}=useStore(),{catalog,source}=useCatalog(),{geo,ask}=useGeo(state.useLocation);

 useFocusEffect(React.useCallback(()=>{if(state.useLocation)void refreshLocation();},[state.useLocation]));
 const museums=useMemo(()=>catalog?withDistance(catalog.museums.filter(m=>m.city===state.city),geo):[],[catalog,geo,state.city]);
 const {width}=useWindowDimensions();
 const wide=width>=760,cols=wide?3:state.largeText&&width<360?1:2;
 const list=[...museums];
 if(geo.status!=='ok')list.sort((a,b)=>Number(b.connected)-Number(a.connected)||Number(!!covers[b.id])-Number(!!covers[a.id]));
 const card=(m:typeof list[number],hero=false)=>{
  const photo=covers[m.id],h=hero?(wide?364:Math.min(370,width*(state.largeText?.88:.73))):wide?232:Math.min(292,width*.51);
  const label=[m.dist!=null?formatDistance(m.dist):null,m.district].filter(Boolean).join(' · ');
  return <View key={m.id} style={{width:hero?'100%':((100/cols)+'%') as `${number}%`,paddingHorizontal:hero?0:6,marginBottom:hero?0:20}}>
   <Pressable accessibilityRole="button" accessibilityLabel={'Открыть музей: '+m.name} onPress={()=>router.push('/museum/'+m.id)} style={({pressed})=>({opacity:pressed?.78:1})}>
    <View pointerEvents="none" style={{borderRadius:hero?22:16,overflow:'hidden',height:h}}>
     {photo?<MuseumCover id={m.id} height={h} compactCredit/>:<Poster id={m.id}/>}
     <LinearGradient colors={hero?['#0005','#0000','#05061055','#05060bef']:['#0003','#0000','#0001','#0003']} locations={[0,.3,.56,1]} style={StyleSheet.absoluteFill}/>
     {hero&&<View style={{position:'absolute',bottom:20,left:20,right:16,flexDirection:'row',alignItems:'flex-end',gap:6}}>
      <View style={{flex:1,gap:9}}><T v="name" color="#fff" numberOfLines={3} adjustsFontSizeToFit style={{fontSize:wide?42:width<360?27:33,lineHeight:wide?47:width<360?31:37,letterSpacing:-1.15,maxWidth:wide?520:278}}>{m.name}</T>
      <T v="small" color="#efeff3">{label}</T></View>
      <View style={{width:42,height:42,borderRadius:24,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'}}><ArrowUpRight size={23} color="#121318"/></View>
     </View>}
     {hero&&<View style={{position:'absolute',left:16,top:16,backgroundColor:m.connected?'#d80e36':'#101119bd',borderRadius:24,flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:12,paddingVertical:7}}>
       {m.connected?<Headphones color="#fff" size={15}/>:<MapPin color="#fff" size={15}/>}<T color="#fff" v="caption">{m.connected?'Аудиогид':m.dist!=null?'Ближайший музей':state.city}</T>
     </View>}
    </View>
    {!hero&&<View style={{paddingTop:9,gap:4}}><T v="strong" style={{fontSize:16,lineHeight:20,letterSpacing:-.3}}>{m.name}</T><T v="small" color={c.muted} style={{fontSize:13,lineHeight:17}}>{label}</T>{m.connected&&<T v="caption" color={c.accent}>С аудиогидом</T>}</View>}
   </Pressable>
   {photo&&<Pressable accessibilityRole="button" accessibilityLabel={'Фото: '+photo.author+' · '+photo.license} onPress={()=>setCredit(credit===m.id?'':m.id)} style={{position:'absolute',right:hero?10:9,top:hero?10:3,width:44,height:44,alignItems:'center',justifyContent:'center'}}><View style={{padding:6,backgroundColor:'#11131a88',borderRadius:20}}><Info color="#fff" size={16}/></View></Pressable>}
   {photo&&credit===m.id&&<Pressable onPress={()=>Linking.openURL(photo.page)} style={{paddingVertical:8}}><T v="small" color={c.muted} style={{textDecorationLine:'underline'}}>{photo.label} · {photo.author} · {photo.license} ↗</T></Pressable>}
  </View>
 };
 const art=require('../../../assets/covers/afisha.jpg');
 const openShows=()=>router.push('/exhibitions');
 const shows=list.flatMap(museum=>(museum.exhibitions??[]).filter(x=>exhibitionStatus(x)!=='past').map(x=>({museum,x})));
 const [credit,setCredit]=useState('');
 const last=Object.entries(state.progress).sort((a,b)=>b[1].updated-a[1].updated)[0],lastMuseum=last&&catalog?.museums.find(m=>m.id===last[0]);
 return <TopScroll style={{flex:1,backgroundColor:c.bg}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingTop:insets.top+10,paddingHorizontal:16,paddingBottom:24,width:'100%',maxWidth:900,alignSelf:'center'}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:9,marginBottom:7}}>
   <BrandMark size={30}/><T v="strong" style={{flex:1,fontSize:width<360?16:19,lineHeight:24,letterSpacing:-.6}}>Музеи России</T>
   <Pressable accessibilityRole="button" accessibilityLabel={'Город: '+state.city+'. Сменить'} onPress={()=>router.push('/city')} style={{minHeight:48,flexDirection:'row',gap:5,alignItems:'center',paddingHorizontal:6}}><MapPin size={16} color={c.muted}/><T v="strong">{state.city}</T><ChevronDown size={15} color={c.muted}/></Pressable>
  </View>
  <View style={{flexDirection:'row',gap:9,marginBottom:16}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Музей или экспонат" onPress={()=>router.push('/museums?focus=1')} style={{flex:1,minHeight:46,borderRadius:15,backgroundColor:c.surface2,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:13}}><Search size={20} color={c.muted}/><T color={c.muted} style={{flex:1}} numberOfLines={1}>{width<360&&state.largeText?'Поиск':'Музей или экспонат'}</T></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Карта музеев" onPress={()=>router.push('/map')} style={{width:46,minHeight:46,borderRadius:14,backgroundColor:c.surface2,alignItems:'center',justifyContent:'center'}}><MapIcon size={22} color={c.text}/></Pressable>
  </View>
  {last&&lastMuseum&&<View style={{marginBottom:12}}><ResumeTour mid={last[0]} progress={last[1]} name={lastMuseum.name}/></View>}
  {list[0]&&card(list[0],true)}

  {!!catalog&&<View style={{marginTop:16}}>
   {shows.length===0 ? (
    <Pressable accessibilityRole="button" accessibilityLabel="Выставки" onPress={openShows}
     style={({pressed})=>({height:wide?288:Math.max(156,Math.min(240,width*.45)),borderRadius:20,overflow:'hidden',backgroundColor:'#173337',opacity:pressed?.82:1})}>
     <Image source={art} contentFit="cover" style={StyleSheet.absoluteFill}/>
     <LinearGradient colors={['#071719d9','#07171972','#07171900']} start={{x:0,y:.5}} end={{x:.81,y:.5}} style={StyleSheet.absoluteFill}/>
     <View style={{flex:1,justifyContent:'flex-end',alignItems:'flex-start',padding:20,gap:9}}>
      <T v="name" color="#fff" style={{fontSize:wide?36:27,lineHeight:wide?43:33,letterSpacing:-.8}}>Выставки</T>
      <View style={{flexDirection:'row',alignItems:'center',gap:4}}><T v="strong" color="#fff">Афиша города</T><ChevronRight size={18} color="#fff"/></View>
     </View>
    </Pressable>
   ) : <>
    <Pressable accessibilityRole="button" onPress={openShows} style={{flexDirection:'row',alignItems:'center',minHeight:48,marginBottom:8}}>
     <T v="name" style={{flex:1}}>Выставки</T><T v="strong">Все</T><ChevronRight size={18} color={c.text}/>
    </Pressable>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:14}}>
     {shows.map(({museum,x})=>{
      const uri=photoUri(museum.id,x.cover);
      return <Pressable key={museum.id+'/'+x.id} accessibilityRole="button" onPress={()=>router.push(`/exhibition/${museum.id}/${x.id}`)} style={{width:wide?285:Math.min(340,(width-32)*(shows.length===1?1:.82)),gap:6}}>
       <Image source={uri?{uri}:art} contentFit="cover" style={{height:206,borderRadius:18}}/>
       <T v="h3">{x.title}</T><T v="small" color={c.text2}>{museum.name}</T><T v="caption" color={c.muted}>{exhibitionDates(x)}</T>
      </Pressable>;
     })}
    </ScrollView>
   </>}
  </View>}
  {(list.length>1)&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:16,marginBottom:10,gap:8}}>
   <T v="name" style={{fontSize:20,lineHeight:26,letterSpacing:-.5,flex:1}}>{geo.status==='ok'?'Музеи рядом':'Музеи города'}</T>
   {(!state.useLocation||geo.status==='denied'||geo.status==='error')?<Pressable accessibilityRole="button" accessibilityLabel="Включить поиск рядом" onPress={async()=>set({useLocation:await ask()})} style={{flexDirection:'row',alignItems:'center',gap:6,minHeight:44}}><Navigation2 size={15} color={c.accent}/><T v="caption">{width<360||state.largeText?'Рядом':'Рядом со мной'}</T></Pressable>:<T v="caption" color={c.muted}>{geo.status==='loading'?'Ищем…':Math.max(0,list.length-1)}</T>}
  </View>}
  {!catalog?<T color={c.muted}>Загружаем музеи…</T>:!list.length?<EmptyState icon={Search} title="В этом городе пока нет музеев" text="Выберите другой город."/>:<View style={{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-6}}>{list.slice(1).map(m=>card(m))}</View>}
  {source==='bundled'&&<T v="small" color={c.muted}>Показаны сохранённые данные</T>}
 </TopScroll>;
}

