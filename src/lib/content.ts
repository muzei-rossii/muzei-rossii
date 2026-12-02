// Загрузка музеев. Приложение пустое: каталог и папки музеев лежат отдельно
// (сейчас на GitHub Pages, потом на своём сервере) и подгружаются из интернета.
//
// Порядок поиска данных:
// 1. Скачанный музей (работает без интернета).
// 2. Интернет. Ответ сохраняется в кэш.
// 3. Кэш (то, что человек уже открывал).
// 4. Встроенная копия (только пилотный музей, чтобы демо работало всегда).

import { Image } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { Catalog, Pack, Photo, SUPPORTED_FORMAT } from '@/data/types';

export const CONTENT_URL = 'https://muzei-rossii.github.io/muzei-rossii/content';
export const SITE_URL = 'https://muzei-rossii.github.io/muzei-rossii';

const BUNDLED_CATALOG: Catalog = require('../../content/catalog.json');
const BUNDLED_PACKS: Record<string, Pack> = {
  tv: require('../../content/museums/tv/pack.json'),
};

const isWeb = Platform.OS === 'web';

export type Source = 'offline' | 'network' | 'cache' | 'bundled';

/* ---------- Сеть ---------- */

async function fetchJson<T>(url: string, timeoutMs = 6000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${url}?t=${Math.floor(Date.now() / 60000)}`, { signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- Кэш: файлы на телефоне, localStorage в браузере ---------- */

function cacheDir() {
  const d = new Directory(Paths.cache, 'content');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}

async function cacheRead<T>(name: string): Promise<T | null> {
  try {
    if (isWeb) {
      const raw = globalThis.localStorage?.getItem(`content/${name}`);
      return raw ? (JSON.parse(raw) as T) : null;
    }
    const f = new File(cacheDir(), name);
    return f.exists ? (JSON.parse(await f.text()) as T) : null;
  } catch {
    return null;
  }
}

function cacheWrite(name: string, data: unknown) {
  try {
    const raw = JSON.stringify(data);
    if (isWeb) {
      globalThis.localStorage?.setItem(`content/${name}`, raw);
      return;
    }
    const f = new File(cacheDir(), name);
    if (f.exists) f.delete();
    f.create();
    f.write(raw);
  } catch {
    // кэш не главное: без него просто будет загрузка из интернета
  }
}

/* ---------- Каталог ---------- */

export async function loadCatalog(): Promise<{ data: Catalog; source: Source }> {
  try {
    const data = await fetchJson<Catalog>(`${CONTENT_URL}/catalog.json`);
    if (data.formatVersion > SUPPORTED_FORMAT) throw new Error('format');
    cacheWrite('catalog.json', data);
    return { data, source: 'network' };
  } catch {
    const cached = await cacheRead<Catalog>('catalog.json');
    if (cached) return { data: cached, source: 'cache' };
    return { data: BUNDLED_CATALOG, source: 'bundled' };
  }
}

/* ---------- Папка музея ---------- */

function museumDir(id: string) {
  return new Directory(Paths.document, 'museums', id);
}

export function isDownloaded(id: string) {
  if (isWeb) return false;
  try {
    return new File(museumDir(id), 'pack.json').exists;
  } catch {
    return false;
  }
}

export async function loadPack(id: string): Promise<{ data: Pack; source: Source } | null> {
  if (isDownloaded(id)) {
    try {
      const data = JSON.parse(await new File(museumDir(id), 'pack.json').text()) as Pack;
      return { data, source: 'offline' };
    } catch {}
  }
  try {
    const data = await fetchJson<Pack>(`${CONTENT_URL}/museums/${id}/pack.json`);
    if (data.formatVersion > SUPPORTED_FORMAT) throw new Error('format');
    cacheWrite(`pack-${id}.json`, data);
    return { data, source: 'network' };
  } catch {
    const cached = await cacheRead<Pack>(`pack-${id}.json`);
    if (cached) return { data: cached, source: 'cache' };
    if (BUNDLED_PACKS[id]) return { data: BUNDLED_PACKS[id], source: 'bundled' };
    return null;
  }
}

// Адрес фото: из интернета или из скачанной папки
export function photoUri(museumId: string, p?: Photo) {
  if (!p) return undefined;
  if (/^(https?|file|content):/.test(p.src)) return p.src;
  return `${CONTENT_URL}/museums/${museumId}/${p.src}`;
}

// Подгрузить фото заранее, например следующие остановки экскурсии
export function prefetchPhotos(museumId: string, photos: (Photo | undefined)[]) {
  const urls = photos.map((p) => photoUri(museumId, p)).filter((u): u is string => !!u && u.startsWith('http'));
  if (urls.length) Image.prefetch(urls).catch(() => {});
}

/* ---------- Скачивание для офлайна ---------- */

export async function downloadPack(id: string, onProgress?: (done: number, total: number) => void) {
  if (isWeb) throw new Error('В браузере музей скачать нельзя, это работает в приложении для Android.');
  const pack = await fetchJson<Pack>(`${CONTENT_URL}/museums/${id}/pack.json`, 15000);
  const dir = museumDir(id);
  if (dir.exists) dir.delete();
  dir.create({ intermediates: true });
  const media = new Directory(dir, 'media');
  media.create();

  // Все файлы, которые нужны музею: фото экспонатов, обложки, аудио
  const jobs: { get: () => string | undefined; put: (uri: string) => void }[] = [];
  const addPhoto = (p?: Photo) => p && jobs.push({ get: () => photoUri(id, p), put: (u) => (p.src = u) });
  addPhoto(pack.museum.cover);
  pack.exhibits.forEach((e) => {
    e.photos.forEach(addPhoto);
    Object.entries(e.audio ?? {}).forEach(([lvl, src]) => {
      if (src)
        jobs.push({
          get: () => (/^https?:/.test(src) ? src : `${CONTENT_URL}/museums/${id}/${src}`),
          put: (u) => ((e.audio as Record<string, string>)[lvl] = u),
        });
    });
  });
  pack.exhibitions.forEach((x) => addPhoto(x.cover));

  let bytes = 0;
  for (let i = 0; i < jobs.length; i++) {
    onProgress?.(i, jobs.length);
    const url = jobs[i].get();
    if (!url) continue;
    const file = await File.downloadFileAsync(url, media, { idempotent: true });
    bytes += file.size ?? 0;
    jobs[i].put(file.uri);
  }
  const packFile = new File(dir, 'pack.json');
  packFile.create();
  const raw = JSON.stringify(pack);
  packFile.write(raw);
  bytes += raw.length;
  onProgress?.(jobs.length, jobs.length);
  return { version: pack.version, bytes };
}

export function removePack(id: string) {
  if (isWeb) return;
  const dir = museumDir(id);
  if (dir.exists) dir.delete();
}

export function formatBytes(b?: number) {
  if (!b) return '';
  if (b < 1024 * 1024) return `${Math.max(0.1, b / 1024 / 1024).toFixed(1).replace('.', ',')} МБ`;
  return `${Math.round(b / 1024 / 1024)} МБ`;
}

/* ---------- Хуки для экранов ---------- */

let catalogMemo: { data: Catalog; source: Source } | null = null;
let catalogPromise: Promise<{ data: Catalog; source: Source }> | null = null;

export function useCatalog() {
  const [res, setRes] = useState(catalogMemo);
  const reload = useCallback(() => {
    catalogPromise = loadCatalog();
    catalogPromise.then((r) => {
      catalogMemo = r;
      setRes(r);
    });
  }, []);
  useEffect(() => {
    if (catalogMemo) return;
    if (!catalogPromise) catalogPromise = loadCatalog();
    catalogPromise.then((r) => {
      catalogMemo = r;
      setRes(r);
    });
  }, []);
  return { catalog: res?.data ?? null, source: res?.source, reload };
}

const packMemo: Record<string, { data: Pack; source: Source } | null> = {};

export function usePack(id?: string) {
  const [res, setRes] = useState(id ? packMemo[id] : undefined);
  const [loading, setLoading] = useState(!res);
  const reload = useCallback(() => {
    if (!id) return;
    setLoading(true);
    loadPack(id).then((r) => {
      packMemo[id] = r;
      setRes(r);
      setLoading(false);
    });
  }, [id]);
  useEffect(() => {
    if (!id) return;
    if (packMemo[id] !== undefined) {
      setRes(packMemo[id]);
      setLoading(false);
      return;
    }
    reload();
  }, [id, reload]);
  return { pack: res?.data ?? null, source: res?.source, loading, reload };
}

export function forgetPack(id: string) {
  delete packMemo[id];
}
