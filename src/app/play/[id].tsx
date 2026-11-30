import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useRef, useState } from 'react';
import { Pressable, ScrollView, ScrollViewInstance, View } from 'react-native';

import { ExhibitBody } from '@/components/exhibit-body';
import { PhotoPager } from '@/components/media';
import { Btn, ProgressTicks, Screen, T } from '@/components/ui';
import { exhibitById } from '@/data/exhibits';
import { tourById } from '@/data/tours';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

// Плеер экскурсии: остановка за остановкой
export default function Play() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = tourById(id);
  const { state, toggleFavorite, finishTour } = useStore();
  const [i, setI] = useState(0);
  const scroll = useRef<ScrollViewInstance>(null);

  if (!t) return <Screen title="Экскурсия">{<T style={{ marginTop: 20 }}>Экскурсия не найдена</T>}</Screen>;
  const ex = exhibitById(t.stops[i]);
  if (!ex) return null;
  const last = i === t.stops.length - 1;
  const fav = state.favorites.includes(ex.id);

  const go = (n: number) => {
    setI(n);
    scroll.current?.scrollTo({ y: 0, animated: false });
  };

  const finish = () => {
    finishTour(t.id, t.museumId);
    router.replace(`/finish/${t.id}`);
  };

  return (
    <Screen
      title={`${i + 1} / ${t.stops.length} · ${t.title}`}
      scroll={false}
      right={
        <Pressable onPress={() => toggleFavorite(ex.id)} hitSlop={10} accessibilityLabel="В избранное">
          <Ionicons name={fav ? 'star' : 'star-outline'} size={22} color={fav ? colors.amber : colors.ink} />
        </Pressable>
      }
      footer={
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Назад" kind="ghost" disabled={i === 0} style={{ flex: 0.6 }} onPress={() => go(i - 1)} />
          <Btn title={last ? 'Завершить' : 'Следующая'} icon={last ? 'flag' : 'arrow-forward'} style={{ flex: 1 }} onPress={() => (last ? finish() : go(i + 1))} />
        </View>
      }>
      <View style={{ paddingHorizontal: space.xl, paddingVertical: 10 }}>
        <ProgressTicks total={t.stops.length} current={i} />
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingBottom: 30 }}>
        <PhotoPager exhibitId={ex.id} expected={ex.photos} height={240} />
        <View style={{ paddingHorizontal: space.xl }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space.l }}>
            <Ionicons name="walk-outline" size={16} color={colors.teal} />
            <T v="small" color={colors.teal}>
              Пройдите в: {ex.hall}
            </T>
          </View>
          <ExhibitBody ex={ex} showThread={false} />
        </View>
      </ScrollView>
    </Screen>
  );
}
