import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronRight, Headphones, Users } from 'lucide-react-native';
import React from 'react';
import { View } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Card, Header, List, Row, Screen, Section, Segmented, T } from '@/components/ui';
import { Level, LEVELS } from '@/data/types';
import { usePack } from '@/lib/content';
import { exhibitsWord, hasKids } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { radius } from '@/theme';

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
      <View style={{ gap: 10 }}>
        {tours.map((t) => {
          const going = progress?.tourId === t.id;
          const overview = t.kind === 'overview';
          return (
            <Card key={t.id} onPress={() => start(t.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 88, borderWidth: 1, borderColor: overview ? c.accent : c.line }}>
              <View style={{ width: 44, height: 44, borderRadius: radius.m, backgroundColor: overview ? c.accent : c.surface2, alignItems: 'center', justifyContent: 'center' }}>
                <Headphones size={24} color={overview ? c.onAccent : c.text} strokeWidth={1.75} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <T v="h3">{t.title}</T>
                <T v="small" color={c.text2}>
                  {going ? `Продолжить с ${progress.index + 1} из ${t.stops.length}` : `${t.minutes} мин · ${exhibitsWord(t.stops.length)}`}
                </T>
                {t.subtitle ? <T v="small" color={c.muted}>{t.subtitle}</T> : null}
              </View>
              <ChevronRight size={20} color={c.muted} />
            </Card>
          );
        })}
      </View>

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
