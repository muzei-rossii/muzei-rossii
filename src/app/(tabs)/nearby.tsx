import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Badge, Btn, OnAirDot, T } from '@/components/ui';
import { MUSEUMS } from '@/data/museums';
import { distanceM, formatDistance, INSIDE_RADIUS_M, useGeo } from '@/lib/geo';
import { colors, fonts, radius, space } from '@/theme';
import { ScrollView } from 'react-native';

export default function Nearby() {
  const insets = useSafeAreaInsets();
  const { geo, locate } = useGeo(true);
  const [q, setQ] = useState('');
  const [demoInside, setDemoInside] = useState(false);

  const list = useMemo(() => {
    const withDist = MUSEUMS.map((m) => ({
      m,
      d: geo.status === 'ok' ? distanceM(geo.lat, geo.lon, m.lat, m.lon) : null,
    }));
    const filtered = withDist.filter(({ m }) =>
      (m.name + ' ' + m.short + ' ' + m.tags.join(' ')).toLowerCase().includes(q.trim().toLowerCase())
    );
    return filtered.sort((a, b) => {
      if (a.d !== null && b.d !== null) return a.d - b.d;
      if (a.m.pilot !== b.m.pilot) return a.m.pilot ? -1 : 1;
      return a.m.name.localeCompare(b.m.name, 'ru');
    });
  }, [geo, q]);

  const inside = list.find(({ m, d }) => m.pilot && ((d !== null && d < INSIDE_RADIUS_M) || (demoInside && m.id === 'tv')));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <View style={[st.head, { paddingTop: insets.top + 18 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T style={{ fontFamily: fonts.displayBlack, fontSize: 20 }} color={colors.paper}>
            Музеи России
          </T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <OnAirDot />
            <T v="caption" color="#C9C1B2">
              Москва
            </T>
          </View>
        </View>
        <T v="h1" color={colors.paper} style={{ marginTop: 26 }}>
          Рядом с вами
        </T>
        <GeoLine geo={geo} onRetry={locate} />
      </View>

      {inside ? (
        <Pressable onPress={() => router.push(`/museum/${inside.m.id}`)} style={st.inside}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <OnAirDot />
            <T v="label" color={colors.onAir}>
              Вы в музее
            </T>
          </View>
          <T v="h2" style={{ marginTop: 6 }}>
            {inside.m.name}
          </T>
          <T v="small" color={colors.ink2} style={{ marginTop: 4 }}>
            Подберём экскурсию под вас за 30 секунд
          </T>
          <Btn title="Начать" icon="play" style={{ marginTop: 14 }} onPress={() => router.push(`/setup/${inside.m.id}`)} />
        </Pressable>
      ) : null}

      <View style={{ paddingHorizontal: space.xl }}>
        <View style={st.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Музей, район или тема"
            placeholderTextColor={colors.muted}
            style={st.input}
          />
          {q ? (
            <Pressable onPress={() => setQ('')} hitSlop={10}>
              <Ionicons name="close" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        {list.map(({ m, d }, n) => (
          <Pressable key={m.id} onPress={() => router.push(`/museum/${m.id}`)} style={({ pressed }) => [st.row, pressed && { opacity: 0.6 }]}>
            <T style={st.num} numberOfLines={1} color={m.pilot ? colors.onAir : colors.line}>
              {String(n + 1).padStart(2, '0')}
            </T>
            <View style={{ flex: 1 }}>
              <T v="h3">{m.name}</T>
              <T v="small" color={colors.muted} style={{ marginTop: 2 }}>
                {m.short}
                {d !== null ? ` · ${formatDistance(d)}` : ''}
              </T>
              <View style={{ marginTop: 8 }}>{m.pilot ? <Badge text="Пилот · экскурсии готовы" tone="red" /> : <Badge text="Скоро" tone="amber" />}</View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.ink} />
          </Pressable>
        ))}

        <Pressable onPress={() => setDemoInside((v) => !v)} style={{ marginTop: space.xxl, alignSelf: 'center' }}>
          <T v="caption" color={colors.muted} style={{ textDecorationLine: 'underline' }}>
            {demoInside ? 'Выключить демо-режим' : 'Демо: представить, что я в Музее телевидения'}
          </T>
        </Pressable>
      </View>
    </ScrollView>
  );
}

function GeoLine({ geo, onRetry }: { geo: ReturnType<typeof useGeo>['geo']; onRetry: () => void }) {
  if (geo.status === 'loading' || geo.status === 'idle')
    return (
      <View style={st.geoLine}>
        <ActivityIndicator color={colors.paper} size="small" />
        <T v="small" color="#C9C1B2">
          Определяем, где вы…
        </T>
      </View>
    );
  if (geo.status === 'ok')
    return (
      <View style={st.geoLine}>
        <Ionicons name="navigate" size={15} color={colors.amber} />
        <T v="small" color="#C9C1B2" style={{ flex: 1 }}>
          Местоположение определено{geo.accuracy ? `, точность ${Math.round(geo.accuracy)} м` : ''}
        </T>
        <Pressable onPress={onRetry} hitSlop={10}>
          <Ionicons name="refresh" size={18} color={colors.paper} />
        </Pressable>
      </View>
    );
  return (
    <View style={{ marginTop: 10 }}>
      <T v="small" color="#C9C1B2">
        {geo.status === 'denied'
          ? 'Нет доступа к геолокации. Музеи показаны списком, расстояние не считаем.'
          : 'Не получилось определить место. Проверьте, включена ли геолокация.'}
      </T>
      <Btn title="Разрешить геолокацию" kind="light" small icon="navigate" style={{ marginTop: 10, alignSelf: 'flex-start' }} onPress={onRetry} />
    </View>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: colors.ink, paddingHorizontal: space.xl, paddingBottom: 22 },
  geoLine: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  inside: {
    margin: space.xl,
    marginBottom: 0,
    padding: space.l,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.ink,
    borderLeftWidth: 8,
    borderLeftColor: colors.onAir,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: space.xl,
    marginBottom: space.s,
    paddingHorizontal: 12,
    height: 46,
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: radius.s,
    backgroundColor: colors.card,
  },
  input: { flex: 1, fontFamily: fonts.body, fontSize: 15, color: colors.ink, height: '100%' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  num: { fontFamily: fonts.displayBlack, fontSize: 24, width: 52 },
});
