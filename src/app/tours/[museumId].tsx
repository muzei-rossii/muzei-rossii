import {Edition,Artifact} from '@/components/edition';
import {MuseumCover, covers} from '@/components/museum-cover';
import {LinearGradient} from 'expo-linear-gradient';
import {Image} from 'expo-image';
import {photoUri} from '@/lib/content';
import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Headphones, Users, Play, Clock, ListChecks } from 'lucide-react-native';
import React from 'react';
import { View, Pressable, Linking } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Card, Header, List, Row, Screen, Section, Segmented, T } from '@/components/ui';
import { Level, LEVELS } from '@/data/types';
import { usePack } from '@/lib/content';
import { timed, tourById, exhibitsWord, hasKids } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { radius } from '@/theme';

export default function Tours() {
  const c = useColors();
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const { pack, loading, reload } = usePack(museumId);
  const { state, set, saveProgress } = useStore();
  const [byTime, setByTime] = React.useState(false);
  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;

  const kids = hasKids(pack);
  const levels = LEVELS.filter((l) => l.id !== 'kid' || kids);
  const tours = [...pack.tours].sort((a, b) => (a.kind === 'overview' ? -1 : b.kind === 'overview' ? 1 : 0));
  const progress = state.progress[museumId];

  const start = (tourId: string) => {
    const t = tourById(pack,tourId)!;
    const i = progress?.tourId === tourId ? Math.min(progress.index,t.stops.length-1) : 0;
    if(progress?.tourId===tourId)router.push(`/exhibit/${museumId}/${t.stops[i]}?tour=${tourId}&i=${i}`);
    else router.push(`/stops/${museumId}/${tourId}?preview=1`);
  };

  return (
    <Screen header={<Header title={pack.museum.name} />} footer={<MiniPlayerDock />}>
      <Edition title="Экскурсии" kind="tour" detail=""/>
      <Section title="Формат рассказа" style={{ marginTop: 18 }} />
      <Segmented<Level> items={levels} value={state.level === 'kid' && !kids ? 'long' : state.level} onChange={(level) => set({ level })} />
      <T v="small" color={c.muted} style={{ marginTop: 8 }}>
        {kids ? "Выбранный формат сохранится." : "Детский формат пока недоступен."}
      </T>

      {!!tours.length && <Card style={{marginTop:16}}>
        <Row icon={Clock} title={byTime?'Скрыть варианты':'Подобрать по времени'} sub="15, 30 или 60 минут" last={museumId!=='tv'} onPress={()=>setByTime(!byTime)}/>
        {museumId==='tv'&&<Row last icon={ListChecks} title="Личный маршрут" sub="По интересам · демо" onPress={()=>router.push('/demo')}/>}
      </Card> }
      {byTime&&!!pack.tours.length&&<List>{[15,30,60].map(n=>{
        const route=timed(pack,n,state.level,state.speechRate);
        return route && <Row key={n} icon={Clock} title={route.title} sub={(progress?.tourId===route.id?'Продолжить · ':'')+route.subtitle} onPress={()=>start(route.id)}/>
      })}</List>}
      {!pack.tours.length&&<T>В музее пока нет маршрутов.</T>}{byTime&&<T v="small" color={c.muted} style={{marginTop:8}}>Время примерное: с учётом осмотра и переходов.</T>}
      <Section title="Готовые маршруты" />
      <View style={{ gap: 10 }}>
        {tours.map((t) => {
          const going = progress?.tourId === t.id;
          const overview = t.kind === 'overview';
          return (
            <Pressable key={t.id} accessibilityRole="button" onPress={()=>start(t.id)} style={({pressed})=>({borderRadius:16,overflow:'hidden',backgroundColor:c.surface,borderWidth:1,borderColor:c.line,opacity:pressed?.8:1})}>
              {overview?<View style={{height:206,overflow:'hidden'}}>
                <MuseumCover id={museumId} photo={pack.museum.cover} height={206} compactCredit/>
                <LinearGradient colors={['#10121900','#101219EE']} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>
                <View style={{position:'absolute',left:17,right:17,bottom:15,flexDirection:'row',alignItems:'flex-end',gap:12}}><View style={{flex:1,gap:5}}><T v="name" color="#fff" style={{fontSize:29,lineHeight:34}}>{t.title}</T><T v="small" color="#fff">{going?'Продолжить с '+(progress.index+1)+' из '+t.stops.length:`${t.minutes} мин · ${exhibitsWord(t.stops.length)}`}</T></View><View style={{width:48,height:48,borderRadius:24,backgroundColor:c.accent,alignItems:'center',justifyContent:'center'}}><Play size={22} color="#fff" fill="#fff"/></View></View>
              </View>:<View style={{flexDirection:'row',alignItems:'center',gap:12,padding:12}}>
                {(()=>{const e=pack.exhibits.find(e=>e.id===t.stops[0]);const uri=photoUri(museumId,e?.photos[0]);return uri?<Image source={{uri}} style={{width:76,height:76,borderRadius:12}} contentFit="cover"/>:<Artifact id={t.stops[0]??''} small/>;})()}
                <View style={{flex:1,gap:5}}><T v="h3">{t.title}</T><T v="small" color={c.muted}>{going?'Продолжить с '+(progress.index+1)+' из '+t.stops.length:`${t.minutes} мин · ${exhibitsWord(t.stops.length)}`}</T>{t.subtitle&&<T v="small" color={c.muted}>{t.subtitle}</T>}</View><ChevronRight size={22} color={c.muted}/>
              </View>}
              {overview&&t.subtitle&&<T v="small" color={c.muted} style={{padding:12}}>{t.subtitle}</T>}{overview&&!pack.museum.cover&&covers[museumId]&&<Pressable accessibilityRole="link" onPress={()=>Linking.openURL(covers[museumId].page).catch(()=>{})} style={{paddingHorizontal:12,paddingBottom:10}}><T v="small" color={c.muted} style={{fontSize:11,textDecorationLine:"underline"}}>{covers[museumId].label} · {covers[museumId].author} · {covers[museumId].license}</T></Pressable>}
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 12 }} />
    </Screen>
  );
}
