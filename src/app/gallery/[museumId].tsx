import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Chips, Header, Screen, SearchField, T, Thumb } from '@/components/ui';
import { Exhibit } from '@/data/types';
import { usePack } from '@/lib/content';
import { hallTitle } from '@/lib/museum';
import { useColors } from '@/lib/store';

// «Просто смотреть»: все экспонаты музея без экскурсии
export default function Gallery() {
  const c = useColors();
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const { pack, loading, reload } = usePack(museumId);
  const [q, setQ] = useState('');
  const [hall, setHall] = useState('all');

  const list = useMemo(() => {
    if (!pack) return [];
    const query = q.trim().toLowerCase();
    return pack.exhibits.filter(
      (e) => (hall === 'all' || e.hall === hall) && (!query || e.id.startsWith(query) || e.title.toLowerCase().includes(query))
    );
  }, [pack, q, hall]);

  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  const halls = pack.halls.filter((h) => pack.exhibits.some((e) => e.hall === h.id));
  const cols: Exhibit[][] = [[], []];
  list.forEach((e, i) => cols[i % 2].push(e));

  return (
    <Screen header={<Header title={pack.museum.name} />} bottom={80} footer={<MiniPlayerDock />}>
      <T v="title">Экспонаты</T>
      <View style={{ marginTop: 14 }}>
        <SearchField value={q} onChange={setQ} placeholder="Название или номер с таблички" />
      </View>
      {halls.length > 1 && (
        <View style={{ marginTop: 12 }}>
          <Chips items={[{ id: 'all', title: `Все · ${pack.exhibits.length}` }, ...halls.map((h) => ({ id: h.id, title: hallTitle(pack, h.id) ?? h.title }))]} value={hall} onChange={setHall} />
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 14 }}>
        {cols.map((col, ci) => (
          <View key={ci} style={{ flex: 1, gap: 14 }}>
            {col.map((e, i) => {
              const p = e.photos[0];
              const h = p?.w && p?.h ? Math.min(240, Math.max(110, (170 * p.h) / p.w)) : (i + ci) % 2 ? 130 : 190;
              return (
                <Pressable key={e.id} accessibilityRole="button" onPress={() => router.push(`/exhibit/${museumId}/${e.id}`)} style={{ gap: 6 }}>
                  <Thumb museumId={museumId} photo={p} w="100%" h={h} r={14} label={`№ ${e.id}`} />
                  <T v="caption" style={{ fontSize: 14 }}>
                    № {e.id} · {e.title}
                  </T>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      {list.length === 0 && (
        <T v="body" color={c.muted} style={{ marginTop: 20 }}>
          Ничего не нашли. Номер написан на табличке рядом с экспонатом.
        </T>
      )}
    </Screen>
  );
}
