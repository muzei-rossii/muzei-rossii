import { router } from 'expo-router';
import { Landmark } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, T } from '@/components/ui';
import { locate } from '@/lib/geo';
import { useColors, useStore } from '@/lib/store';

// Первый запуск: один раз, дальше приложение открывается на главной
export default function Welcome() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { set } = useStore();
  const [busy, setBusy] = useState(false);

  const nearby = async () => {
    setBusy(true);
    const ok = await locate(true);
    set({ onboarded: true, useLocation: ok });
    setBusy(false);
    router.replace('/home');
  };

  const manual = () => {
    set({ onboarded: true, useLocation: false });
    router.replace('/museums');
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ flex: 1, backgroundColor: c.photo, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 88, height: 88, borderRadius: 24, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
          <Landmark size={48} color="#FFFFFF" strokeWidth={1.75} />
        </View>
      </View>
      <View style={{ paddingHorizontal: 20, paddingTop: 28, paddingBottom: insets.bottom + 24 }}>
        <T v="title">Музеи России</T>
        <T v="body" color={c.text2} style={{ marginTop: 12, fontSize: 17, lineHeight: 26 }}>
          Экскурсии по музеям в телефоне. Бесплатно, без регистрации, работают даже без интернета.
        </T>
        <View style={{ gap: 10, marginTop: 24 }}>
          <Btn title="Показать музеи рядом" sub="спросим доступ к геолокации" onPress={nearby} loading={busy} />
          <Btn title="Выбрать город самому" kind="dark" onPress={manual} />
          <Pressable onPress={() => router.push('/profile')} style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <T v="strong" color={c.muted} style={{ fontSize: 15 }}>
              Войти в аккаунт
            </T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}
