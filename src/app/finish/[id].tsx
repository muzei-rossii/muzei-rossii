import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';

import { Btn, Screen, T } from '@/components/ui';
import { museumById } from '@/data/museums';
import { tourById } from '@/data/tours';
import { colors, fonts, space } from '@/theme';

export default function Finish() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const t = tourById(id);
  const m = t ? museumById(t.museumId) : undefined;
  const d = new Date();
  const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;

  return (
    <Screen title="Экскурсия завершена" back={false}>
      <View style={st.stamp}>
        <T style={{ fontFamily: fonts.displayBlack, fontSize: 20, textAlign: 'center' }} color={colors.onAir}>
          {m?.name ?? 'Музей'}
        </T>
        <T v="caption" color={colors.onAir} style={{ marginTop: 6 }}>
          {date}
        </T>
      </View>
      <T v="h1" style={{ textAlign: 'center', marginTop: space.xl }}>
        Штамп в паспорте!
      </T>
      <T color={colors.ink2} style={{ textAlign: 'center', marginTop: 8 }}>
        Вы прошли «{t?.title}». Проверьте, что запомнилось, в коротком тесте.
      </T>

      {t?.quizId ? <Btn title="Пройти тест" icon="help-circle" style={{ marginTop: space.xxl }} onPress={() => router.replace(`/quiz/${t.quizId}`)} /> : null}
      <Btn title="Открыть паспорт" kind="secondary" style={{ marginTop: space.m }} onPress={() => router.replace('/passport')} />
      <Btn title="К музеям рядом" kind="ghost" style={{ marginTop: space.m }} onPress={() => router.replace('/nearby')} />
    </Screen>
  );
}

const st = StyleSheet.create({
  stamp: {
    alignSelf: 'center',
    marginTop: space.xxl,
    width: 200,
    height: 200,
    borderRadius: 200,
    borderWidth: 5,
    borderColor: colors.onAir,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    transform: [{ rotate: '-9deg' }],
    backgroundColor: colors.onAirSoft,
  },
});
