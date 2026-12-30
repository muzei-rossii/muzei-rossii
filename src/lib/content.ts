import { pagesBase, storagePrefix } from './web-base';
// Загрузка музеев. Приложение пустое: каталог и папки музеев лежат отдельно
// (сейчас на GitHub Pages, потом на своём сервере) и подгружаются из интернета.
//
// Порядок поиска данных:
// 1. Скачанный музей (работает без интернета).
// 2. Интернет. Ответ сохраняется в кэш.
// 3. Кэш (то, что человек уже открывал).
// 4. Встроенная копия (только пилотный музей, чтобы демо работало всегда).

import Constants from 'expo-constants';
import { Image } from 'expo-image';
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Catalog, Pack, Photo } from '@/data/types';

import { isCatalog, isPack } from '@/data/validate';

const webHost = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : '';
const webOrigin = webHost ? webHost + pagesBase : '';
const officialVisitorHosts=['https://muzei-rossii.github.io','https://muzei-rossii.gitverse.site'];
const backendOrigin='https://ros-muzei.ru';
// Native and official static distribution use the live public API; local QA stays isolated.
const defaultSite=(!webOrigin||officialVisitorHosts.includes(webHost))?backendOrigin:webOrigin;
export const SITE_URL = String(Constants.expoConfig?.extra?.siteUrl || defaultSite).replace(/\/$/, '');
export const CONTENT_URL = String(Constants.expoConfig?.extra?.contentUrl || SITE_URL+'/content').replace(/\/$/, '');

const BUNDLED_CATALOG: Catalog = require('../../content/catalog.json');
const BUNDLED_PACKS: Record<string, Pack> = {
  tv: require('../../content/museums/tv/pack.json'),
};

const isWeb = Platform.OS === 'web';

export type Source = 'offline' | 'network' | 'cache' | 'bundled';

/* ---------- Сеть ---------- */

async function fetchJson<T>(url: string, timeoutMs = 6000): Promise<T> {
  if(!CONTENT_URL) throw new Error('Автономные музейные данные');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${url}?t=${Math.floor(Date.now() / 60000)}`, { signal: ctrl.signal, redirect:'error', credentials: 'omit' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw=await res.text();
    if(raw.length>2_000_000)throw new Error('Слишком большой музейный файл');
    return JSON.parse(raw) as T;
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
      const raw = globalThis.localStorage?.getItem(`${storagePrefix}/content/${name}`);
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
      globalThis.localStorage?.setItem(`${storagePrefix}/content/${name}`, raw);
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
    if (!isCatalog(data)) throw new Error('Некорректный каталог');
    cacheWrite('catalog.json', data);
    return { data, source: 'network' };
  } catch {
    const cached = await cacheRead<Catalog>('catalog.json');
    if (isCatalog(cached)) return { data: cached, source: 'cache' };
    return { data: BUNDLED_CATALOG, source: 'bundled' };
  }
}

/* ---------- Папка музея ---------- */

function museumDir(id: string) {
  return new Directory(Paths.document, 'museums', id);
}

// Каждое скачивание пишет в новую папку. Маркер готовности — валидный pack.json.
function packDirs(id: string): Directory[] {
  try {
    const root = museumDir(id);
    if (!root.exists) return [];
    const versions = root.list().filter((d): d is Directory => d instanceof Directory && /^download-\d+-[a-z0-9]+$/.test(d.name));
    return [...versions.sort((a, b) => b.name.localeCompare(a.name)), root];
  } catch {
    return [];
  }
}

export function isDownloaded(id: string) {
  if (isWeb) {try{return isPack(JSON.parse(globalThis.localStorage?.getItem(`${storagePrefix}/download/${id}`)??'null'),id);}catch{return false;}}
  return packDirs(id).some((d) => new File(d, 'pack.json').exists);
}

async function readDownloaded(id: string): Promise<Pack | null> {
  if (isWeb) {try {const data=JSON.parse(globalThis.localStorage?.getItem(`${storagePrefix}/download/${id}`)??'null'); return isPack(data,id)?data:null;}catch{return null;}}
  for (const dir of packDirs(id)) {
    try {
      const file = new File(dir, 'pack.json');
      if (!file.exists) continue;
      const data: unknown = JSON.parse(await file.text());
      if (isPack(data, id, true)) return data;
    } catch {}
  }
  return null;
}

export async function loadPack(id: string): Promise<{ data: Pack; source: Source } | null> {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(id) || ['constructor', 'prototype', '__proto__'].includes(id)) return null;
  const downloaded = await readDownloaded(id);
  if (downloaded) return { data: downloaded, source: 'offline' };
  try {
    const data = await fetchJson<Pack>(`${CONTENT_URL}/museums/${id}/pack.json`);
    if (!isPack(data, id)) throw new Error('Некорректные данные музея');
    cacheWrite(`pack-${id}.json`, data);
    return { data, source: 'network' };
  } catch {
    const cached = await cacheRead<Pack>(`pack-${id}.json`);
    if (isPack(cached, id)) return { data: cached, source: 'cache' };
    if (Object.prototype.hasOwnProperty.call(BUNDLED_PACKS, id)) return { data: BUNDLED_PACKS[id], source: 'bundled' };
    return null;
  }
}

// Адрес фото: из интернета или из скачанной папки
export function photoUri(museumId: string, p?: Photo) {
  if (!p) return undefined;
  if (/^(https|file|content):/.test(p.src)) return p.src;
  return CONTENT_URL?`${CONTENT_URL}/museums/${museumId}/${p.src}`:undefined;
}

// Подгрузить фото заранее, например следующие остановки экскурсии
export function prefetchPhotos(museumId: string, photos: (Photo | undefined)[]) {
  const urls = photos.map((p) => photoUri(museumId, p)).filter((u): u is string => !!u && u.startsWith('http'));
  if (urls.length) Image.prefetch(urls).catch(() => {});
}

/* ---------- Скачивание для офлайна ---------- */

const downloading = new Set<string>();

export async function downloadPack(id: string, onProgress?: (done: number, total: number) => void, minVersion?: number) {

  if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(id)||['constructor','prototype','__proto__'].includes(id)) throw new Error('Неизвестный музей');
  if (downloading.has(id)) throw new Error('Музей уже скачивается');
  downloading.add(id);
  let dir: Directory | undefined;
  try {
    const pack = await fetchJson<Pack>(`${CONTENT_URL}/museums/${id}/pack.json`, 15000).catch(()=>Object.prototype.hasOwnProperty.call(BUNDLED_PACKS,id)?JSON.parse(JSON.stringify(BUNDLED_PACKS[id])) as Pack:undefined);
    if (!isPack(pack, id)) throw new Error('Некорректные данные музея');
    if (minVersion && pack.version < minVersion) throw new Error('Новая версия ещё не опубликована. Попробуйте позже.');
    if(isWeb){
      const raw=JSON.stringify(pack);
      // Web downloads preserve texts, not remote audio/photos.
      globalThis.localStorage.setItem(`${storagePrefix}/download/${id}`,raw);
      onProgress?.(1,1);return {version:pack.version,bytes:new TextEncoder().encode(raw).length};
    }
    const root = museumDir(id);
    root.create({ intermediates: true, idempotent: true });
    dir = new Directory(root, `download-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);
    dir.create();
    const media = new Directory(dir, 'media');
    media.create();

    const jobs: { get: () => string | undefined; put: (uri: string) => void }[] = [];
    const addPhoto = (p?: Photo) => p && jobs.push({ get: () => photoUri(id, p), put: (u) => (p.src = u) });
    addPhoto(pack.museum.cover);
    pack.halls.forEach(h=>{if(h.plan)jobs.push({get:()=>photoUri(id,{src:h.plan!}),put:u=>{h.plan=u;}})});
    pack.exhibits.forEach((e) => {
      e.photos.forEach(addPhoto);
      Object.entries(e.audio ?? {}).forEach(([lvl, src]) => {
        if (src) jobs.push({
          get: () => (/^https:/.test(src) ? src : `${CONTENT_URL}/museums/${id}/${src}`),
          put: (u) => ((e.audio as Record<string, string>)[lvl] = u),
        });
      });
    });
    pack.exhibitions.forEach((x) => addPhoto(x.cover));

    let bytes = 0;
    for (let i = 0; i < jobs.length; i++) {
      onProgress?.(i, jobs.length + 1);
      const url = jobs[i].get();
      if (!url || !url.startsWith('https://')) throw new Error('Нет адреса медиафайла');
      const ext = url.split(/[?#]/)[0].match(/\.([a-z0-9]{1,8})$/i)?.[1] ?? 'bin';
      const file = await File.downloadFileAsync(url, new File(media, `${i}.${ext}`));
      if (!file.exists || !file.size) throw new Error('Не удалось скачать медиафайл');
      bytes += file.size;
      jobs[i].put(file.uri);
    }
    const packFile = new File(dir, 'pack.json');
    const raw = JSON.stringify(pack);
    // Пакет виден загрузчику лишь после скачивания всех файлов и записи JSON.
    packFile.create();
    packFile.write(raw);
    bytes += packFile.size ?? raw.length;
    onProgress?.(jobs.length + 1, jobs.length + 1);

    // Сохраняем ещё одну готовую версию для открытых экранов. Старые
    // незавершённые загрузки чистим только после успешной записи.
    const versions = packDirs(id).filter((d) => d.uri !== root.uri && d.uri !== dir?.uri);
    let kept = false;
    for (const old of versions) {
      try {
        const f = new File(old, 'pack.json');
        if (!kept && f.exists && isPack(JSON.parse(await f.text()), id, true)) { kept = true; continue; }
        old.delete();
      } catch {}
    }
    return { version: pack.version, bytes };
  } catch (error) {
    try { if (dir?.exists) dir.delete(); } catch {}
    throw error;
  } finally {
    downloading.delete(id);
  }
}

export function removePack(id: string) {
  if (isWeb) {globalThis.localStorage?.removeItem(`${storagePrefix}/download/${id}`);return;}
  if (downloading.has(id)) throw new Error('Дождитесь окончания загрузки');
  const dir = museumDir(id);
  if (dir.exists) dir.delete();
}

export function formatBytes(b?: number) {
  if (!b) return '';
  if (b < 1024 * 1024) return `${Math.max(0.1, b / 1024 / 1024).toFixed(1).replace('.', ',')} МБ`;
  return `${Math.round(b / 1024 / 1024)} МБ`;
}

/* ---------- Хуки для экранов ---------- */

type CatalogResult = { data: Catalog; source: Source };
let catalogMemo: CatalogResult | null = null;
let catalogPromise: Promise<CatalogResult> | null = null;
let catalogFetchedAt = 0;
const catalogListeners = new Set<(r: CatalogResult) => void>();

function refreshCatalog() {
  if (catalogPromise) return catalogPromise;
  catalogPromise = loadCatalog().then((r) => {
    catalogMemo = r;
    catalogFetchedAt = Date.now();
    catalogListeners.forEach((listen) => listen(r));
    return r;
  }).finally(() => { catalogPromise = null; });
  return catalogPromise;
}

export function useCatalog() {
  const [res, setRes] = useState(catalogMemo);
  const reload = useCallback(() => { void refreshCatalog(); }, []);
  useEffect(() => {
    catalogListeners.add(setRes);
    if (catalogMemo) setRes(catalogMemo);
    if (!catalogMemo || Date.now() - catalogFetchedAt > 60_000) reload();
    return () => { catalogListeners.delete(setRes); };
  }, [reload]);
  useFocusEffect(useCallback(()=>{
    const refreshIfStale=()=>{if(!catalogMemo||Date.now()-catalogFetchedAt>60_000)reload();};
    refreshIfStale();
    const subscription=AppState.addEventListener('change',state=>{if(state==='active')refreshIfStale();});
    return ()=>subscription.remove();
  },[reload]));
  return { catalog: res?.data ?? null, source: res?.source, reload };
}

type PackResult = { data: Pack; source: Source } | null;
type PackEntry={res:NonNullable<PackResult>;fetchedAt:number};
const packMemo = new Map<string, PackEntry>();
const PACK_TTL=30_000;

export function usePack(id?: string) {
  const [snapshot, setSnapshot] = useState<{ id?: string; res?: PackResult; loading: boolean }>({ id, res: id ? packMemo.get(id)?.res : undefined, loading: !!id && !packMemo.has(id) });
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => {
    if (id) packMemo.delete(id);
    setAttempt((n) => n + 1);
  }, [id]);
  useFocusEffect(useCallback(() => {
    if (!id) { setSnapshot({ id, loading: false }); return; }
    let active = true;
    let loading=false;
    const update=()=>{
      if(!active||loading)return;
      const cached=packMemo.get(id);
      if(cached){
        setSnapshot({id,res:cached.res,loading:false});
        if(Date.now()-cached.fetchedAt<PACK_TTL)return;
      }else setSnapshot(old=>old.id===id&&old.res?old:{id,loading:true});
      loading=true;
      void loadPack(id).then(r=>{
        if(!active)return;
        if(r)packMemo.set(id,{res:r,fetchedAt:Date.now()});
        else packMemo.delete(id);
        setSnapshot({id,res:r,loading:false});
      }).catch(()=>{if(active)setSnapshot({id,res:cached?.res??null,loading:false});})
        .finally(()=>{loading=false;});
    };
    update();
    const subscription=AppState.addEventListener('change',state=>{if(state==='active')update();});
    return ()=>{active=false;subscription.remove();};
  }, [id, attempt]));
  const res = snapshot.id === id ? snapshot.res : undefined;
  return { pack: res?.data ?? null, source: res?.source, loading: snapshot.id === id ? snapshot.loading : !!id, reload };
}

export async function clearContentCache(ids:string[]) {
  if(downloading.size)throw new Error('Дождитесь загрузки музея');
  for(const id of ids)removePack(id);
  if(isWeb){const keys=Object.keys(globalThis.localStorage??{});for(const key of keys)if(key.startsWith(storagePrefix + '/content/')||key.startsWith(storagePrefix + '/download/'))globalThis.localStorage.removeItem(key);}
  else{try{const d=cacheDir();if(d.exists)d.delete();}catch{};await Image.clearDiskCache().catch(()=>false);await Image.clearMemoryCache().catch(()=>false);}
  packMemo.clear();catalogMemo=null;catalogFetchedAt=0;
}

export function forgetPack(id: string) {
  packMemo.delete(id);
}
