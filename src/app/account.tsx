import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';

import { Btn, Screen, T } from '@/components/ui';
import { useStore } from '@/lib/store';
import { colors, space } from '@/theme';

// Заготовка под вход. Аккаунты подключаются на следующем этапе (нужен сервер).
export default function Account() {
  const { state, set } = useStore();
  return (
    <Screen title="Аккаунт">
      <T v="h1" style={{ marginTop: space.xxl }}>
        Вход появится в следующей версии
      </T>
      <T color={colors.ink2} style={{ marginTop: space.m }}>
        Сейчас приложение работает в гостевом режиме: экскурсии, озвучка, тесты, галерея и паспорт музеев доступны полностью. Прогресс хранится на этом телефоне.
      </T>
      <T color={colors.ink2} style={{ marginTop: space.m }}>
        С аккаунтом можно будет перенести паспорт на другой телефон, сохранять избранное в облаке и записываться к живым гидам.
      </T>
      <View style={{ marginTop: space.xxl }}>
        <Btn
          title="Продолжить как гость"
          onPress={() => {
            if (!state.onboarded) set({ onboarded: true });
            router.replace('/nearby');
          }}
        />
      </View>
    </Screen>
  );
}
