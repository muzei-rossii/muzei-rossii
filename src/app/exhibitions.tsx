import { router } from 'expo-router';
import { Frame } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { EmptyState, Header, Screen, T, Thumb } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance } from '@/lib/geo';
import { useColors, useStore } from '@/lib/store';

// Выставки только подключённых музеев: их вносит сам музей вместе с экспонатами
export default function Exhibitions() {
  const c = useColors();
  const { state } = useStore();
  const { catalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const list = useMemo(
    () =>
      catalog
        ? withDistance(catalog.museums.filter((m) => m.city === state.city), geo).flatMap((m) => (m.exhibitions ?? []).map((x) => ({ ...x, museum: m })))
        : [],
    [catalog, geo, state.city]
  );

  return (
    <Screen header={<Header title={state.city} />} bottom={80} footer={<MiniPlayerDock />}>
      <T v="title">Выставки</T>
      <T v="small" color={c.muted} style={{ marginTop: 10 }}>
        Только в музеях, подключённых к приложению
      </T>
      {list.length === 0 ? (
        <EmptyState icon={Frame} title="Пока нет выставок" text="Музеи добавляют выставки сами. Как только появятся, они будут здесь." />
      ) : (
        list.map((x) => (
          <Pressable
            key={`${x.museum.id}/${x.id}`}
            onPress={() => router.push(`/exhibition/${x.museum.id}/${x.id}`)}
            style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: c.line }}>
            <Thumb museumId={x.museum.id} photo={x.cover} w={72} h={90} label="АФИША" />
            <View style={{ flex: 1 }}>
              <T v="h3">{x.title}</T>
              <T v="small" color={c.muted} style={{ marginTop: 3 }}>
                {x.museum.name}
                {x.museum.dist != null ? ` · ${formatDistance(x.museum.dist)}` : ''}
              </T>
              <T v="small" color={c.text2} style={{ marginTop: 3 }}>
                {x.from && x.to ? `${x.from} - ${x.to}` : x.to ? `до ${x.to}` : ''}
              </T>
            </View>
          </Pressable>
        ))
      )}
    </Screen>
  );
}
