import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Chips, Header, List, Row, Screen, SearchField, Segmented, T, Thumb } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance } from '@/lib/geo';
import { audioguides, museumsWord } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';

type Filter = 'all' | 'guide' | 'kids' | 'saved';

export default function Museums() {
  const c = useColors();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const { state, set } = useStore();
  const { catalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const cities = useMemo(() => Array.from(new Set(catalog?.museums.map((m) => m.city) ?? [state.city])), [catalog, state.city]);

  const list = useMemo(() => {
    if (!catalog) return [];
    const query = q.trim().toLowerCase();
    return withDistance(catalog.museums, geo).filter(
      (m) =>
        m.city === state.city &&
        (!query || m.name.toLowerCase().includes(query) || (m.district ?? '').toLowerCase().includes(query)) &&
        (filter === 'all' ||
          (filter === 'guide' && m.connected) ||
          (filter === 'kids' && m.hasKids) ||
          (filter === 'saved' && !!state.downloads[m.id]))
    );
  }, [catalog, geo, q, filter, state.city, state.downloads]);

  return (
    <Screen header={<Header title={state.city} />} bottom={80} footer={<MiniPlayerDock />}>
      <T v="title">Музеи</T>
      <View style={{ marginTop: 14 }}>
        <SearchField value={q} onChange={setQ} placeholder="Название музея" autoFocus={focus === '1'} />
      </View>
      {cities.length > 1 && (
        <View style={{ marginTop: 12 }}>
          <Chips items={cities.map((x) => ({ id: x, title: x }))} value={state.city} onChange={(city) => set({ city })} />
        </View>
      )}
      <View style={{ marginTop: 12 }}>
        <Chips<Filter>
          items={[
            { id: 'all', title: 'Все' },
            { id: 'guide', title: 'С гидом' },
            { id: 'kids', title: 'Для детей' },
            { id: 'saved', title: 'Скачанные' },
          ]}
          value={filter}
          onChange={setFilter}
        />
      </View>
      <View style={{ marginTop: 12 }}>
        <Segmented
          items={[
            { id: 'list', title: 'Список' },
            { id: 'map', title: 'Карта' },
          ]}
          value="list"
          onChange={(k) => k === 'map' && router.push('/map')}
        />
      </View>
      <T v="small" color={c.muted} style={{ marginTop: 14 }}>
        {geo.status === 'ok' ? 'Ближе всего' : 'По алфавиту'} · {museumsWord(list.length)}
      </T>
      <List style={{ marginTop: 4, borderTopWidth: 0 }}>
        {list.map((m, i) => (
          <Row
            key={m.id}
            title={m.name}
            sub={[m.district, m.dist != null ? formatDistance(m.dist) : null, m.connected ? audioguides(m.tours ?? 1) : 'гид скоро'].filter(Boolean).join(' · ')}
            thumb={<Thumb museumId={m.id} />}
            onPress={() => router.push(`/museum/${m.id}`)}
            last={i === list.length - 1}
          />
        ))}
      </List>
      {catalog && list.length === 0 && (
        <T v="body" color={c.muted} style={{ marginTop: 20 }}>
          Ничего не нашли. Попробуйте другое название или уберите фильтр.
        </T>
      )}
    </Screen>
  );
}
