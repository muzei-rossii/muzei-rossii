import { Tabs, type BottomTabBarProps } from 'expo-router/tabs';
import { Bookmark, House, LucideIcon, ScanQrCode, User } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MiniPlayer } from '@/components/mini-player';
import { T } from '@/components/ui';
import { useColors, useStore } from '@/lib/store';
import { radius } from '@/theme';

const ICONS: Record<string, { icon: LucideIcon; title: string }> = {
  home: { icon: House, title: 'Главная' },
  camera: { icon: ScanQrCode, title: 'Камера' },
  mine: { icon: Bookmark, title: 'Мои' },
  profile: { icon: User, title: 'Профиль' },
};

// Своё нижнее меню: мини-плеер сверху, под ним 4 пункта
function TabBar({ state, navigateToTab }: BottomTabBarProps) {
  const c = useColors();
  const { state: preferences } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: c.bg }}>
      <MiniPlayer />
      <View style={{ flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line, paddingTop: 10, paddingBottom: insets.bottom + 10, backgroundColor: c.surface }}>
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
              accessibilityLabel={meta.title}
              onPress={() => {
                if (!on) navigateToTab(route.key);
              }}
              style={{ flex: 1, alignItems: 'center', gap: 5, minHeight: 55 }}>
              <View style={{ width: 56, height: 34, borderRadius: radius.pill, backgroundColor: on ? c.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={24} color={on ? c.onAccent : c.muted} strokeWidth={1.75} />
              </View>
              <T v="caption" color={on ? c.text : c.muted} style={{ fontSize: preferences.largeText ? 16 : 14, lineHeight: preferences.largeText ? 21 : 18 }}>
                {meta.title}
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
