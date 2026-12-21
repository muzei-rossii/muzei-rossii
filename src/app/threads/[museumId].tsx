import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Compass, Check, ArrowRight } from 'lucide-react-native';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, EmptyState, IconBtn, Loading, T, Thumb, goBack } from '@/components/ui';
import { usePack } from '@/lib/content';
import { useColors, useStore } from '@/lib/store';
import { interests, recommend, startThread, Thread } from '@/lib/thread';

export default function Threads() {
 const {museumId, from} = useLocalSearchParams<{museumId:string;from?:string}>();
 const {pack,loading} = usePack(museumId);
 const {state,set} = useStore();
 const c=useColors(), insets=useSafeAreaInsets();
 const thread=state.threads[museumId];
 const [choosing,setChoosing]=React.useState(!!from||!thread);
 const [confirming,setConfirming]=React.useState(false);
 const save=(value:Thread)=>set({threads:{...state.threads,[museumId]:value},lastMuseum:museumId});
 if(loading&&!pack)return <Loading/>;
 if(!pack)return <EmptyState icon={Compass} title="Музей недоступен" text="Попробуйте открыть музей при подключении к интернету." action="Назад" onAction={goBack}/>;
 const origin=pack.exhibits.find(e=>e.id===from);
 const themes=[...new Set([...(origin?.tags??[]),...interests(pack)])];
 const next=thread?recommend(pack,thread)[0]:undefined;
 const current=pack.exhibits.find(e=>e.id===thread?.current);
 return <ScrollView style={{flex:1,backgroundColor:c.bg}} contentContainerStyle={{paddingTop:insets.top+10,paddingHorizontal:20,paddingBottom:insets.bottom+30,gap:14}}>
  <IconBtn icon={ChevronLeft} label="Назад" onPress={goBack}/>
  <T v="caption" color={c.muted}>{pack.museum.name}</T>
  <T v="title">Мой маршрут</T>
  <T v="body" color={c.text2}>{choosing?'Выберите, что вам интересно. Приложение предложит следующие экспонаты.':'Маршрут меняется вместе с вашими интересами.'}</T>
  {choosing ? <>
   {origin&&<Card><T v="caption" color={c.muted}>Отправная точка</T><T v="h3">{origin.title}</T></Card>}
   {themes.map(t=><Btn key={t} title={t} kind={origin?.tags?.includes(t)?'accent':'dark'} onPress={()=>{save(startThread(t,origin?.id));setChoosing(false);}}/>)}
   {themes.length===0&&<T v="body">Для этого музея ещё не добавлены темы.</T>}
   {thread&&<Btn title="Вернуться к текущему маршруту" kind="dark" onPress={()=>setChoosing(false)}/>}
  </> : thread ? <>
   <Card><T v="caption" color={c.muted}>Ваша тема</T><T v="h3">{thread.interest}</T><T v="body" color={c.text2}>Посещено: {thread.visited.length}</T></Card>
   {current&&<Card><T v="caption" color={c.muted}>Последний экспонат</T><T v="h3">{current.title}</T></Card>}
   {next ? <Card style={{gap:12}}>
     <T v="caption" color={c.accent}>Следующий экспонат</T>
     {next.photos.length>0&&<Thumb museumId={museumId} photo={next.photos[0]} w="100%" h={160}/>}
     <T v="name">{next.title}</T>
     <T v="body" color={c.text2}>{pack.halls.find(h=>h.id===next.hall)?.title??'Зал уточняется'} · № {next.id}</T>
     <T v="small" color={c.muted}>Связано с темой «{thread.interest}». Порядок залов предварительный.</T>
     <Btn title="Открыть рассказ" icon={ArrowRight} onPress={()=>router.push(`/exhibit/${museumId}/${next.id}`)}/>
     <Btn title="Я посмотрел экспонат" icon={Check} kind="dark" onPress={()=>save({...thread,current:next.id,visited:[...thread.visited,next.id],updated:Date.now()})}/>
     <Btn title="Пропустить" kind="dark" onPress={()=>save({...thread,skipped:[...thread.skipped,next.id],updated:Date.now()})}/>
   </Card>:<Card><T v="h3">Все экспонаты по этой теме просмотрены или пропущены</T><T v="body" color={c.text2}>Выберите другую тему и продолжайте знакомство с музеем.</T></Card>}
   <Btn title={confirming?'Подтвердить смену темы':'Сменить тему'} kind="dark" onPress={()=>{if(confirming){setConfirming(false);setChoosing(true);}else setConfirming(true);}}/>
  </>:null}
 </ScrollView>;
}
