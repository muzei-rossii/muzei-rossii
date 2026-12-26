import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';
import { Linking, Platform } from 'react-native';

import { CatalogMuseum } from '@/data/types';

export type GeoState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'denied' }
  | { status: 'error' }
  | { status: 'ok'; lat: number; lon: number; accuracy: number | null };

// Расстояние по поверхности Земли, метры
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function formatDistance(m: number) {
  if (m < 1000) return `${Math.max(10, Math.round(m / 10) * 10)} м`;
  if (m < 10000) return `${(m / 1000).toFixed(1).replace('.', ',')} км`;
  return `${Math.round(m / 1000)} км`;
}

// GPS внутри зданий ошибается, поэтому радиус с запасом и только как подсказка:
// «Похоже, вы в музее». Точно определяет QR-код на входе или номер с таблички.
export const NEAR_RADIUS_M = 350;

// Одна геопозиция на всё приложение, чтобы не спрашивать GPS на каждом экране
let lastSuccessfulAt=0;
let locating=false;
let last: GeoState = { status: 'idle' };
const listeners = new Set<(g: GeoState) => void>();
function publish(g: GeoState) {
  last = g;
  listeners.forEach((l) => l(g));
}

export function forgetLocation(){lastSuccessfulAt=0;publish({status:"idle"});}

export async function locate(ask: boolean) {
  if(locating)return false;
  locating=true;
  if(last.status!=='ok')publish({ status: 'loading' });
  try {
    const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      publish({ status: 'denied' });
      return false;
    }
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    lastSuccessfulAt=Date.now();
    publish({ status: 'ok', lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy ?? null });
    return true;
  } catch {
    if(last.status!=='ok')publish({ status: 'error' });
    return false;
  } finally {locating=false;}
}

export async function refreshLocation(){
  if(locating||last.status==='loading'||last.status==='denied'||(last.status==='ok'&&Date.now()-lastSuccessfulAt<60000))return;
  await locate(false);
}

export function useGeo(enabled: boolean) {
  const [geo, setGeo] = useState<GeoState>(last);
  useEffect(() => {
    listeners.add(setGeo);
    if (enabled && last.status === 'idle') void refreshLocation();
    return () => {
      listeners.delete(setGeo);
    };
  }, [enabled]);
  const ask = useCallback(() => locate(true), []);
  return { geo: enabled ? geo : ({ status: 'idle' } as GeoState), ask };
}

export function withDistance(museums: CatalogMuseum[], geo: GeoState) {
  return museums
    .map((m) => ({ ...m, dist: geo.status === 'ok' ? distanceM(geo.lat, geo.lon, m.lat, m.lon) : undefined }))
    .sort((a, b) => {
      if (a.dist != null && b.dist != null) return a.dist - b.dist;
      if (a.connected !== b.connected) return a.connected ? -1 : 1;
      return a.name.localeCompare(b.name, 'ru');
    });
}

// Маршрут в Яндекс Картах (в приложении, если стоит, иначе в браузере)
export function openRoute(lat: number, lon: number) {
  const web = `https://yandex.ru/maps/?rtext=~${lat},${lon}&rtt=mt`;
  if (Platform.OS === 'web') {
    Linking.openURL(web);
    return;
  }
  Linking.openURL(`yandexmaps://maps.yandex.ru/?rtext=~${lat},${lon}&rtt=mt`).catch(() => Linking.openURL(web));
}
