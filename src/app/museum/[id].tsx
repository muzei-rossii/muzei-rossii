import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ScreenPlaceholder } from '@/components/media';
import { Badge, Btn, Label, Screen, T } from '@/components/ui';
import { exhibitsOf, HALLS } from '@/data/exhibits';
import { museumById } from '@/data/museums';
import { toursOf } from '@/data/tours';
import { openRoute } from '@/lib/geo';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

export default function MuseumScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = museumById(id);
  const { state } = useStore();
  if (!m) return <Screen title="Музей">{<T style={{ marginTop: 20 }}>Музей не найден</T>}</Screen>;

  const tours = toursOf(m.id);
  const exhibits = exhibitsOf(m.id);
  const seen = exhibits.filter((e) => state.seen.includes(e.id)).length;

  return (
    <Screen title={m.short} padded={false}>
      <ScreenPlaceholder label={m.pilot ? 'ТВ' : 'скоро'} sub={m.pilot ? 'Здесь будет фото музея' : undefined} height={200} big />
      <View style={{ paddingHorizontal: space.xl }}>
        <View style={{ marginTop: space.l }}>{m.pilot ? <Badge text="Пилотный музей" tone="red" /> : <Badge text="Скоро в приложении" tone="amber" />}</View>
        <T v="h1" style={{ marginTop: 10 }}>
          {m.name}
        </T>
        <T v="small" color={colors.muted} style={{ marginTop: 6 }}>
          {m.address}
        </T>
        <T color={colors.ink2} style={{ marginTop: space.l }}>
          {m.about}
        </T>

        {m.pilot ? (
          <>
            <Btn title="Подобрать экскурсию" icon="sparkles" style={{ marginTop: space.xl }} onPress={() => router.push(`/setup/${m.id}`)} />
            <View style={st.grid}>
              <Tile icon="headset-outline" title="Экскурсии" sub={`${tours.length} маршрута`} onPress={() => router.push('/tours')} />
              <Tile icon="images-outline" title="Галерея" sub={`${exhibits.length} экспонатов`} onPress={() => router.push(`/gallery/${m.id}`)} />
              <Tile icon="keypad-outline" title="Номер или QR" sub="с таблички" onPress={() => router.push('/scan')} />
              <Tile icon="git-commit-outline" title="Нить времени" sub="от 1884 до 1980-х" onPress={() => router.push(`/thread/${m.id}`)} />
              <Tile icon="help-circle-outline" title="Тест" sub="6 вопросов" onPress={() => router.push('/quiz/tv-quiz')} />
              <Tile icon="navigate-outline" title="Маршрут" sub="Яндекс Карты" onPress={() => openRoute(m.lat, m.lon)} />
            </View>

            <Label>Ваш прогресс</Label>
            <View style={st.bar}>
              <View style={[st.barFill, { width: `${(seen / Math.max(1, exhibits.length)) * 100}%` }]} />
            </View>
            <T v="caption" color={colors.muted} style={{ marginTop: 6 }}>
              Открыто {seen} из {exhibits.length} экспонатов
            </T>

            <Label>Залы</Label>
            {HALLS.map((h, i) => {
              const items = exhibits.filter((e) => e.hall === h);
              return (
                <Pressable key={h} onPress={() => router.push({ pathname: '/gallery/[museumId]', params: { museumId: m.id, hall: h } })} style={st.hall}>
                  <T style={{ fontFamily: fonts.displayBlack, fontSize: 22, width: 34 }} color={colors.onAir}>
                    {i + 1}
                  </T>
                  <View style={{ flex: 1 }}>
                    <T v="bodyStrong">{h.replace(/^Зал \d\. /, '')}</T>
                    <T v="caption" color={colors.muted}>
                      № {items.map((e) => e.id).join(', ')}
                    </T>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.ink} />
                </Pressable>
              );
            })}

            <Label>Посещение</Label>
            <T v="small" color={colors.ink2}>
              Время работы, билеты и запись на экскурсии уточняйте у администрации ТТЦ «Останкино». После подключения музея эти данные будут подгружаться автоматически.
            </T>
          </>
        ) : (
          <>
            <View style={st.soon}>
              <T v="bodyStrong">Этого музея пока нет в путеводителе</T>
              <T v="small" color={colors.ink2} style={{ marginTop: 6 }}>
                Сейчас идёт пилот в Музее телевидения. Следующие музеи подключаются по мере оцифровки фондов.
              </T>
            </View>
            <Btn title="Как добраться" icon="navigate" kind="secondary" style={{ marginTop: space.l }} onPress={() => openRoute(m.lat, m.lon)} />
            <Btn title="Открыть пилотный музей" kind="ghost" style={{ marginTop: space.m }} onPress={() => router.push('/museum/tv')} />
          </>
        )}
      </View>
    </Screen>
  );
}

function Tile({ icon, title, sub, onPress }: { icon: IconName; title: string; sub: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.tile, pressed && { backgroundColor: colors.line }]}>
      <Ionicons name={icon} size={24} color={colors.onAir} />
      <T v="bodyStrong" style={{ marginTop: 10 }}>
        {title}
      </T>
      <T v="caption" color={colors.muted}>
        {sub}
      </T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.l, borderTopWidth: 1.5, borderLeftWidth: 1.5, borderColor: colors.ink },
  tile: { width: '50%', padding: space.l, borderRightWidth: 1.5, borderBottomWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card },
  bar: { height: 8, backgroundColor: colors.line },
  barFill: { height: 8, backgroundColor: colors.onAir },
  hall: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
  soon: { marginTop: space.xl, padding: space.l, backgroundColor: colors.card, borderLeftWidth: 5, borderLeftColor: colors.amber },
});
