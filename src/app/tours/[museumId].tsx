import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import { Users } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Header, List, Row, Screen, Section, Segmented, T } from '@/components/ui';
import { Level, LEVELS } from '@/data/types';
import { usePack } from '@/lib/content';
import { exhibitsWord, hasKids } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';

export default function Tours() {
  const c = useColors();
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const { pack, loading, reload } = usePack(museumId);
  const { state, set, saveProgress } = useStore();
  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;

  const kids = hasKids(pack);
  const levels = LEVELS.filter((l) => l.id !== 'kid' || kids);
  const tours = [...pack.tours].sort((a, b) => (a.kind === 'overview' ? -1 : b.kind === 'overview' ? 1 : 0));
  const progress = state.progress[museumId];

  const start = (tourId: string) => {
    const t = pack.tours.find((x) => x.id === tourId)!;
    const i = progress?.tourId === tourId ? progress.index : 0;
    saveProgress(museumId, { tourId, index: i, title: t.title });
    router.push(`/exhibit/${museumId}/${t.stops[i]}?tour=${tourId}&i=${i}`);
  };

  return (
    <Screen header={<Header title={pack.museum.name} />} bottom={80} footer={<MiniPlayerDock />}>
      <T v="title">Экскурсии</T>
      <Section title="Как рассказывать" style={{ marginTop: 18 }} />
      <Segmented<Level> items={levels} value={state.level === 'kid' && !kids ? 'long' : state.level} onChange={(level) => set({ level })} />
      <T v="small" color={c.muted} style={{ marginTop: 8 }}>
        Запомним для всех музеев.{kids ? '' : ' Детского рассказа в этом музее пока нет.'}
      </T>

      <Section title="Аудиогид · бесплатно" />
      <List>
        {tours.map((t, i) => {
          const going = progress?.tourId === t.id;
          return (
            <Row
              key={t.id}
              bold={t.kind === 'overview'}
              title={t.title}
              sub={going ? `Продолжить с ${progress.index + 1} из ${t.stops.length}` : `${t.minutes} мин · ${exhibitsWord(t.stops.length)}${t.subtitle ? ` · ${t.subtitle}` : ''}`}
              onPress={() => start(t.id)}
              last={i === tours.length - 1}
            />
          );
        })}
      </List>

      {pack.guide && (
        <>
          <Section title="С человеком" />
          <List>
            <Row icon={Users} title="Живой гид" sub="Экскурсии с сотрудником" onPress={() => router.push(`/guide/${museumId}`)} last />
          </List>
        </>
      )}
      <View style={{ height: 12 }} />
    </Screen>
  );
}
