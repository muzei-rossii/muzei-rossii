import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { ArrowUpRight, ChevronDown, ChevronRight, Headphones, Info, MapIcon, MapPin, Navigation2, Search } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BrandMark } from '@/components/brand';
import { MuseumCover, covers } from '@/components/museum-cover';
import { EmptyState, T } from '@/components/ui';
import { TopScroll } from '@/components/top-scroll';
import { ResumeTour } from '@/components/resume-tour';
import { photoUri, useCatalog } from '@/lib/content';
import { exhibitionDates, exhibitionStatus } from '@/lib/exhibitions';
import { formatDistance, refreshLocation, useGeo, withDistance } from '@/lib/geo';
import { useColors, useStore } from '@/lib/store';

const art = require('../../../assets/covers/afisha.jpg');
export default function Home() {
  const c=useColors(), insets=useSafeAreaInsets(), {width}=useWindowDimensions();
  const {state,set}=useStore(), {catalog,source}=useCatalog(), {geo,ask}=useGeo(state.useLocation);
  const [credit,setCredit]=useState('');
  useFocusEffect(React.useCallback(()=>{if(state.useLocation)void refreshLocation();},[state.useLocation]));
  const list=useMemo(()=>{
    const found=catalog?withDistance(catalog.museums.filter(m=>m.city===state.city),geo):[];
    if(geo.status!=='ok')found.sort((a,b)=>Number(b.connected)-Number(a.connected)||Number(!!covers[b.id])-Number(!!covers[a.id]));
    return found;
  },[catalog,geo,state.city]);
  const wide=width>=840, narrow=width<360||state.largeText;
  const hero=list[0], others=list.slice(1);
  const shows=list.flatMap(museum=>(museum.exhibitions??[]).filter(x=>exhibitionStatus(x)!=='past').map(x=>({museum,x})));
  const last=Object.entries(state.progress).sort((a,b)=>b[1].updated-a[1].updated)[0],lastMuseum=last&&catalog?.museums.find(m=>m.id===last[0]);
  const label=(m:typeof list[number])=>[m.dist!=null?formatDistance(m.dist):null,m.district].filter(Boolean).join(' · ');
  const attribution=(m:typeof list[number])=>{
    const cover=covers[m.id]; if(!cover)return null;
    return <><Pressable accessibilityRole="button" accessibilityLabel={'Источник фотографии: '+cover.author+' · '+cover.license} onPress={()=>setCredit(credit===m.id?'':m.id)} style={{position:'absolute',right:7,top:7,width:44,height:44,alignItems:'center',justifyContent:'center'}}><View style={{backgroundColor:'#101219AA',borderRadius:18,padding:7}}><Info color="#fff" size={17}/></View></Pressable>{credit===m.id&&<Pressable accessibilityRole="link" onPress={()=>Linking.openURL(cover.page).catch(()=>{})} style={{padding:8}}><T v="small" color={c.muted} style={{textDecorationLine:'underline'}}>{cover.label} {cover.author} · {cover.license} ↗</T></Pressable>}</>;
  };
  const section=(name:string,action?:React.ReactNode)=><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,marginBottom:12}}><T v="name" style={{flex:1,fontSize:23,lineHeight:29,letterSpacing:-.7}}>{name}</T>{action}</View>;
  const allShows=<Pressable accessibilityRole="button" onPress={()=>router.push('/exhibitions')} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:3}}><T v="small" color={c.muted}>Все</T><ChevronRight size={17} color={c.muted}/></Pressable>;
  return <TopScroll style={{flex:1,backgroundColor:c.bg}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingTop:insets.top+12,paddingHorizontal:wide?28:16,paddingBottom:36,width:'100%',maxWidth:1120,alignSelf:'center'}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:9,marginBottom:14}}>
      <BrandMark size={32}/><T v="strong" style={{flex:1,fontSize:narrow?16:21,lineHeight:27,letterSpacing:-.8}}>Музеи России</T>
      <Pressable accessibilityRole="button" accessibilityLabel={'Город: '+state.city+'. Сменить'} onPress={()=>router.push('/city')} style={{minHeight:44,flexDirection:'row',gap:4,alignItems:'center'}}><MapPin size={16} color={c.muted}/><T v="caption" numberOfLines={1} style={{maxWidth:narrow?92:140}}>{state.city}</T><ChevronDown size={15} color={c.muted}/></Pressable>
    </View>
    <View style={{flexDirection:'row',gap:8,marginBottom:22}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Музей или экспонат" onPress={()=>router.push('/museums?focus=1')} style={{flex:1,minHeight:50,borderRadius:14,backgroundColor:c.surface2,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14}}><Search size={20} color={c.muted}/><T color={c.muted} numberOfLines={1} style={{flex:1}}>{narrow?'Поиск':'Музей или экспонат'}</T></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Карта музеев" onPress={()=>router.push('/map')} style={{width:50,minHeight:50,borderRadius:14,borderWidth:1,borderColor:c.line,alignItems:'center',justifyContent:'center'}}><MapIcon size={22} color={c.text}/></Pressable>
    </View>
    {last&&lastMuseum&&<View style={{marginBottom:16}}><ResumeTour mid={last[0]} progress={last[1]} name={lastMuseum.name}/></View>}
    {!catalog?<T color={c.muted}>Загружаем музеи…</T>:!hero?<EmptyState icon={Search} title="В этом городе пока нет музеев" text="Выберите другой город."/>:<View style={{flexDirection:wide?'row':'column',gap:wide?24:22}}>
      <View style={{flex:wide?1.15:undefined,minWidth:0,gap:12}}>
        <View style={{position:'relative'}}>
          <Pressable accessibilityRole="button" accessibilityLabel={'Открыть музей: '+hero.name} onPress={()=>router.push('/museum/'+hero.id)} style={({pressed})=>({borderRadius:18,overflow:'hidden',opacity:pressed?.82:1,backgroundColor:'#121820'})}>
            <MuseumCover id={hero.id} height={wide?340:narrow?220:232} compactCredit/>
            <LinearGradient colors={['#10131c12','#10131c00','#080c17ED']} locations={[0,.25,1]} style={StyleSheet.absoluteFill}/>
            <View style={{position:'absolute',left:17,top:17,flexDirection:'row',gap:5,alignItems:'center',backgroundColor:'#111722C7',paddingHorizontal:10,paddingVertical:7,borderRadius:7}}>{hero.connected?<Headphones size={14} color="#fff"/>:<MapPin size={14} color="#fff"/>}<T v="caption" color="#fff">{hero.dist!=null?'Ближайший музей':hero.connected?'Аудиогид':state.city}</T></View>
            <View style={{position:'absolute',left:17,right:17,bottom:17,flexDirection:'row',alignItems:'flex-end',gap:12}}><View style={{flex:1,gap:7}}><T v="name" color="#fff" style={{fontSize:wide?40:narrow?25:31,lineHeight:wide?44:narrow?29:35,letterSpacing:-1.1}}>{hero.name}</T><T v="small" color="#F1F1F4">{label(hero)}</T></View><View style={{width:44,height:44,borderRadius:22,backgroundColor:c.accent,justifyContent:'center',alignItems:'center'}}><ArrowUpRight size={24} color="#fff"/></View></View>
          </Pressable>
          {attribution(hero)}
        </View>
        {hero.connected&&<Pressable accessibilityRole="button" onPress={()=>router.push('/tours/'+hero.id)} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:10,borderWidth:1,borderColor:c.line,borderRadius:12,padding:12,minHeight:51,opacity:pressed?.7:1})}><Headphones size={21} color={c.accent}/><T v="strong" style={{flex:1}}>Выбрать экскурсию</T><ChevronRight color={c.muted} size={19}/></Pressable>}
      </View>
      <View style={{flex:wide?1:undefined,minWidth:0}}>
        {section('Выставки',allShows)}
        {shows.length===0?<Pressable accessibilityRole="button" accessibilityLabel="Афиша города" onPress={()=>router.push('/exhibitions')} style={({pressed})=>({height:wide?290:174,borderRadius:18,overflow:'hidden',backgroundColor:'#173337',opacity:pressed?.8:1})}>
          <Image source={art} contentFit="cover" style={StyleSheet.absoluteFill}/><LinearGradient colors={['#071719DC','#07171911']} start={{x:0,y:.5}} end={{x:1,y:.5}} style={StyleSheet.absoluteFill}/><View style={{flex:1,padding:17,justifyContent:'flex-end',alignItems:'flex-start',gap:5}}><T v="name" color="#fff" style={{fontSize:27,lineHeight:32}}>Афиша города</T><T color="#fff" v="small">Открыть выставки  ↗</T></View>
        </Pressable>:<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12}}>{shows.map(({museum,x})=>{
          const uri=photoUri(museum.id,x.cover);return <Pressable key={museum.id+'/'+x.id} accessibilityRole="button" onPress={()=>router.push(`/exhibition/${museum.id}/${x.id}`)} style={{width:wide?220:Math.min(260,(width-44)*(shows.length===1?1:.52)),gap:7}}><Image source={uri?{uri}:art} contentFit="cover" style={{height:170,borderRadius:16}}/><T v="strong">{x.title}</T><T v="small" color={c.muted}>{museum.name}</T><T v="caption" color={c.muted}>{exhibitionDates(x)}</T></Pressable>;
        })}</ScrollView>}
      </View>
    </View>}
    {others.length>0&&<View style={{marginTop:26}}>
      {section(geo.status==='ok'?'Музеи рядом':'Музеи города',!state.useLocation||geo.status==='denied'||geo.status==='error'?<Pressable accessibilityRole="button" accessibilityLabel="Включить поиск рядом" onPress={async()=>set({useLocation:await ask()})} style={{minHeight:44,flexDirection:'row',gap:5,alignItems:'center'}}><Navigation2 size={16} color={c.accent}/><T v="caption">{narrow?'Рядом':'Рядом со мной'}</T></Pressable>:<T v="caption" color={c.muted}>{geo.status==='loading'?'Ищем…':''}</T>)}
      <View style={{flexDirection:'row',flexWrap:'wrap',marginHorizontal:-6}}>{others.map(m=><View key={m.id} style={{width:wide?'33.333%':narrow?'100%':'50%',paddingHorizontal:6,marginBottom:17}}><View style={{position:'relative'}}><Pressable accessibilityRole="button" accessibilityLabel={'Открыть музей: '+m.name} onPress={()=>router.push('/museum/'+m.id)} style={({pressed})=>({opacity:pressed?.77:1,gap:9})}><View style={{borderRadius:14,overflow:'hidden'}}><MuseumCover id={m.id} height={wide?190:narrow?185:153} compactCredit/></View><View style={{flexDirection:'row',alignItems:'flex-start',gap:4}}><View style={{flex:1,gap:4}}><T v="strong">{m.name}</T><T v="small" color={c.muted}>{label(m)}</T>{m.connected&&<T v="caption" color={c.accent}>С аудиогидом</T>}</View><ArrowUpRight size={17} color={c.muted}/></View></Pressable>{attribution(m)}</View></View>)}</View>
    </View>}
    {source==='bundled'&&<T v="small" color={c.muted}>Показаны сохранённые данные</T>}
  </TopScroll>;
}
