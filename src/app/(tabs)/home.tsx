import {museumFilters, matchesMuseum, type MuseumFilter} from '@/lib/museum-filters';
import {ResumeTour} from '@/components/resume-tour';
import { router, useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronRight, MapIcon, MapPin, Play, Search, ArrowUpRight, Frame, Info, Headphones, Navigation2 } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, View, ScrollView, useWindowDimensions, Linking, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {LinearGradient} from 'expo-linear-gradient';
import {Poster} from '@/components/poster';
import { Card, Chips, EmptyState, Section, T } from '@/components/ui';
import { TopScroll } from '@/components/top-scroll';
import { BrandMark } from '@/components/brand';
import { MuseumCover, covers } from '@/components/museum-cover';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance, refreshLocation } from '@/lib/geo';
import { useColors, useStore } from '@/lib/store';
import { CatalogMuseum } from '@/data/types';

export default function Home(){
 const c=useColors(), insets=useSafeAreaInsets();
 const {state,set}=useStore(),{catalog,source}=useCatalog(),{geo,ask}=useGeo(state.useLocation);
 const [filter,setFilter]=useState<MuseumFilter>('all'),[locating,setLocating]=useState(false);
 const nearby=async()=>{if(locating||geo.status==='loading')return;setFilter('all');setLocating(true);try{if(geo.status==='ok')await refreshLocation();else set({useLocation:await ask()});}finally{setLocating(false);}};
 useFocusEffect(React.useCallback(()=>{if(state.useLocation)void refreshLocation();},[state.useLocation]));
 const museums=useMemo(()=>catalog?withDistance(catalog.museums.filter(m=>m.city===state.city),geo):[],[catalog,geo,state.city]);
 const {width}=useWindowDimensions();
 const wide=width>=760,cols=wide?3:2;
 const list=museums.filter(m=>matchesMuseum(m,filter,!!state.downloads[m.id]));
 if(geo.status!=='ok')list.sort((a,b)=>Number(b.connected)-Number(a.connected)||Number(!!covers[b.id])-Number(!!covers[a.id]));
 const card=(m:typeof list[number],hero=false)=>{
  const photo=covers[m.id],h=hero?(wide?344:Math.min(350,width*.79)):wide?228:width*.46;
  const label=[m.dist!=null?formatDistance(m.dist):null,m.district].filter(Boolean).join(' · ');
  return <View key={m.id} style={{width:hero?'100%':((100/cols)+'%') as `${number}%`,paddingHorizontal:hero?0:6,marginBottom:hero?0:20}}>
   <Pressable accessibilityRole="button" accessibilityLabel={'Открыть музей: '+m.name} onPress={()=>router.push('/museum/'+m.id)} style={({pressed})=>({opacity:pressed?.78:1})}>
    <View pointerEvents="none" style={{borderRadius:hero?18:12,overflow:'hidden',height:h}}>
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
 const [credit,setCredit]=useState('');
 const last=Object.entries(state.progress).sort((a,b)=>b[1].updated-a[1].updated)[0],lastMuseum=last&&catalog?.museums.find(m=>m.id===last[0]);
 return <TopScroll style={{flex:1,backgroundColor:c.bg}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingTop:insets.top+10,paddingHorizontal:16,paddingBottom:24,width:'100%',maxWidth:900,alignSelf:'center'}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:9,marginBottom:7}}>
   <BrandMark size={30}/><T v="strong" style={{flex:1,letterSpacing:-.2}}>Музеи России</T>
   <Pressable accessibilityRole="button" accessibilityLabel={'Город: '+state.city+'. Сменить'} onPress={()=>router.push('/city')} style={{minHeight:48,flexDirection:'row',gap:5,alignItems:'center',paddingHorizontal:6}}><MapPin size={16} color={c.muted}/><T v="strong">{state.city}</T><ChevronDown size={15} color={c.muted}/></Pressable>
  </View>
  <View style={{flexDirection:'row',gap:9,marginBottom:6}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Рядом со мной" accessibilityState={{disabled:locating||geo.status==='loading'}} disabled={locating||geo.status==='loading'} onPress={nearby} style={{width:56,minHeight:46,borderRadius:14,backgroundColor:c.surface2,alignItems:'center',justifyContent:'center',gap:2}}><Navigation2 size={19} color={geo.status==='ok'?c.accent:c.text}/><T v="caption" color={c.text} style={{fontSize:10}}>{locating||geo.status==='loading'?'Ищем…':'Рядом'}</T></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Музей или экспонат" onPress={()=>router.push('/museums?focus=1')} style={{flex:1,minHeight:46,borderRadius:14,backgroundColor:c.surface,flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:13}}><Search size={20} color={c.muted}/><T color={c.muted} style={{flex:1}} numberOfLines={1}>Музей или экспонат</T></Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Карта музеев" onPress={()=>router.push('/map')} style={{width:46,minHeight:46,borderRadius:14,backgroundColor:c.surface2,alignItems:'center',justifyContent:'center'}}><MapIcon size={22} color={c.text}/></Pressable>
  </View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flexGrow:0}} contentContainerStyle={{gap:21,alignItems:'center'}}>
   {museumFilters.map(f=><Pressable accessibilityRole="button" accessibilityState={{selected:filter===f.id}} key={f.id} onPress={()=>setFilter(f.id)} style={{minHeight:46,justifyContent:'center',alignItems:'center'}}>
    <T v="strong" color={filter===f.id?c.text:c.muted} style={{fontSize:15}}>{f.title}</T>
    <View style={{height:3,width:filter===f.id?'100%':0,backgroundColor:'#ec1743',borderRadius:4,marginTop:7}}/>
   </Pressable>)}
  </ScrollView>
  <View style={{height:13}}/>
  {last&&lastMuseum&&<View style={{marginBottom:12}}><ResumeTour mid={last[0]} progress={last[1]} name={lastMuseum.name}/></View>}
  {list[0]&&card(list[0],true)}
  {list[0]?.id==='tv'&&<Pressable accessibilityRole="button" onPress={()=>router.push('/demo')} style={{flexDirection:'row',gap:12,alignItems:'center',paddingHorizontal:14,paddingVertical:13,marginTop:10,backgroundColor:c.surface2,borderRadius:16}}>
   <Play size={19} color={c.accent}/><View style={{flex:1}}><T v="strong">Попробовать демо</T><T v="small" color={c.muted}>Личный маршрут · от 15 минут</T></View><ChevronRight size={18} color={c.muted}/>
  </Pressable>}
  <Pressable accessibilityRole="button" onPress={()=>router.push('/exhibitions')} style={{flexDirection:'row',alignItems:'center',gap:12,paddingVertical:18,borderBottomWidth:1,borderColor:c.line,marginTop:4}}><View style={{width:56,height:66,overflow:"hidden",borderRadius:7,backgroundColor:"#470E24",justifyContent:"center",alignItems:"center"}}>{[0,1,2,3,4,5].map(i=><View key={i} style={{position:"absolute",width:32+i*8,height:48+i*8,borderRadius:90,borderColor:"#FF93AC",borderWidth:1.2,top:4+i*2,left:6+i*2,transform:[{rotate:"32deg"}]}}/> )}</View><View style={{flex:1}}><T v="strong">Выставки</T><T v="small" color={c.muted}>Афиша музеев города</T></View><ChevronRight size={19} color={c.muted}/></Pressable>

  {list.length>1&&<View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:16,marginBottom:10,gap:8}}>
   <T v="name" style={{fontSize:20,lineHeight:26,letterSpacing:-.5,flex:1}}>{list.length>1?'Ещё в городе':list.length===1?'Поиск рядом':geo.status==='ok'?'Музеи рядом':'Музеи города'}</T>
   {geo.status==='ok'&&<T v="caption" color={c.muted}>{Math.max(0,list.length-1)}</T>}
  </View>}
  {!catalog?<T color={c.muted}>Загружаем музеи…</T>:!list.length?<EmptyState icon={Search} title="Нет музеев в этой категории" text="Попробуйте другой фильтр."/>:<View style={{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-6}}>{list.slice(1).map(m=>card(m))}</View>}
  {source==='bundled'&&<EmptyState icon={MapIcon} title="Встроенный каталог" text="Показываем сохранённые сведения о музеях."/>}
 </TopScroll>;
}

