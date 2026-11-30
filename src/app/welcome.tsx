import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, OnAirDot, T } from '@/components/ui';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

const SLIDES = [
  {
    k: '01',
    title: 'Приложение само поймёт, где вы',
    text: 'По геолокации покажем ближайшие музеи. Придёте в музей, и экскурсия уже будет на экране.',
  },
  {
    k: '02',
    title: 'Экскурсия под вас',
    text: 'Для ребёнка, новичка, любителя или знатока. С кем пришли, сколько есть времени, что интересно.',
  },
  {
    k: '03',
    title: 'Номер, QR-код или галерея',
    text: 'Введите номер с таблички или наведите камеру на QR. Слушайте рассказ, проходите тесты, собирайте штампы.',
  },
];

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { set } = useStore();
  const [i, setI] = useState(0);
  const slide = SLIDES[i];

  const asGuest = () => {
    set({ onboarded: true });
    router.replace('/nearby');
  };

  return (
    <View style={[st.wrap, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 20 }]}>
      <View style={st.top}>
        <OnAirDot size={12} />
        <T v="label" color={colors.paper}>
          Москва · пилот
        </T>
      </View>

      <T color={colors.paper} style={st.logo}>
        Музеи{'\n'}России
      </T>
      <View style={st.redLine} />

      <Pressable style={{ flex: 1, marginTop: space.xxl }} onPress={() => setI((i + 1) % SLIDES.length)}>
        <T color={colors.onAir} style={{ fontFamily: fonts.displayBlack, fontSize: 18 }}>
          {slide.k}
        </T>
        <T v="h2" color={colors.paper} style={{ marginTop: 6 }}>
          {slide.title}
        </T>
        <T color="#C9C1B2" style={{ marginTop: 10 }}>
          {slide.text}
        </T>
        <View style={st.dots}>
          {SLIDES.map((_, n) => (
            <View key={n} style={[st.dot, n === i && { backgroundColor: colors.onAir, width: 26 }]} />
          ))}
        </View>
      </Pressable>

      <Btn title="Продолжить как гость" onPress={asGuest} />
      <Btn title="Войти в аккаунт" kind="light" style={{ marginTop: 12 }} onPress={() => router.push('/account')} />
      <T v="caption" color="#8F8778" style={{ textAlign: 'center', marginTop: 14 }}>
        В гостевом режиме всё работает. Прогресс сохраняется на этом телефоне.
      </T>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.ink, paddingHorizontal: space.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { fontFamily: fonts.displayBlack, fontSize: 54, lineHeight: 56, letterSpacing: -2, marginTop: 40 },
  redLine: { height: 6, width: 90, backgroundColor: colors.onAir, marginTop: 18 },
  dots: { flexDirection: 'row', gap: 6, marginTop: 22 },
  dot: { width: 8, height: 8, backgroundColor: '#4A443A' },
});
