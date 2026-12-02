import { router } from 'expo-router';
import { ChevronLeft, ChevronRight, List as ListIcon } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MapView } from '@/components/map-view';
import { goBack, IconBtn, T, Thumb } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance } from '@/lib/geo';
import { audioguides } from '@/lib/museum';
import { useColors, useIsDark, useStore } from '@/lib/store';
import { radius } from '@/theme';

export default function MapScreen() {
  const c = useColors();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const { catalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const [picked, setPicked] = useState<string | null>(null);

  const museums = useMemo(() => (catalog ? withDistance(catalog.museums, geo) : []), [catalog, geo]);
  const points = useMemo(() => museums.map((m) => ({ id: m.id, name: m.name, lat: m.lat, lon: m.lon, on: m.connected })), [museums]);
  const me = useMemo(() => (geo.status === 'ok' ? { lat: geo.lat, lon: geo.lon } : null), [geo]);
  const sel = museums.find((m) => m.id === picked) ?? (me ? museums.find((m) => m.connected) : undefined);
  const onPick = useCallback((id: string | null) => setPicked(id), []);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {catalog && <MapView points={points} me={me} dark={dark} accent={c.accent} onPick={onPick} />}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }} pointerEvents="box-none">
        <IconBtn icon={ChevronLeft} label="Назад" overlay onPress={goBack} />
        <IconBtn icon={ListIcon} label="Списком" overlay onPress={() => router.replace('/museums')} />
      </View>
      {sel && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/museum/${sel.id}`)}
          style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 16, padding: 14, borderRadius: radius.xl - 4, backgroundColor: c.bg, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Thumb museumId={sel.id} size={60} />
          <View style={{ flex: 1 }}>
            <T v="h3">{sel.name}</T>
            <T v="small" color={c.muted} style={{ marginTop: 3 }}>
              {[sel.district, sel.dist != null ? formatDistance(sel.dist) : null, sel.connected ? audioguides(sel.tours ?? 1) : 'гид скоро'].filter(Boolean).join(' · ')}
            </T>
          </View>
          <ChevronRight size={20} color={c.muted} />
        </Pressable>
      )}
    </View>
  );
}
