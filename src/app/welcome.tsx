import {Edition,Artifact} from '@/components/edition';
import { TopScroll } from '@/components/top-scroll';
import { router } from 'expo-router';
import { Headphones, Landmark, LucideIcon, ScanQrCode, WifiOff } from 'lucide-react-native';
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BrandMark } from '@/components/brand';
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
    router.push('/city?first=1');
  };

  // Без фото музея: экран не ждёт картинок и одинаково выглядит для любого города
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 24 }}>
      <TopScroll style={{ flex: 1 }} contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, maxWidth:720, width:'100%', alignSelf:'center', justifyContent: 'center' }} showsVerticalScrollIndicator={false}>
        <Edition title="Музеи России" kind="thread" detail="Ваш маршрут начинается здесь"/>

        <T v="body" color={c.text2} style={{ marginTop: 12, fontSize: 17, lineHeight: 26 }}>
          Выберите экскурсию или соберите свой маршрут по экспонатам. Регистрация не нужна.
        </T>
        <View style={{ marginTop: 28, gap: 18 }}>
          <Feature icon={Headphones} title="Аудиогид по экспозиции" sub="Коротко, подробно или для детей" />
          <Feature icon={ScanQrCode} title="Номер или QR-код" sub="Откройте карточку и включите рассказ" />
          <Feature icon={WifiOff} title="Работает без интернета" sub="Музей можно скачать заранее" />
        </View>
      </TopScroll>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 24,maxWidth:720,width:'100%',alignSelf:'center' }}>
        <View style={{ gap: 10 }}>
          <Btn title="Показать музеи рядом" sub="спросим доступ к геолокации" onPress={nearby} loading={busy} />
          <Btn title="Демо без регистрации" kind="dark" onPress={()=>router.push('/demo')} />
          <Btn title="Выбрать город" kind="dark" onPress={manual} />
          <Pressable onPress={() => {set({onboarded:true,useLocation:false});router.replace('/home');}} style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <T v="strong" color={c.muted} style={{ fontSize: 15 }}>
              Продолжить без геолокации
            </T>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Feature({ icon: Icon, title, sub }: { icon: LucideIcon; title: string; sub: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
      <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={22} color={c.text} strokeWidth={1.75} />
      </View>
      <View style={{ flex: 1 }}>
        <T v="strong">{title}</T>
        <T v="small" color={c.muted} style={{ marginTop: 2 }}>
          {sub}
        </T>
      </View>
    </View>
  );
}
