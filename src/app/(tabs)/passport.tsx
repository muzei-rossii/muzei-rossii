import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, T } from '@/components/ui';
import { EXHIBITS } from '@/data/exhibits';
import { MUSEUMS } from '@/data/museums';
import { QUIZZES, TOURS } from '@/data/tours';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

export default function Passport() {
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const seen = state.seen.length;
  const favs = EXHIBITS.filter((e) => state.favorites.includes(e.id));

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: space.xl, paddingBottom: 40 }}>
      <T v="label">{state.guestName}</T>
      <T v="h1" style={{ marginTop: 4 }}>
        Паспорт музеев
      </T>

      <View style={st.stats}>
        <Stat n={state.stamps.length} label="штампов" />
        <Stat n={state.toursDone.length} label="экскурсий" />
        <Stat n={seen} label="экспонатов" />
      </View>

      <T v="label" style={{ marginTop: space.xxl }}>
        Штампы
      </T>
      <View style={st.grid}>
        {MUSEUMS.map((m) => {
          const got = state.stamps.includes(m.id);
          return (
            <Pressable key={m.id} onPress={() => router.push(`/museum/${m.id}`)} style={st.cell}>
              <View style={[st.stamp, got ? st.stampOn : null]}>
                <T style={{ fontFamily: fonts.displayBlack, fontSize: 13, textAlign: 'center' }} color={got ? colors.onAir : colors.line}>
                  {m.name.replace('Музей-усадьба ', '').replace('Музей ', '').slice(0, 18)}
                </T>
              </View>
            </Pressable>
          );
        })}
      </View>
      <T v="caption" color={colors.muted}>
        Штамп ставится, когда вы проходите экскурсию до конца.
      </T>

      <T v="label" style={{ marginTop: space.xxl }}>
        Тесты
      </T>
      {QUIZZES.map((q) => {
        const r = state.quiz[q.id];
        return (
          <View key={q.id} style={st.line}>
            <View style={{ flex: 1 }}>
              <T v="bodyStrong">{q.title}</T>
              <T v="caption" color={colors.muted}>
                {r ? `Лучший результат ${r.score} из ${r.total} · ${r.date}` : 'Ещё не пройден'}
              </T>
            </View>
            <Btn title={r ? 'Ещё раз' : 'Пройти'} small kind={r ? 'ghost' : 'secondary'} onPress={() => router.push(`/quiz/${q.id}`)} />
          </View>
        );
      })}

      <T v="label" style={{ marginTop: space.xxl }}>
        Избранное
      </T>
      {favs.length === 0 ? (
        <T v="small" color={colors.muted}>
          Отмечайте экспонаты звёздочкой, они появятся здесь.
        </T>
      ) : (
        favs.map((e) => (
          <Pressable key={e.id} onPress={() => router.push(`/exhibit/${e.id}`)} style={st.line}>
            <T style={{ fontFamily: fonts.display, width: 48 }} color={colors.onAir}>
              {e.id}
            </T>
            <T v="bodyStrong" style={{ flex: 1 }}>
              {e.title}
            </T>
          </Pressable>
        ))
      )}

      <T v="label" style={{ marginTop: space.xxl }}>
        Пройденные экскурсии
      </T>
      {state.toursDone.length === 0 ? (
        <T v="small" color={colors.muted}>
          Пока ни одной. Самое время начать.
        </T>
      ) : (
        TOURS.filter((t) => state.toursDone.includes(t.id)).map((t) => (
          <Pressable key={t.id} onPress={() => router.push(`/tour/${t.id}`)} style={st.line}>
            <T v="bodyStrong" style={{ flex: 1 }}>
              {t.title}
            </T>
            <T v="caption" color={colors.muted}>
              {t.minutes} мин
            </T>
          </Pressable>
        ))
      )}
    </ScrollView>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={st.stat}>
      <T style={{ fontFamily: fonts.displayBlack, fontSize: 30 }} color={colors.ink}>
        {n}
      </T>
      <T v="caption" color={colors.muted}>
        {label}
      </T>
    </View>
  );
}

const st = StyleSheet.create({
  stats: { flexDirection: 'row', marginTop: space.l, borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.ink },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  cell: { width: '33.33%', padding: 6 },
  stamp: {
    aspectRatio: 1,
    borderRadius: 999,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  stampOn: { borderStyle: 'solid', borderWidth: 3, borderColor: colors.onAir, transform: [{ rotate: '-8deg' }], backgroundColor: colors.onAirSoft },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.line },
});
