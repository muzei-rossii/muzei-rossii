import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Btn, Label, Screen, T } from '@/components/ui';
import { exhibitById } from '@/data/exhibits';
import { museumById } from '@/data/museums';
import { tourById } from '@/data/tours';
import { LEVELS } from '@/data/types';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

export default function TourScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = tourById(id);
  const { state } = useStore();
  if (!t) return <Screen title="Экскурсия">{<T style={{ marginTop: 20 }}>Экскурсия не найдена</T>}</Screen>;
  const m = museumById(t.museumId);
  const done = state.toursDone.includes(t.id);

  return (
    <Screen
      title="Экскурсия"
      footer={<Btn title={done ? 'Пройти ещё раз' : 'Начать экскурсию'} icon="play" onPress={() => router.push(`/play/${t.id}`)} />}>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: space.l }}>
        <Badge text="Бесплатно" />
        {done ? <Badge text="Пройдена" tone="teal" /> : null}
      </View>
      <T v="h1" style={{ marginTop: 12 }}>
        {t.title}
      </T>
      <T color={colors.ink2} style={{ marginTop: 6 }}>
        {t.subtitle}
      </T>

      <View style={st.meta}>
        <Meta n={`${t.minutes}`} l="минут" />
        <Meta n={`${t.stops.length}`} l="остановок" />
        <Meta n={`${t.levels.length}`} l={t.levels.length === 1 ? 'уровень' : 'уровня'} />
      </View>

      <T v="small" color={colors.muted} style={{ marginTop: space.m }}>
        {m?.name} · уровни: {t.levels.map((l) => LEVELS.find((x) => x.id === l)?.title).join(', ')} · для: {t.audience.join(', ').toLowerCase()}
      </T>

      <Label>Маршрут</Label>
      <View style={st.route}>
        {t.stops.map((sid, i) => {
          const e = exhibitById(sid);
          if (!e) return null;
          const seen = state.seen.includes(sid);
          return (
            <Pressable key={sid} onPress={() => router.push(`/exhibit/${sid}`)} style={st.stop}>
              <View style={[st.knot, seen && { backgroundColor: colors.onAir }]} />
              <T style={{ fontFamily: fonts.display, fontSize: 13, width: 36 }} color={colors.onAir}>
                {String(i + 1).padStart(2, '0')}
              </T>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">{e.title}</T>
                <T v="caption" color={colors.muted}>
                  № {e.id} · {e.hall.replace(/^Зал \d\. /, '')}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

function Meta({ n, l }: { n: string; l: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T style={{ fontFamily: fonts.displayBlack, fontSize: 28 }}>{n}</T>
      <T v="caption" color={colors.muted}>
        {l}
      </T>
    </View>
  );
}

const st = StyleSheet.create({
  meta: { flexDirection: 'row', marginTop: space.xl, paddingVertical: 12, borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.ink },
  route: { borderLeftWidth: 3, borderLeftColor: colors.line, marginLeft: 7, paddingLeft: 14 },
  stop: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  knot: { position: 'absolute', left: -23, width: 14, height: 14, borderRadius: 14, borderWidth: 3, borderColor: colors.onAir, backgroundColor: colors.paper },
});
