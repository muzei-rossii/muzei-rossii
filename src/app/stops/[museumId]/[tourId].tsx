import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, Header, Screen, T } from '@/components/ui';
import { usePack } from '@/lib/content';
import { exhibitById, hallTitle, tourById, tourMinutesLeft } from '@/lib/museum';
import { useColors } from '@/lib/store';

export default function Stops() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { museumId, tourId, i } = useLocalSearchParams<{ museumId: string; tourId: string; i?: string }>();
  const { pack, loading, reload } = usePack(museumId);
  const tour = pack ? tourById(pack, tourId) : undefined;
  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  if (!tour) return <PackUnavailable loading={false} reload={reload} title="Экскурсия недоступна" />;
  const cur = Number(i ?? 0);

  return (
    <Screen
      header={<Header title={`${tour.title} · ${tour.minutes} мин`} />}
      footer={
        // Панель под списком, а не поверх него: последние остановки не закрываются
        <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: insets.bottom + 16, backgroundColor: c.bg, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }}>
          <Btn title="Выйти, место сохранится" kind="dark" onPress={() => router.dismissTo(`/museum/${museumId}?here=1`)} />
        </View>
      }>
      <T v="title">Остановки</T>
      <T v="body" color={c.text2} style={{ marginTop: 8 }}>
        Пройдено {cur} из {tour.stops.length} · осталось около {tourMinutesLeft(tour, cur)} мин
      </T>
      <View style={{ marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }}>
        {tour.stops.map((sid, n) => {
          const e = exhibitById(pack, sid);
          const state = n < cur ? 'done' : n === cur ? 'now' : 'next';
          const bg = state === 'now' ? c.accent : state === 'next' ? c.inverse : c.surface2;
          const fg = state === 'now' ? c.onAccent : state === 'next' ? c.onInverse : c.muted;
          return (
            <Pressable
              key={sid}
              accessibilityRole="button"
              onPress={() => router.replace(`/exhibit/${museumId}/${sid}?tour=${tour.id}&i=${n}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: c.line }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
                <T v="caption" color={fg} style={{ fontSize: 14 }}>
                  {n + 1}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                <T v="strong" color={state === 'done' ? c.muted : c.text}>
                  {e?.title ?? `№ ${sid}`}
                </T>
                <T v="small" color={c.muted} style={{ marginTop: 2 }}>
                  {[`№ ${sid}`, e ? hallTitle(pack, e.hall) : undefined, state === 'now' ? 'сейчас' : undefined].filter(Boolean).join(' · ')}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}
