import { router } from 'expo-router';
import { Pause, Play, X } from 'lucide-react-native';
import React from 'react';
import { Pressable, View } from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';

import { usePlayer } from '@/lib/player';
import { useColors } from '@/lib/store';
import { radius } from '@/theme';

import { T } from './ui';

// Строка с рассказом над нижним меню, как в музыкальных приложениях.
// Видна на всех экранах, пока что-то играет или стоит на паузе.
export function MiniPlayer({ floating = true }: { floating?: boolean }) {
  const c = useColors();
  const { track, playing, progress, toggle, close } = usePlayer();
  if (!track) return null;
  return (
    <View
      style={{
        marginHorizontal: floating ? 8 : 0,
        marginBottom: 8,
        height: 60,
        borderRadius: radius.l,
        overflow: 'hidden',
        backgroundColor: c.surface2,
      }}>
      <View style={{ height: 2, backgroundColor: c.line }}>
        <View style={{ width: `${Math.round(progress * 100)}%`, height: 2, backgroundColor: c.text }} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Открыть: ${track.title}`} onPress={() => router.push(track.route as never)} style={{ flex: 1, minWidth: 0 }}>
          <T v="h3" style={{ fontSize: 15 }} numberOfLines={1}>
            {track.title}
          </T>
          <T v="caption" color={c.muted} style={{ fontFamily: 'Onest_500Medium', marginTop: 1 }} numberOfLines={1}>
            {track.subtitle}
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Пауза' : 'Продолжить рассказ'} onPress={toggle} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          {playing ? <Pause size={22} color={c.text} fill={c.text} /> : <Play size={22} color={c.text} fill={c.text} />}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Закрыть плеер" onPress={close} style={{ width: 44, height: 48, alignItems: 'center', justifyContent: 'center' }}>
          <X size={18} color={c.muted} />
        </Pressable>
      </View>
    </View>
  );
}

// Для экранов без нижнего меню: плеер прижат к низу экрана
export function MiniPlayerDock() {
  const { track } = usePlayer();
  const insets=useSafeAreaInsets();
  if (!track) return null;
  return (
    <View style={{paddingBottom:insets.bottom,maxWidth:900,width:'100%',alignSelf:'center'}}>
      <MiniPlayer />
    </View>
  );
}
