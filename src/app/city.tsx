import {Edition,Artifact} from '@/components/edition';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, Navigation } from 'lucide-react-native';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';

import { Header, List, Row, Screen, SearchField, T } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { useGeo, withDistance } from '@/lib/geo';
import { museumsWord, norm } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';

// Выбор города: с кнопки города на главной и «Выбрать город самому» при первом запуске
export default function City() {
  const c = useColors();
  const { first } = useLocalSearchParams<{ first?: string }>();
  const { state, set } = useStore();
  const { catalog } = useCatalog();
  const { geo, ask } = useGeo(state.useLocation);
  const [q, setQ] = useState('');

  const cities = useMemo(() => {
    const map = new Map<string, { name: string; total: number; guides: number }>();
    for (const m of catalog?.museums ?? []) {
      const x = map.get(m.city) ?? { name: m.city, total: 0, guides: 0 };
      x.total++;
      if (m.connected) x.guides++;
      map.set(m.city, x);
    }
    return Array.from(map.values()).sort((a, b) => b.guides - a.guides || a.name.localeCompare(b.name, 'ru'));
  }, [catalog]);

  // Город ближайшего музея в пределах 100 км, если геолокация включена
  const nearest = useMemo(() => {
    if (!catalog || geo.status !== 'ok') return undefined;
    return withDistance(catalog.museums, geo).find((m) => m.dist != null && m.dist < 100_000)?.city;
  }, [catalog, geo]);

  const shown = cities.filter((x) => !q.trim() || norm(x.name).includes(norm(q)));

  const pick = (city: string) => {
    set({ city });
    if (first === '1' || !router.canGoBack()) router.replace('/home');
    else router.back();
  };

  return (
    <Screen header={<Header />}>
      <Edition title="Город" kind="city" detail=""/>
      <View style={{ marginTop: 14 }}>
        <SearchField value={q} onChange={setQ} placeholder="Название города" />
      </View>
      <List style={{ marginTop: 12 }}>
        {nearest ? (
          <Row icon={Navigation} title="Рядом со мной" sub={nearest} onPress={() => pick(nearest)} right={null} />
        ) : geo.status === 'ok' ? (
          <Row icon={Navigation} title="Рядом с вами музеев пока нет" sub="Выберите город из списка" right={null} />
        ) : (
          <Row
            icon={Navigation}
            title="Определить по геолокации"
            sub="Покажем город, где вы сейчас"
            onPress={async () => set({ useLocation: await ask() })}
            right={null}
          />
        )}
        {shown.map((x, i) => (
          <Row
            key={x.name}
            title={x.name}
            sub={[museumsWord(x.total), x.guides ? `${x.guides} с гидом` : 'гиды скоро'].join(' · ')}
            onPress={() => pick(x.name)}
            right={x.name === state.city ? <Check size={20} color={c.text} /> : null}
            bold={x.name === state.city}
            last={i === shown.length - 1}
          />
        ))}
      </List>
      {catalog && shown.length === 0 && (
        <T v="body" color={c.muted} style={{ marginTop: 20 }}>
          В этом городе музеи пока не подключены. Мы добавляем их по очереди.
        </T>
      )}
    </Screen>
  );
}
