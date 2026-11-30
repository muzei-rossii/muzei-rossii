import { Image } from 'expo-image';
import React, { useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { PHOTOS } from '@/data/photos';
import { colors, fonts } from '@/theme';

import { T } from './ui';

// Заглушка в виде старого телеэкрана: строки развёртки и номер экспоната
export function ScreenPlaceholder({
  label,
  sub,
  height = 220,
  big,
}: {
  label: string;
  sub?: string;
  height?: number;
  big?: boolean;
}) {
  return (
    <View style={[st.ph, { height }]}>
      <View style={StyleSheet.absoluteFill}>
        {Array.from({ length: Math.ceil(height / 6) }).map((_, i) => (
          <View key={i} style={{ height: 1, marginBottom: 5, backgroundColor: 'rgba(243,239,230,0.06)' }} />
        ))}
      </View>
      <View style={st.phInner}>
        <T
          color={colors.paper}
          style={{ fontFamily: fonts.displayBlack, fontSize: big ? 64 : 44, lineHeight: big ? 68 : 48, letterSpacing: -1 }}>
          {label}
        </T>
        {sub ? (
          <T v="caption" color="#B9B1A2" style={{ marginTop: 6, textAlign: 'center' }}>
            {sub}
          </T>
        ) : null}
      </View>
      <View style={st.corner} />
    </View>
  );
}

// Листаемая галерея фото экспоната
export function PhotoPager({ exhibitId, expected, height = 260 }: { exhibitId: string; expected: number; height?: number }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width, 520);
  const photos = PHOTOS[exhibitId] ?? [];
  const count = photos.length || Math.max(1, expected);
  const [page, setPage] = useState(0);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setPage(Math.round(e.nativeEvent.contentOffset.x / w));
  };

  return (
    <View>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll} onScroll={onScroll} scrollEventThrottle={64}>
        {Array.from({ length: count }).map((_, i) =>
          photos[i] ? (
            <Image key={i} source={photos[i]} style={{ width: w, height }} contentFit="cover" transition={200} />
          ) : (
            <View key={i} style={{ width: w }}>
              <ScreenPlaceholder label={`№ ${exhibitId}`} sub={`Фото ${i + 1} из ${count} появится после оцифровки`} height={height} />
            </View>
          )
        )}
      </ScrollView>
      {count > 1 && (
        <View style={st.dots}>
          {Array.from({ length: count }).map((_, i) => (
            <View key={i} style={[st.dot, i === page && { backgroundColor: colors.onAir, width: 18 }]} />
          ))}
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  ph: { backgroundColor: colors.ink, overflow: 'hidden', justifyContent: 'center', alignItems: 'center' },
  phInner: { alignItems: 'center', paddingHorizontal: 24 },
  corner: { position: 'absolute', right: 14, top: 14, width: 10, height: 10, borderRadius: 10, backgroundColor: colors.onAir },
  dots: { position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 6, backgroundColor: 'rgba(243,239,230,0.6)' },
});
