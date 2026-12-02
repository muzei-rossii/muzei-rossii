import React, { useMemo } from 'react';
import { WebView } from 'react-native-webview';

import { mapHtml, MapPoint } from './map-html';

export type { MapPoint };

export function MapView({
  points,
  me,
  dark,
  accent,
  onPick,
}: {
  points: MapPoint[];
  me: { lat: number; lon: number } | null;
  dark: boolean;
  accent: string;
  onPick: (id: string | null) => void;
}) {
  const html = useMemo(() => mapHtml(points, me, dark, accent), [points, me, dark, accent]);
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html, baseUrl: 'https://openfreemap.org' }}
      style={{ flex: 1, backgroundColor: dark ? '#111111' : '#EEEEEE' }}
      onMessage={(e) => {
        try {
          const m = JSON.parse(e.nativeEvent.data);
          if (m.type === 'pick') onPick(m.id);
        } catch {}
      }}
    />
  );
}
