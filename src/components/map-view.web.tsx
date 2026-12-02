import React, { useEffect, useMemo } from 'react';

import { mapHtml, MapPoint } from './map-html';

export type { MapPoint };

// В браузере карта живёт в iframe и сообщает о нажатиях через postMessage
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
  useEffect(() => {
    const h = (e: MessageEvent) => {
      try {
        const m = JSON.parse(e.data);
        if (m.type === 'pick') onPick(m.id);
      } catch {}
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, [onPick]);
  return React.createElement('iframe', {
    srcDoc: html,
    title: 'Карта музеев',
    style: { border: 0, width: '100%', height: '100%', flex: 1, background: dark ? '#111' : '#eee' },
  });
}
