import { router } from 'expo-router';
import { ChevronDown, MapIcon, MapPin, Play, Search } from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, EmptyState, Row, Section, T, Thumb } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { formatDistance, NEAR_RADIUS_M, useGeo, withDistance } from '@/lib/geo';
import { audioguides } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { fonts, radius } from '@/theme';

export default function Home() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { state, set } = useStore();
  const { catalog, source } = useCatalog();
  const { geo, ask } = useGeo(state.useLocation);

  const museums = useMemo(
    () => (catalog ? withDistance(catalog.museums.filter((m) => m.city === state.city), geo) : []),
    [catalog, geo, state.city]
  );
  const near = museums.find((m) => m.connected && m.dist != null && m.dist < NEAR_RADIUS_M);
  const exhibitions = museums.flatMap((m) => (m.exhibitions ?? []).map((x) => ({ ...x, museum: m })));
  const last = Object.entries(state.progress).sort((a, b) => b[1].updated - a[1].updated)[0];
  const lastMuseum = last && catalog?.museums.find((m) => m.id === last[0]);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 10, paddingHorizontal: 20, paddingBottom: 32 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Город: ${state.city}. Сменить`} onPress={() => router.push('/museums')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, height: 44 }}>
          <MapPin size={18} color={c.text} />
          <T v="h3">{state.city}</T>
          <ChevronDown size={16} color={c.text} />
        </Pressable>
        <Pressable accessibilityRole="button" onPress={() => router.push('/map')} style={{ height: 40, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.surface2, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <MapIcon size={18} color={c.text} strokeWidth={1.75} />
          <T v="strong" style={{ fontSize: 15 }}>
            Карта
          </T>
        </Pressable>
      </View>

      <Pressable accessibilityRole="search" onPress={() => router.push('/museums?focus=1')} style={{ marginTop: 10, height: 50, borderRadius: radius.m, backgroundColor: c.surface2, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
        <Search size={20} color={c.muted} strokeWidth={1.75} />
        <T v="body" color={c.muted}>
          Музей или экспонат
        </T>
      </Pressable>

      {near && (
        <Card accent style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center' }} onPress={() => router.push(`/museum/${near.id}?here=1`)}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.onAccent} style={{ opacity: 0.85 }}>
              Похоже, вы в музее
            </T>
            <T v="h3" color={c.onAccent} style={{ fontSize: 18, marginTop: 2 }}>
              {near.name}
            </T>
          </View>
          <T v="h3" color={c.onAccent} style={{ fontSize: 15 }}>
            Открыть гид
          </T>
        </Card>
      )}

      {last && lastMuseum && !near && (
        <Card style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => router.push(`/museum/${last[0]}?here=1`)}>
          <View style={{ flex: 1 }}>
            <T v="caption" color={c.muted}>
              Вы остановились
            </T>
            <T v="h3" style={{ marginTop: 2 }} numberOfLines={1}>
              {lastMuseum.name} · {last[1].title}
            </T>
          </View>
          <Play size={20} color={c.text} fill={c.text} />
        </Card>
      )}

      <Section title={geo.status === 'ok' ? 'Музеи рядом' : 'Музеи'} onAll={() => router.push('/museums')} />
      {!state.useLocation || geo.status === 'denied' ? (
        <Pressable onPress={async () => set({ useLocation: await ask() })}>
          <T v="small" color={c.muted} style={{ marginBottom: 4 }}>
            Включите геолокацию, чтобы видеть ближайшие музеи.{' '}
            <T v="small" style={{ textDecorationLine: 'underline' }}>
              Включить
            </T>
          </T>
        </Pressable>
      ) : null}
      {!catalog ? (
        <T v="small" color={c.muted}>
          Загружаем музеи…
        </T>
      ) : (
        museums.slice(0, 3).map((m, i) => (
          <Row
            key={m.id}
            title={m.name}
            sub={[m.district, m.dist != null ? formatDistance(m.dist) : null, m.connected ? audioguides(m.tours ?? 1) : 'гид скоро'].filter(Boolean).join(' · ')}
            thumb={<Thumb museumId={m.id} />}
            onPress={() => router.push(`/museum/${m.id}`)}
            last={i === Math.min(museums.length, 3) - 1}
          />
        ))
      )}

      {exhibitions.length > 0 && (
        <>
          <Section title="Выставки" onAll={() => router.push('/exhibitions')} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {exhibitions.map((x) => (
              <Pressable key={`${x.museum.id}/${x.id}`} onPress={() => router.push(`/exhibition/${x.museum.id}/${x.id}`)} style={{ width: 140, gap: 6 }}>
                <Thumb museumId={x.museum.id} photo={x.cover} w={140} h={140} r={14} label="АФИША" />
                <T v="strong" style={{ fontFamily: fonts.bold, fontSize: 15 }} numberOfLines={2}>
                  {x.title}
                </T>
                <T v="caption" color={c.muted} style={{ fontFamily: fonts.medium }}>
                  {x.museum.name}
                  {x.to ? ` · до ${x.to}` : ''}
                </T>
              </Pressable>
            ))}
          </ScrollView>
        </>
      )}

      {source === 'bundled' && (
        <EmptyState icon={MapIcon} title="Нет интернета" text="Показываем музеи, встроенные в приложение. Скачанные музеи работают как обычно." />
      )}
    </ScrollView>
  );
}
