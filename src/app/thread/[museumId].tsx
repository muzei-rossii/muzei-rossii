import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Screen, T } from '@/components/ui';
import { exhibitsOf } from '@/data/exhibits';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

// «Нить времени»: все экспонаты музея по годам
export default function Thread() {
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const { state } = useStore();
  const items = [...exhibitsOf(museumId)].sort((a, b) => a.year - b.year);

  return (
    <Screen title="Нить времени">
      <T v="h1" style={{ marginTop: space.l }}>
        От диска Нипкова до Олимпиады-80
      </T>
      <T color={colors.ink2} style={{ marginTop: 6 }}>
        Каждый узел на нити это предмет в зале. Нажмите, чтобы открыть рассказ.
      </T>
      <View style={st.thread}>
        {items.map((e) => {
          const seen = state.seen.includes(e.id);
          return (
            <Pressable key={e.id} onPress={() => router.push(`/exhibit/${e.id}`)} style={st.node}>
              <View style={[st.knot, seen && { backgroundColor: colors.onAir }]} />
              <T style={{ fontFamily: fonts.display, fontSize: 15 }} color={colors.onAir}>
                {e.yearLabel}
              </T>
              <T v="h3" style={{ marginTop: 2 }}>
                {e.title}
              </T>
              <T v="small" color={colors.ink2} numberOfLines={2} style={{ marginTop: 4 }}>
                {e.text.novice}
              </T>
              <T v="caption" color={colors.muted} style={{ marginTop: 6 }}>
                № {e.id} · {e.hall}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const st = StyleSheet.create({
  thread: { marginTop: space.xl, marginLeft: 8, paddingLeft: 22, borderLeftWidth: 3, borderLeftColor: colors.onAir },
  node: { paddingBottom: 22 },
  knot: {
    position: 'absolute',
    left: -32,
    top: 2,
    width: 17,
    height: 17,
    borderRadius: 17,
    borderWidth: 3,
    borderColor: colors.onAir,
    backgroundColor: colors.paper,
  },
});
