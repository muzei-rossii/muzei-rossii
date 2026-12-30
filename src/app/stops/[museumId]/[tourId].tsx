import {Edition,Artifact} from '@/components/edition';
import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, Header, Screen, T } from '@/components/ui';
import {usePlayer} from '@/lib/player';
import { usePack } from '@/lib/content';
import { exhibitById, hallTitle, tourById, tourMinutesLeft } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';

export default function Stops() {
  const c = useColors();
  const {state:preferences}=useStore();
  const player=usePlayer();
  const insets = useSafeAreaInsets();
  const { museumId, tourId, i, preview } = useLocalSearchParams<{ museumId: string; tourId: string; i?: string;preview?:string }>();
  const { pack, loading, reload } = usePack(museumId);
  const tour = pack ? tourById(pack, tourId) : undefined;
  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  if (!tour) return <PackUnavailable loading={false} reload={reload} title="Экскурсия недоступна" />;
  const isPreview=preview==='1';
  const cur = Math.max(0,Math.min(tour.stops.length-1,Number(i??0)||0));

  const open=(n:number)=>{if(player.track&&player.track.exhibitId!==tour.stops[n])player.close();router.replace(`/exhibit/${museumId}/${tour.stops[n]}?tour=${tour.id}&i=${n}`);};
  const start=()=>{if(!isPreview){open(cur);return;}const active=preferences.progress[museumId];if(active&&active.tourId!==tour.id){const message='Начать новый маршрут? Текущая экскурсия будет заменена, но изученные экспонаты сохранятся.';if(Platform.OS==='web'){if(globalThis.confirm(message))open(0);}else Alert.alert('Начать новый маршрут?',message,[{text:'Отмена',style:'cancel'},{text:'Начать',onPress:()=>open(0)}]);}else open(0);};
  return (
    <Screen
      header={<Header title={isPreview?"Экскурсии":"Текущая экскурсия"} onBack={()=>isPreview?(router.canGoBack()?router.back():router.replace(`/tours/${museumId}`)):open(cur)}/>}
      footer={
        // Панель под списком, а не поверх него: последние остановки не закрываются
        <View style={{ width:'100%',maxWidth:720,alignSelf:'center',paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 16, backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }}>
          <Btn title={isPreview?"Начать экскурсию":"Вернуться к экскурсии"} onPress={start}/>
        </View>
      }>
      {tour.kids && <T color={c.muted}>Семейный маршрут · детский рассказ и задания на остановках</T>}
      <T v="name" style={{marginTop:8}}>{tour.title}</T>
      <View style={{padding:18,backgroundColor:c.surface,borderRadius:22,borderWidth:1,borderColor:c.line,marginTop:14,gap:12}}><T v="body" color={c.text2}>
        {isPreview?`${tour.stops.length} остановок · около ${tour.minutes} мин`:`Текущая остановка ${cur+1} из ${tour.stops.length} · осталось около ${tourMinutesLeft(tour,cur)} мин`}
      </T><View style={{height:6,borderRadius:3,backgroundColor:c.surface2}}><View style={{height:6,borderRadius:3,backgroundColor:c.accent,width:`${Math.min(100,cur/tour.stops.length*100)}%`}}/></View></View>
      <View style={{ marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }}>
        {tour.stops.map((sid, n) => {
          const e = exhibitById(pack, sid);
          const state = !isPreview&&n===cur?'now':'next';
          const bg = state === 'now' ? c.accent : c.surface2;
          const fg = state === 'now' ? c.onAccent : c.text;
          return (
            <Pressable
              key={sid+'-'+n}
              accessibilityRole="button"
              accessibilityState={{selected:state==='now',disabled:isPreview}}
              onPress={isPreview?undefined:()=>open(n)} disabled={isPreview}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical:10, minHeight: 66, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: c.line }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                <T v="caption" color={fg} style={{ fontSize: 14 }}>
                  {n + 1}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <T v="strong" color={c.text}>
                  {e?.title ?? `№ ${sid}`}
                </T>
                <T v="small" color={c.muted} style={{ marginTop: 2 }}>
                  {[`№ ${sid}`, e ? hallTitle(pack, e.hall) : undefined, state === 'now' ? 'Текущая остановка' : undefined].filter(Boolean).join(' · ')}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
