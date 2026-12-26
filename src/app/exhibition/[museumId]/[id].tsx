import {Edition,Artifact} from '@/components/edition';
import { router, useLocalSearchParams } from 'expo-router';
import { Info } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';
import { Btn, EmptyState, Header, List, Row, Screen, T, Thumb } from '@/components/ui';
import { useCatalog, usePack } from '@/lib/content';
import { tourById } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { exhibitionStatus, exhibitionDates, exhibitionLabels } from '@/lib/exhibitions';

export default function ExhibitionScreen(){
 const {state,addStamp}=useStore();
 const c=useColors(),{museumId,id}=useLocalSearchParams<{museumId:string;id:string}>();
 const {catalog}=useCatalog(),entry=catalog?.museums.find(m=>m.id===museumId);
 const {pack,loading}=usePack(entry?.connected===false?undefined:museumId);
 const m=pack?.museum??entry;
 const x=pack?.exhibitions.find(e=>e.id===id)??entry?.exhibitions?.find(e=>e.id===id);
 const tour=x&&pack?tourById(pack,x.tourId):undefined;
 return <Screen header={<Header title="Выставка"/>}>
  {!x?<EmptyState icon={Info} title={loading?'Загрузка':'Нет данных'} text={loading?'Загружаем сведения о выставке.':'Музей пока не предоставил сведения об этой выставке.'}/>:<>
   {!x.cover&&<Edition title="Выставка" kind="show"/>}{x.cover&&<Thumb museumId={museumId} photo={x.cover} w="100%" h={220} label="АФИША"/>}
   <T v="caption" color={c.muted} style={{marginTop:12}}>{exhibitionLabels[exhibitionStatus(x)]}</T>
   <T v="title" style={{marginTop:6}}>{x.title}</T>
   {x.kind!=='permanent'&&<T style={{marginTop:8}}>{exhibitionDates(x)}</T>}
   {x.about&&<T v="reading" color={c.text2} style={{marginTop:14}}>{x.about}</T>}
   <List style={{marginTop:16}}>
    {m&&<Row title={m.name} sub={m.address} onPress={()=>router.push(`/museum/${museumId}`)}/>}
    {x.location&&<Row title="Расположение" sub={x.location} right={null}/>}
    {x.price&&<Row title="Стоимость" sub={x.price} right={null}/>}
    {x.inTicket&&<Row title="Входит в билет музея" right={null} last/>}
   </List>
   <View style={{marginTop:16}}><Btn title={state.journal.some(j=>j.kind==='exhibition'&&j.mid===museumId&&j.id===id)?'Отмечено в паспорте':'Отметить выставку'} kind="dark" onPress={()=>{addStamp(museumId,'exhibition',x.title,false,id);router.push('/mine')}}/></View>
   {tour&&<View style={{marginTop:16}}><Btn title="Аудиогид по выставке" sub={tour.minutes+' мин'} onPress={()=>router.push(`/exhibit/${museumId}/${tour.stops[0]}?tour=${tour.id}&i=0`)}/></View>}
  </>}
 </Screen>;
}
