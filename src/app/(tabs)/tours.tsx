import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Chip, T } from '@/components/ui';
import { museumById } from '@/data/museums';
import { TOURS } from '@/data/tours';
import { Level, LEVELS } from '@/data/types';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

const TIMES = [
  { id: 0, label: 'Любое время' },
  { id: 30, label: 'до 30 мин' },
  { id: 45, label: 'до 45 мин' },
  { id: 90, label: 'до 90 мин' },
];

export default function Tours() {
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const [time, setTime] = useState(0);
  const [level, setLevel] = useState<Level | null>(null);

  const list = useMemo(
    () => TOURS.filter((t) => (time ? t.minutes <= time : true) && (level ? t.levels.includes(level) : true)),
    [time, level]
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: space.xl, paddingBottom: 40 }}>
      <T v="label">Каталог</T>
      <T v="h1" style={{ marginTop: 4 }}>
        Экскурсии
      </T>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: space.l, marginHorizontal: -space.xl }} contentContainerStyle={{ gap: 8, paddingHorizontal: space.xl }}>
        {TIMES.map((t) => (
          <Chip key={t.id} label={t.label} on={time === t.id} onPress={() => setTime(t.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginHorizontal: -space.xl }} contentContainerStyle={{ gap: 8, paddingHorizontal: space.xl }}>
        <Chip label="Любой уровень" on={level === null} onPress={() => setLevel(null)} />
        {LEVELS.map((l) => (
          <Chip key={l.id} label={l.title} on={level === l.id} onPress={() => setLevel(l.id)} />
        ))}
      </ScrollView>

      {list.length === 0 ? (
        <T color={colors.muted} style={{ marginTop: space.xxl }}>
          Под такие условия экскурсий пока нет. Попробуйте другое время или уровень.
        </T>
      ) : null}

      {list.map((t) => {
        const m = museumById(t.museumId);
        const done = state.toursDone.includes(t.id);
        return (
          <Pressable key={t.id} onPress={() => router.push(`/tour/${t.id}`)} style={({ pressed }) => [st.card, pressed && { opacity: 0.7 }]}>
            <View style={st.cardTop}>
              <T style={{ fontFamily: fonts.displayBlack, fontSize: 30, lineHeight: 32 }} color={colors.onAir}>
                {t.minutes}
                <T v="caption" color={colors.onAir}>
                  {' '}
                  мин
                </T>
              </T>
              {done ? <Badge text="Пройдена" tone="teal" /> : <Badge text="Бесплатно" />}
            </View>
            <T v="h2" style={{ marginTop: 10 }}>
              {t.title}
            </T>
            <T v="small" color={colors.ink2} style={{ marginTop: 4 }}>
              {t.subtitle}
            </T>
            <View style={st.meta}>
              <Ionicons name="location-outline" size={14} color={colors.muted} />
              <T v="caption" color={colors.muted}>
                {m?.name} · {t.stops.length} остановок · {t.levels.map((l) => LEVELS.find((x) => x.id === l)?.title).join(', ')}
              </T>
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  card: { marginTop: space.l, padding: space.l, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.ink },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12, flexWrap: 'wrap' },
});
