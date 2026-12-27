import {TourRating} from '@/components/tour-rating';
import {RouteShare} from '@/components/route-share';
import {NextMuseum} from '@/components/visit-plans';
import {View} from 'react-native';
import React from 'react';
import {router,useLocalSearchParams} from 'expo-router';
import {CheckCircle} from 'lucide-react-native';
import {Btn,Card,Header,Screen,T} from '@/components/ui';
import {usePack} from '@/lib/content';
import {tourById} from '@/lib/museum';
import {useColors,useStore} from '@/lib/store';
export default function TourComplete(){
 const {museumId,tourId}=useLocalSearchParams<{museumId:string;tourId:string}>(),{pack}=usePack(museumId),{state}=useStore(),c=useColors();
 const tour=pack&&tourById(pack,tourId),n=tour?.stops.filter(id=>state.seen.includes(museumId+'/'+id)).length??0;
 const museum=()=>router.dismissTo(`/museum/${museumId}`);
 return <Screen header={<Header title="Итоги экскурсии" onBack={museum}/>}>
  <Card style={{alignItems:'center',gap:14,padding:24}}><CheckCircle size={52} color={c.accent}/><T v="title">Экскурсия завершена</T><T v="h3">{tour?.title??'Ваш маршрут'}</T>
  {tour&&<T color={c.muted}>Изучено из маршрута: {n} из {tour.stops.length}</T>}
  <T color={c.muted}>Отметки об изученных экспонатах сохранены на этом устройстве.</T></Card>
  {tour&&<TourRating key={museumId+tour.id} mid={museumId} tour={tour.id}/>}
  <Btn title="Вернуться к музею" onPress={museum} style={{marginTop:16}}/>
  <Btn title="Посмотреть достижения" kind="dark" onPress={()=>router.replace('/collection/achievements')} style={{marginTop:8}}/>
  {tour&&museumId==='tv'&&<View style={{marginTop:12}}><RouteShare ids={tour.stops} level={tour.kids?'kid':state.level}/></View>}
  <NextMuseum id={museumId}/>
 </Screen>;
}
