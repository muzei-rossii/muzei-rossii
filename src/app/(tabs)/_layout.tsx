import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/tabs';
import React from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const icon =
  (on: IconName, off: IconName) =>
  ({ focused, color }: { focused: boolean; color: any }) => <Ionicons name={focused ? on : off} size={23} color={color} />;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.onAir,
        tabBarInactiveTintColor: colors.ink,
        tabBarStyle: {
          backgroundColor: colors.paper,
          borderTopColor: colors.ink,
          borderTopWidth: 2,
          height: 70 + insets.bottom,
          paddingTop: 8,
          paddingBottom: insets.bottom + 10,
        },
        tabBarLabelStyle: { fontFamily: fonts.bodySemi, fontSize: 11 },
      }}>
      <Tabs.Screen name="nearby" options={{ title: 'Рядом', tabBarIcon: icon('location', 'location-outline') }} />
      <Tabs.Screen name="tours" options={{ title: 'Экскурсии', tabBarIcon: icon('headset', 'headset-outline') }} />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Номер',
          tabBarIcon: ({ focused }) => (
            <View
              style={{
                width: 38,
                height: 38,
                marginTop: -22,
                marginBottom: 6,
                borderRadius: 4,
                backgroundColor: focused ? colors.onAir : colors.ink,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: '45deg' }],
              }}>
              <View style={{ transform: [{ rotate: '-45deg' }] }}>
                <Ionicons name="keypad" size={18} color={colors.paper} />
              </View>
            </View>
          ),
        }}
      />
      <Tabs.Screen name="passport" options={{ title: 'Паспорт', tabBarIcon: icon('ribbon', 'ribbon-outline') }} />
      <Tabs.Screen name="profile" options={{ title: 'Профиль', tabBarIcon: icon('person', 'person-outline') }} />
    </Tabs>
  );
}
