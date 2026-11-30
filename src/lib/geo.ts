import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

export type GeoState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error'; message: string }
  | { status: 'ok'; lat: number; lon: number; accuracy: number | null };

// Расстояние по поверхности Земли, метры
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function formatDistance(m: number) {
  if (m < 1000) return `${Math.round(m / 10) * 10} м`;
  if (m < 10000) return `${(m / 1000).toFixed(1).replace('.', ',')} км`;
  return `${Math.round(m / 1000)} км`;
}

// Радиус, в котором считаем, что человек уже в музее
export const INSIDE_RADIUS_M = 350;

export function useGeo(auto = true) {
  const [geo, setGeo] = useState<GeoState>({ status: 'idle' });

  const locate = useCallback(async () => {
    setGeo({ status: 'loading' });
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setGeo({ status: 'denied' });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setGeo({
        status: 'ok',
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        accuracy: pos.coords.accuracy ?? null,
      });
    } catch (e: any) {
      setGeo({ status: 'error', message: e?.message ?? 'Не удалось определить место' });
    }
  }, []);

  useEffect(() => {
    if (auto) locate();
  }, [auto, locate]);

  return { geo, locate };
}

// Открыть маршрут в Яндекс Картах (в приложении, если стоит, иначе в браузере)
export function openRoute(lat: number, lon: number) {
  const web = `https://yandex.ru/maps/?rtext=~${lat},${lon}&rtt=mt`;
  if (Platform.OS === 'web') {
    Linking.openURL(web);
    return;
  }
  const app = `yandexmaps://maps.yandex.ru/?rtext=~${lat},${lon}&rtt=mt`;
  Linking.openURL(app).catch(() => Linking.openURL(web));
}
