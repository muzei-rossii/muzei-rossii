import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';

import { ExhibitBody } from '@/components/exhibit-body';
import { PhotoPager } from '@/components/media';
import { Btn, Screen, T } from '@/components/ui';
import { exhibitById, exhibitsOf } from '@/data/exhibits';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

export default function ExhibitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ex = exhibitById(id);
  const { state, toggleFavorite } = useStore();
  if (!ex) return <Screen title="Экспонат">{<T style={{ marginTop: 20 }}>Экспонат не найден</T>}</Screen>;
  const fav = state.favorites.includes(ex.id);
  const list = exhibitsOf(ex.museumId);
  const idx = list.findIndex((e) => e.id === ex.id);
  const prev = list[idx - 1];
  const next = list[idx + 1];

  return (
    <Screen
      title={`Экспонат № ${ex.id}`}
      padded={false}
      right={
        <Pressable onPress={() => toggleFavorite(ex.id)} hitSlop={10} accessibilityLabel="В избранное">
          <Ionicons name={fav ? 'star' : 'star-outline'} size={22} color={fav ? colors.amber : colors.ink} />
        </Pressable>
      }>
      <PhotoPager exhibitId={ex.id} expected={ex.photos} />
      <View style={{ paddingHorizontal: space.xl }}>
        <ExhibitBody ex={ex} />
        <View style={{ flexDirection: 'row', gap: 10, marginTop: space.xxl }}>
          <Btn title={prev ? `№ ${prev.id}` : 'Начало'} kind="ghost" icon="arrow-back" disabled={!prev} style={{ flex: 1 }} onPress={() => prev && router.replace(`/exhibit/${prev.id}`)} />
          <Btn title={next ? `№ ${next.id}` : 'Конец'} kind="ghost" icon="arrow-forward" disabled={!next} style={{ flex: 1 }} onPress={() => next && router.replace(`/exhibit/${next.id}`)} />
        </View>
      </View>
    </Screen>
  );
}
