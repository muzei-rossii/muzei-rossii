import {Edition,Artifact} from '@/components/edition';
import { router, useLocalSearchParams } from 'expo-router';
import { Frame } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MiniPlayerDock } from '@/components/mini-player';
import { Chips, EmptyState, Header, Screen, T, Thumb } from '@/components/ui';
import { useCatalog, usePack } from '@/lib/content';
import { formatDistance, useGeo, withDistance } from '@/lib/geo';
import { useColors, useStore } from '@/lib/store';
import { exhibitionStatus, exhibitionDates, exhibitionLabels, type ExhibitionStatus } from '@/lib/exhibitions';
type Filter='all'|ExhibitionStatus;
const filters:{id:Filter;title:string}[]=[{id:'all',title:'Все'},{id:'permanent',title:'Постоянные'},{id:'current',title:'Текущие'},{id:'upcoming',title:'Предстоящие'},{id:'past',title:'Прошедшие'}];

export default function Exhibitions() {
 const c=useColors(),{state}=useStore(),{catalog}=useCatalog(),{geo}=useGeo(state.useLocation);
 const {museumId}=useLocalSearchParams<{museumId?:string}>();
 const museum=catalog?.museums.find(m=>m.id===museumId);
 const {pack,loading}=usePack(museum?.connected?museumId:undefined);
 const [filter,setFilter]=useState<Filter>('all');
 const list=useMemo(()=>{
  const museums=withDistance((catalog?.museums??[]).filter(m=>museumId?m.id===museumId:m.city===state.city),geo);
  return museums.flatMap(m=>(museumId&&pack?.museum.id===m.id?pack.exhibitions:m.exhibitions??[]).map(x=>({...x,museum:m})));
 },[catalog,museumId,pack,geo,state.city]);
 const visible=list.filter(x=>filter==='all'||exhibitionStatus(x)===filter);
 return <Screen header={<Header title={museum?.name??state.city}/>} footer={<MiniPlayerDock/>}>
  <Edition title="Выставки" kind="show" detail=""/>
  <View style={{marginTop:14}}><Chips items={filters} value={filter} onChange={setFilter}/></View>
  {!catalog||(museum?.connected&&loading&&!pack&&!list.length)?<T color={c.muted}>Загрузка…</T>:visible.length===0?<EmptyState icon={Frame} action={!list.length&&museum?.connected?'Открыть экспонаты':!list.length&&!museumId?'К музеям':undefined} onAction={()=>router.push(museumId?'/gallery/'+museumId:'/home')} title={list.length?'Нет выставок в этом разделе':'Пока нет данных о выставках'} text={list.length?'Выберите другой раздел.':museumId?'Музей ещё не предоставил сведения об экспозициях и выставках.':'Данные появятся, когда музеи добавят сведения о выставках.'}/>:visible.map(x=>
   <Pressable accessibilityRole="button" key={x.museum.id+'/'+x.id} onPress={()=>router.push(`/exhibition/${x.museum.id}/${x.id}`)} style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:20,borderBottomWidth:StyleSheet.hairlineWidth*2,borderBottomColor:c.line}}>
    <Thumb museumId={x.museum.id} photo={x.cover} w={100} h={136} label="АФИША"/>
    <View style={{flex:1,gap:4}}>
     <T v="caption" color={c.muted}>{exhibitionLabels[exhibitionStatus(x)]}</T>
     <T v="h3">{x.title}</T>
     {!museumId&&<T v="small" color={c.muted}>{x.museum.name}{x.museum.dist!=null?' · '+formatDistance(x.museum.dist):''}</T>}
     {x.kind!=='permanent'&&<T v="small">{exhibitionDates(x)}</T>}
     {x.location&&<T v="small" color={c.muted}>{x.location}</T>}
    </View>
   </Pressable>)}
 </Screen>;
}
