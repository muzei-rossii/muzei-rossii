import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { ScreenPlaceholder } from '@/components/media';
import { Chip, Screen, T } from '@/components/ui';
import { exhibitsOf, HALLS } from '@/data/exhibits';
import { PHOTOS } from '@/data/photos';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

export default function Gallery() {
  const { museumId, hall: hallParam } = useLocalSearchParams<{ museumId: string; hall?: string }>();
  const [hall, setHall] = useState<string | null>(hallParam ?? null);
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const { state } = useStore();
  const items = exhibitsOf(museumId).filter((e) => (hall ? e.hall === hall : true));

  return (
    <Screen
      title="Галерея музея"
      padded={false}
      right={
        <Pressable onPress={() => setView(view === 'grid' ? 'list' : 'grid')} hitSlop={10} accessibilityLabel="Вид">
          <Ionicons name={view === 'grid' ? 'list' : 'grid'} size={21} color={colors.ink} />
        </Pressable>
      }>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: space.l }}>
        <Chip label="Все залы" on={!hall} onPress={() => setHall(null)} />
        {HALLS.map((h) => (
          <Chip key={h} label={h.replace(/^Зал (\d)\. /, '$1 · ')} on={hall === h} onPress={() => setHall(h)} />
        ))}
      </ScrollView>

      {view === 'grid' ? (
        <View style={st.grid}>
          {items.map((e) => {
            const photo = PHOTOS[e.id]?.[0];
            const seen = state.seen.includes(e.id);
            return (
              <Pressable key={e.id} onPress={() => router.push(`/exhibit/${e.id}`)} style={st.cell}>
                {photo ? <Image source={photo} style={{ width: '100%', aspectRatio: 1 }} contentFit="cover" /> : <ScreenPlaceholder label={e.id} height={150} />}
                <View style={{ padding: 8 }}>
                  <T v="bodyStrong" numberOfLines={2} style={{ fontSize: 14, lineHeight: 18 }}>
                    {e.title}
                  </T>
                  <T v="caption" color={seen ? colors.ok : colors.muted}>
                    {e.yearLabel}
                    {seen ? ' · открыт' : ''}
                  </T>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <View style={{ paddingHorizontal: space.xl }}>
          {items.map((e) => (
            <Pressable key={e.id} onPress={() => router.push(`/exhibit/${e.id}`)} style={st.row}>
              <T style={{ fontFamily: fonts.displayBlack, fontSize: 18, width: 50 }} color={colors.onAir}>
                {e.id}
              </T>
              <View style={{ flex: 1 }}>
                <T v="bodyStrong">{e.title}</T>
                <T v="caption" color={colors.muted}>
                  {e.yearLabel} · {e.hall.replace(/^Зал \d\. /, '')}
                </T>
              </View>
              {state.seen.includes(e.id) ? <Ionicons name="checkmark" size={18} color={colors.ok} /> : null}
            </Pressable>
          ))}
        </View>
      )}
    </Screen>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: space.l - 5 },
  cell: { width: '50%', padding: 5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
});
