import {Edition,Artifact} from '@/components/edition';
import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Headphones, Users, Play, Clock, ListChecks } from 'lucide-react-native';
import React from 'react';
import { View, Pressable } from 'react-native';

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
            <Pressable key={t.id} accessibilityRole="button" onPress={()=>start(t.id)} style={{borderRadius:24,padding:18,backgroundColor:overview?c.accent:c.surface,borderWidth:1,borderColor:overview?c.accent:c.line,gap:12}}>
              <View style={{flexDirection:'row',alignItems:'center',gap:8}}><Headphones color={overview?'#FFF':c.muted} size={20}/><T v="caption" color={overview?'#FFF':c.muted}>{going?'Продолжить с '+(progress.index+1)+' из '+t.stops.length:`${t.minutes} мин · ${exhibitsWord(t.stops.length)}`}</T></View>
              <View style={{flexDirection:'row',alignItems:'center',gap:12}}><View style={{flex:1,gap:6}}><T v="name" style={{fontSize:overview?26:21,lineHeight:overview?31:26}} color={overview?'#FFF':c.text}>{t.title}</T>{t.subtitle&&<T v="small" color={overview?'#FFF':c.muted}>{t.subtitle}</T>}</View><View style={{width:48,height:48,borderRadius:24,backgroundColor:overview?'#FFF':c.surface2,alignItems:'center',justifyContent:'center'}}><ChevronRight size={22} color={overview?c.accent:c.text}/></View></View>
            </Pressable>
          );
        })}
      </View>

      <View style={{ height: 12 }} />
    </Screen>
  );
}
