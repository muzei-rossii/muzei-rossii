import { router } from 'expo-router';
import { ArrowRight, ChevronDown, MapIcon, MapPin, Play, Search, ScanQrCode } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, Chips, EmptyState, Section, T, Thumb } from '@/components/ui';
import { MuseumCover } from '@/components/museum-cover';
import { useCatalog } from '@/lib/content';
import { formatDistance, NEAR_RADIUS_M, useGeo, withDistance } from '@/lib/geo';
import { audioguides } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { radius } from '@/theme';
import { CatalogMuseum } from '@/data/types';

const filters = [{id:'all', title:'Все'}, {id:'guide',title:'С гидом'}, {id:'history',title:'История'}, {id:'art',title:'Искусство'}, {id:'tech',title:'Наука и техника'}];
function matches(m: CatalogMuseum, filter: string) {
  if (filter === 'all') return true;
  if (filter === 'guide') return m.connected;
  const text = (m.name + ' ' + (m.about ?? '')).toLowerCase();
  if (filter === 'art') return /искусств|галере|театр|живопис/.test(text);
  if (filter === 'tech') return /техник|телевиден|космос|космонавт|наук|конструктор/.test(text);
  return /истори|усадьб|мемориал|побед|дом-музей/.test(text);
}

export default function Home() {
  const c = useColors(), insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { state, set } = useStore();
  const { catalog, source } = useCatalog();
  const { geo, ask } = useGeo(state.useLocation);
  const [filter,setFilter] = useState('all');
  const museums = useMemo(() => catalog ? withDistance(catalog.museums.filter(m => m.city === state.city), geo) : [], [catalog,geo,state.city]);
  const featured = museums.filter(m=>m.connected);
  const near = featured.find(m=>m.dist != null && m.dist < NEAR_RADIUS_M);
  const last = Object.entries(state.progress).sort((a,b)=>b[1].updated-a[1].updated)[0];
  const lastMuseum = last && catalog?.museums.find(m=>m.id===last[0]);
  const list = museums.filter(m=>matches(m,filter));
  const exhibitions = museums.flatMap(m=>(m.exhibitions??[]).map(x=>({...x,museum:m})));
  const cardWidth = Math.min(280, Math.max(150, (Math.min(width, 1080)-56)/ (width>=700?3:2)));
  return (
    <ScrollView style={{flex:1,backgroundColor:c.bg}} showsVerticalScrollIndicator={false} contentContainerStyle={{paddingTop:insets.top+10,paddingHorizontal:20,paddingBottom:24, width:'100%',maxWidth:1080,alignSelf:'center'}}>
      <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10}}>
        <T v="name" style={{flex:1,fontSize:25}}>Музеи России</T>
        <Pressable accessibilityRole="button" onPress={()=>router.push('/map')} style={{flexDirection:'row',alignItems:'center',gap:7,backgroundColor:c.surface2,padding:12,borderRadius:radius.pill}}>
          <MapIcon size={19} color={c.text}/><T v="caption">Карта</T>
        </Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Город: ${state.city}. Сменить`} onPress={()=>router.push('/city')} style={{flexDirection:'row',alignItems:'center',gap:6,alignSelf:'flex-start',paddingVertical:12}}>
        <MapPin size={16} color={c.muted}/><T v="strong">{state.city}</T><ChevronDown size={16} color={c.muted}/>
      </Pressable>
      <Pressable accessibilityRole="search" onPress={()=>router.push('/museums?focus=1')} style={{height:52,borderRadius:radius.l,backgroundColor:c.surface2,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:16}}>
        <Search size={20} color={c.muted}/><T color={c.muted}>Музей или экспонат</T>
      </Pressable>
      {near && <Card accent style={{marginTop:16,flexDirection:'row',alignItems:'center',gap:12}} onPress={()=>router.push(`/museum/${near.id}?here=1`)}><View style={{flex:1}}><T v="caption" color={c.onAccent}>Похоже, вы в музее</T><T v="h3" color={c.onAccent}>{near.name}</T></View><ArrowRight color={c.onAccent}/></Card>}
      {last && lastMuseum && !near && <Card style={{marginTop:16,flexDirection:'row',alignItems:'center',gap:12}} onPress={()=>router.push(`/museum/${last[0]}?here=1`)}><View style={{flex:1}}><T v="caption" color={c.muted}>Продолжить экскурсию · остановка {last[1].index+1}</T><T v="h3">{lastMuseum.name} · {last[1].title}</T></View><Play size={23} color={c.accent}/></Card>}
      {featured.length>0 && <><Section title="Доступные гиды"/><View style={{flexDirection:'row',flexWrap:'wrap',gap:14}}>{featured.map(m=><View key={m.id} style={{flexGrow:1,flexBasis:width>=700?300:'100%',maxWidth:featured.length===1 ? undefined : width>=700?520:undefined,borderRadius:radius.xl,overflow:'hidden',backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
        <MuseumCover id={m.id} height={width>=700?220:183} large onPress={()=>router.push(`/museum/${m.id}`)}/>
        <View style={{padding:16,gap:8}}>
          <T v="caption" color={c.muted}>{[m.district,audioguides(m.tours??1)].filter(Boolean).join(' · ')}</T>
          <T v="name">{m.name}</T>
          {!!m.about && <T color={c.text2} v="small" numberOfLines={2}>{m.about}</T>}
          <Btn title="Открыть музей" icon={ArrowRight} onPress={()=>router.push(`/museum/${m.id}`)}/>
        </View></View>)}</View></>}
      <Card style={{marginTop:14,flexDirection:'row',alignItems:'center',gap:12}} onPress={()=>router.push('/camera')}>
        <ScanQrCode color={c.text} size={28}/><View style={{flex:1}}><T v="h3">Узнать об экспонате</T><T v="small" color={c.muted}>QR-код или номер на табличке</T></View><ArrowRight color={c.muted} size={18}/>
      </Card>
      <Section title={geo.status==='ok'?'Музеи рядом':'Музеи города'} onAll={()=>router.push('/museums')}/>
      <Chips items={filters} value={filter} onChange={setFilter}/>
      {(!state.useLocation || geo.status==='denied') && <Pressable onPress={async()=>set({useLocation:await ask()})} style={{paddingVertical:10}}><T v="caption" color={c.muted}>Включить геолокацию для поиска рядом →</T></Pressable>}
      {!catalog ? <T color={c.muted}>Загружаем музеи…</T> : list.length===0 ? <EmptyState icon={Search} title="Нет музеев в этой категории" text="Попробуйте другой фильтр."/> : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:12,paddingTop:12,paddingBottom:4}}>
        {list.map(m=><View key={m.id} style={{width:cardWidth,borderRadius:radius.l,overflow:'hidden',backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
          <MuseumCover id={m.id} height={120} onPress={()=>router.push(`/museum/${m.id}`)}/>
          <Pressable onPress={()=>router.push(`/museum/${m.id}`)} style={{padding:12,gap:5,flex:1}} accessibilityRole="button"><T v="strong">{m.name}</T><T v="small" color={c.muted}>{[m.district,m.dist!=null?formatDistance(m.dist):null].filter(Boolean).join(' · ')}</T><T v="caption" color={c.text2}>{m.connected?'Гид доступен':'Гид скоро'}</T></Pressable>
        </View>)}
      </ScrollView>}
      {exhibitions.length>0 && <><Section title="Выставки" onAll={()=>router.push('/exhibitions')}/><ScrollView horizontal contentContainerStyle={{gap:12}}>{exhibitions.map(x=><Pressable key={x.museum.id+'/'+x.id} onPress={()=>router.push(`/exhibition/${x.museum.id}/${x.id}`)} style={{width:160,gap:6}}><Thumb museumId={x.museum.id} photo={x.cover} w={160} h={120}/><T v="strong">{x.title}</T><T v="caption" color={c.muted}>{x.museum.name}</T></Pressable>)}</ScrollView></>}
      {source==='bundled' && <EmptyState icon={MapIcon} title="Нет интернета" text="Показываем встроенные музеи."/>}
    </ScrollView>
  );
}
