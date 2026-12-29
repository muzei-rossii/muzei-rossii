import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Bookmark, House, LucideIcon, ScanQrCode, UserRound } from 'lucide-react-native';
import React from 'react';
import { Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MiniPlayer } from '@/components/mini-player';
import { T } from '@/components/ui';
import { useColors, useStore } from '@/lib/store';
import { radius } from '@/theme';

const ICONS: Record<string, { icon: LucideIcon; title: string }> = {
  home: { icon: House, title: 'Главная' },
  camera: { icon: ScanQrCode, title: 'Экспонат' },
  mine: { icon: Bookmark, title: 'Мои музеи' },
  profile: { icon: UserRound, title: 'Профиль' },
};

// Своё нижнее меню: мини-плеер сверху, под ним 4 пункта
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const compact = useWindowDimensions().width < 370;
  const {state:preferences}=useStore();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.bg, paddingBottom: Math.max(insets.bottom, 8) + (Platform.OS === 'web' ? 6 : 0) }}>
      <MiniPlayer />
      <View style={{ flexDirection: 'row', alignSelf: 'center', width: '94%', maxWidth: 620, backgroundColor: c.surface, borderRadius: 24, borderWidth: 1, borderColor: c.line, paddingVertical: 5, paddingHorizontal: 7 }}>
        {state.routes.map((route, i) => {
          const meta = ICONS[route.name];
          if (!meta) return null;
          const on = state.index === i;
          const Icon = meta.icon;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={route.name==='camera'?'Найти экспонат':meta.title}
              onPress={() => {
                if (!on) navigateToTab(route.key);
              }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 54, gap: 3 }}>
              <View style={{ width: 44, height: 30, borderRadius: 13, backgroundColor: on ? c.inverse : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={20} color={on ? c.onInverse : c.muted} strokeWidth={1.75} />
              </View>
              <T v="caption" color={on ? c.text : c.muted} style={{ fontSize: compact ? (preferences.largeText ? 10.5 : 11) : 12, textAlign:"center" }}>
                {compact&&route.name==='mine'?'Мои\nмузеи':meta.title}
              </T>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="camera" />
      <Tabs.Screen name="mine" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
