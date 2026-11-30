import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, Chip, T } from '@/components/ui';
import { LEVELS } from '@/data/types';
import { useSpeech } from '@/lib/speech';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

export default function Profile() {
  const insets = useSafeAreaInsets();
  const { state, set, reset } = useStore();
  const { speak } = useSpeech(state.speechRate);
  const [asked, setAsked] = useState(false);

  const confirmReset = () => {
    if (Platform.OS === 'web') {
      if (asked) {
        reset();
        setAsked(false);
      } else setAsked(true);
      return;
    }
    Alert.alert('Сбросить прогресс?', 'Штампы, тесты и избранное на этом телефоне будут удалены.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сбросить', style: 'destructive', onPress: reset },
    ]);
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingTop: insets.top + 18, paddingHorizontal: space.xl, paddingBottom: 40 }}>
      <T v="label">Гостевой режим</T>
      <T v="h1" style={{ marginTop: 4 }}>
        Профиль
      </T>

      <Pressable onPress={() => router.push('/account')} style={st.account}>
        <View style={st.avatar}>
          <Ionicons name="person" size={26} color={colors.paper} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="h3">Войти в аккаунт</T>
          <T v="small" color={colors.muted}>
            Перенос паспорта и избранного на другие устройства
          </T>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.ink} />
      </Pressable>

      <T v="label" style={{ marginTop: space.xxl }}>
        Уровень рассказа по умолчанию
      </T>
      <View style={st.wrap}>
        {LEVELS.map((l) => (
          <Chip key={l.id} label={l.title} on={state.level === l.id} onPress={() => set({ level: l.id })} />
        ))}
      </View>

      <T v="label" style={{ marginTop: space.xxl }}>
        Размер текста
      </T>
      <View style={st.wrap}>
        {[
          { k: 1, t: 'Обычный' },
          { k: 1.15, t: 'Крупный' },
          { k: 1.3, t: 'Очень крупный' },
        ].map((o) => (
          <Chip key={o.k} label={o.t} on={state.textScale === o.k} onPress={() => set({ textScale: o.k })} />
        ))}
      </View>
      <T scalable color={colors.ink2} style={{ marginTop: 10 }}>
        Так будет выглядеть рассказ об экспонате.
      </T>

      <T v="label" style={{ marginTop: space.xxl }}>
        Скорость озвучки
      </T>
      <View style={st.wrap}>
        {[
          { k: 0.85, t: 'Медленно' },
          { k: 1, t: 'Обычно' },
          { k: 1.2, t: 'Быстро' },
        ].map((o) => (
          <Chip key={o.k} label={o.t} on={state.speechRate === o.k} onPress={() => set({ speechRate: o.k })} />
        ))}
      </View>
      <Btn
        title="Проверить голос"
        kind="ghost"
        small
        icon="volume-high"
        style={{ marginTop: 10, alignSelf: 'flex-start' }}
        onPress={() => speak('Добро пожаловать в Музей телевидения.')}
      />

      <T v="label" style={{ marginTop: space.xxl }}>
        Данные
      </T>
      <Btn title={asked ? 'Нажмите ещё раз для сброса' : 'Сбросить прогресс'} kind="ghost" small icon="trash-outline" style={{ alignSelf: 'flex-start' }} onPress={confirmReset} />

      <View style={st.about}>
        <T v="bodyStrong">О проекте</T>
        <T v="small" color={colors.ink2} style={{ marginTop: 6 }}>
          «Музеи России» объединяет музеи в одном путеводителе: геолокация, экскурсии под уровень посетителя, озвучка, тесты и паспорт музеев. Пилот: Музей телевидения, Останкино, АСК-3.
        </T>
        <T v="caption" color={colors.muted} style={{ marginTop: 10 }}>
          Версия {Constants.expoConfig?.version ?? '0.1.0'} · пилотная сборка
        </T>
      </View>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  account: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: space.l, padding: space.l, borderWidth: 2, borderColor: colors.ink, backgroundColor: colors.card },
  avatar: { width: 48, height: 48, backgroundColor: colors.onAir, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  about: { marginTop: space.xxl, padding: space.l, backgroundColor: colors.tealSoft },
});
