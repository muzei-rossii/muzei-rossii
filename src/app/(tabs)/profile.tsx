import Constants from 'expo-constants';
import { User } from 'lucide-react-native';
import React from 'react';
import { Alert, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppUpdate } from '@/components/app-update';
import { List, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { Level, LEVELS } from '@/data/types';
import { CONTENT_URL, useCatalog } from '@/lib/content';
import { locate } from '@/lib/geo';
import { usePlayer } from '@/lib/player';
import { State, useColors, useStore } from '@/lib/store';

export default function Profile() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { state, set } = useStore();
  const { source } = useCatalog();
  const player = usePlayer();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top + 12, paddingHorizontal: 20, paddingBottom: 32 }}>
      <T v="title">Профиль</T>
      <List style={{ marginTop: 10, borderTopWidth: 0 }}>
        <Row
          icon={User}
          title="Войти в аккаунт"
          sub="Не обязательно. Всё работает без входа"
          onPress={() => Alert.alert('Скоро', 'Вход понадобится только чтобы перенести избранное и паспорт на другой телефон. Сейчас всё хранится на этом телефоне.')}
          last
        />
      </List>

      <Section title="Рассказ" />
      <Segmented<Level> items={LEVELS} value={state.level} onChange={(level) => set({ level })} />

      <Section title="Тема" />
      <Segmented<State['theme']>
        items={[
          { id: 'dark', title: 'Тёмная' },
          { id: 'light', title: 'Светлая' },
          { id: 'system', title: 'Как в телефоне' },
        ]}
        value={state.theme}
        onChange={(theme) => set({ theme })}
      />

      <Section title="Скорость голоса" />
      <Segmented
        items={[
          { id: '0.75', title: '0,75×' },
          { id: '1', title: '1×' },
          { id: '1.25', title: '1,25×' },
          { id: '1.5', title: '1,5×' },
          { id: '2', title: '2×' },
        ]}
        value={String(player.rate)}
        onChange={(r) => player.setRate(Number(r))}
      />

      <View style={{ marginTop: 14 }}>
        <Toggle title="Крупный текст" value={state.largeText} onChange={(largeText) => set({ largeText })} />
        <Toggle title="Скачивать только по Wi-Fi" value={state.wifiOnly} onChange={(wifiOnly) => set({ wifiOnly })} />
        <Toggle title="Искать музеи рядом" value={state.useLocation} onChange={async (on) => set({ useLocation: on ? await locate(true) : false })} />
      </View>

      <AppUpdate />

      <T v="small" color={c.muted} style={{ marginTop: 24 }}>
        Музеи России · версия {Constants.expoConfig?.version ?? '0.2.0'}
        {'\n'}Данные: {source === 'network' ? 'из интернета' : source === 'cache' ? 'сохранённые на телефоне' : 'встроенные в приложение'}
        {'\n'}
        {CONTENT_URL.replace('https://', '')}
      </T>
    </ScrollView>
  );
}
