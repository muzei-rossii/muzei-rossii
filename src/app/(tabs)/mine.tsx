import { router } from 'expo-router';
import { Bookmark, Download, Heart, Play, Stamp } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, EmptyState, List, Row, Section, T } from '@/components/ui';
import { formatBytes, useCatalog } from '@/lib/content';
import { plural } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';

export default function Mine() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const { catalog } = useCatalog();
  const [showStamps, setShowStamps] = useState(false);
  const name = (id: string) => catalog?.museums.find((m) => m.id === id)?.name ?? id;

  const progress = Object.entries(state.progress).sort((a, b) => b[1].updated - a[1].updated);
  const downloads = Object.entries(state.downloads);
  const threads = Object.entries(state.threads).sort((a,b)=>b[1].updated-a[1].updated);
  const empty = !threads.length && !progress.length && !downloads.length && !state.favorites.length && !state.stamps.length;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 32 }}>
      <T v="title">Мои</T>

      {threads.map(([mid,t])=><Card key={'thread-'+mid} style={{marginTop:14}} onPress={()=>router.push(`/threads/${mid}`)}><T v="caption" color={c.muted}>Мой маршрут · {name(mid)}</T><T v="h3">{t.interest}</T><T v="body">Посещено: {t.visited.length}</T></Card>)}
      {progress.map(([mid, p]) => (
        <Card key={mid} style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => router.push(`/museum/${mid}?here=1`)}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.muted}>
              Продолжить
            </T>
            <T v="h3" style={{ marginTop: 2 }}>
              {name(mid)} · {p.title} · остановка {p.index + 1}
            </T>
          </View>
          <Play size={20} color={c.text} fill={c.text} />
        </Card>
      ))}

      {empty && <EmptyState icon={Bookmark} title="Здесь пока пусто" text="Тут появятся начатые экскурсии, скачанные музеи и избранные экспонаты." />}

      {downloads.length > 0 && (
        <>
          <Section title="Скачанные музеи" />
          <List>
            {downloads.map(([mid, d], i) => (
              <Row key={mid} icon={Download} title={name(mid)} sub={`${formatBytes(d.bytes)} · ${d.date} · работает без интернета`} onPress={() => router.push(`/museum/${mid}`)} last={i === downloads.length - 1} />
            ))}
          </List>
        </>
      )}

      {state.favorites.length > 0 && (
        <>
          <Section title="Избранное" />
          <List>
            {state.favorites.map((f, i) => (
              <Row
                key={f.key}
                icon={Heart}
                title={f.title}
                sub={f.exhibitId ? `${name(f.museumId)} · № ${f.exhibitId}` : 'Музей'}
                onPress={() => router.push(f.exhibitId ? `/exhibit/${f.museumId}/${f.exhibitId}` : `/museum/${f.museumId}`)}
                last={i === state.favorites.length - 1}
              />
            ))}
          </List>
        </>
      )}

      {state.stamps.length > 0 && (
        <>
          <Section title="Паспорт музеев" />
          <List>
            <Row
              icon={Stamp}
              title={`${state.stamps.length} ${plural(state.stamps.length, 'отметка', 'отметки', 'отметок')}`}
              sub="Ставится, когда экскурсия пройдена до конца"
              onPress={() => setShowStamps(!showStamps)}
              last={!showStamps}
            />
            {showStamps && state.stamps.map((s, i) => <Row key={s} title={name(s)} right={null} last={i === state.stamps.length - 1} />)}
          </List>
        </>
      )}
    </ScrollView>
  );
}
