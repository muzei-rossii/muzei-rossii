import { storagePrefix } from './web-base';
import {restoreState} from './restore-state';
import {useBackendReady} from './backend';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';

import type { JournalEntry } from './passport';
import type { Thread } from '@/lib/thread';
import { Level } from '@/data/types';
import { dark, light, Palette } from '@/theme';

// Гостевой режим: всё хранится только на телефоне, без сервера.
// Когда появятся аккаунты, эти данные можно перенести в профиль.

export type Progress = { tourId: string; index: number; title: string; started?:number; updated: number };
export type Download = { version: number; bytes: number; date: string };
export type Favorite = { key: string; title: string; museumId: string; exhibitId?: string };

export type State = {
  onboarded: boolean;
  city: string;
  useLocation: boolean; // человек разрешил искать музеи рядом
  level: Level;
  theme: 'dark' | 'light' | 'system';
  largeText: boolean;
  extraReading?: boolean;
  largeReading?: boolean;
  customReading?: boolean;
  speechRate: number;
  autoAdvance: boolean;
  audioPlace?:{file:string,seconds:number};
  wifiOnly: boolean;
  shareStatistics:boolean;
  ratings: Record<string,{rating:number;reason:string}>;
  lastMuseum?: string; // для камеры: в каком музее вводить номер
  progress: Record<string, Progress>; // museumId -> где остановился
  plans: string[];
  favorites: Favorite[];
  seen: string[]; // "museumId/exhibitId"
  journal:JournalEntry[];
  seenDates:Record<string,string>;
  notes:Record<string,string>;
  stamps: string[]; // музеи, где пройдена экскурсия
  downloads: Record<string, Download>;
  threads: Record<string, Thread>;
};

const DEFAULT: State = {
  onboarded: false,
  city: 'Москва',
  useLocation: false,
  level: 'long',
  theme: 'dark',
  largeText: false,
  extraReading: false,
  largeReading: false,
  customReading: false,
  speechRate: 1,
  autoAdvance: false,
  wifiOnly: true,
  shareStatistics:false, ratings:{},
  progress: {},
  plans: [],
  favorites: [],
  seen: [],
  journal:[], stamps: [], seenDates:{}, notes:{},
  downloads: {},
  threads: {},
};

const KEY = storagePrefix + '/state/v2';

type Ctx = {
  state: State;
  storageUnavailable: boolean;
  clearHistory: () => void;
  resetLocal: () => void;
  ready: boolean;
  set: (patch: Partial<State>) => void;
  saveProgress: (museumId: string, p: Omit<Progress, 'updated'> | null) => void;
  markSeen: (key: string) => void;
  toggleFavorite: (f: Favorite) => void;
  addStamp: (museumId: string,kind:JournalEntry['kind'],title:string,verified?:boolean,id?:string) => void;
  setDownload: (museumId: string, d: Download | null) => void;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(DEFAULT);
  const [ready, setReady] = useState(false);
  const backendReady=useBackendReady();
  const old=useRef<State|null>(null);
  useEffect(()=>{
    if(!ready)return;
    const prev=old.current;old.current=state;
    if(!backendReady||!prev||!state.shareStatistics||!prev.shareStatistics)return;
    // Anonymous digital activity; no account, location, notes or device ID is transmitted.
    const root=typeof window!=='undefined'&&window.location?.origin?window.location.origin:'';
    if(!root)return;
    const emit=(mid:string,kind:string,item:string)=>{
      const id='ev-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
      void fetch(root+'/api/event',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,mid,kind,item})}).catch(()=>{});
    };
    for(const entry of state.journal){
      if(entry.kind!=='tour'||prev.journal.includes(entry))continue;
      const progress=prev.progress[entry.mid];
      if(progress?.started && progress.tourId===entry.id && Date.now()-progress.updated<1800000){
        const minutes=Math.round((Date.now()-progress.started)/60000);
        if(minutes>0 && minutes<=360)emit(entry.mid,'duration',String(minutes));
      }
    }
    state.seen.filter(k=>!prev.seen.includes(k)).forEach(k=>{const [mid,item]=k.split('/');if(mid&&item)emit(mid,'exhibit',item)});
    state.journal.filter(j=>j.kind!=='visit'&&!prev.journal.some(p=>p.mid===j.mid&&p.kind===j.kind&&p.date===j.date&&p.title===j.title)).forEach(j=>emit(j.mid,j.kind,j.id||j.title));
  },[state,ready,backendReady]);

  const lastSaved = useRef<State>(DEFAULT);
  const writable = useRef(false);
  useEffect(() => {
    let active = true;
    const finish = () => {
      active = false;
      clearTimeout(timer);
      setReady(true);
    };
    // A slow or inaccessible store must not leave the splash screen up,
    // or overwrite an unread profile with the empty defaults.
    const timer = setTimeout(finish, 4000);
    Promise.resolve().then(() => AsyncStorage.getItem(KEY)).then(raw => {
      if (!active) return;
      const saved = raw == null ? DEFAULT : restoreState(raw, DEFAULT);
      lastSaved.current = saved;
      writable.current = true;
      setState(saved);
    }).catch(() => {}).finally(() => { if (active) finish(); });
    return () => { active = false; clearTimeout(timer); };
  }, []);

  useEffect(() => {
    if (!ready || !writable.current || lastSaved.current === state) return;
    lastSaved.current = state;
    AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const set = useCallback((patch: Partial<State>) => setState((s) => ({ ...s, ...patch })), []);

  const saveProgress = useCallback(
    (museumId: string, p: Omit<Progress, 'updated'> | null) =>
      setState((s) => {
        const progress = { ...s.progress };
        if (p) {
          const prior=s.progress[museumId],now=Date.now();
          const started=s.shareStatistics ? (prior?.tourId===p.tourId && now-prior.updated<1800000 ? prior.started??now : now) : undefined;
          progress[museumId] = { ...p, started, updated: now };
        }
        else delete progress[museumId];
        return { ...s, progress, lastMuseum: museumId };
      }),
    []
  );

  const markSeen = useCallback(
    (key: string) => setState((s) => (s.seen.includes(key) ? s : { ...s, seen: [...s.seen, key], seenDates:{...s.seenDates,[key]:new Date().toLocaleDateString('ru-RU')} })),
    []
  );

  const toggleFavorite = useCallback(
    (f: Favorite) =>
      setState((s) => ({
        ...s,
        favorites: s.favorites.some((x) => x.key === f.key) ? s.favorites.filter((x) => x.key !== f.key) : [...s.favorites, f],
      })),
    []
  );

  const addStamp = useCallback(
    (mid:string,kind:JournalEntry['kind'],title:string,verified?:boolean,id?:string) => setState(s=>{
      const date=new Date().toLocaleDateString('ru-RU');
      const existing=s.journal.find(j=>j.mid===mid&&j.date===date&&j.kind===kind&&(kind==='visit'||(id?j.id===id:j.title===title)));
      if(existing){if(verified&&!existing.verified)return {...s,journal:s.journal.map(j=>j===existing?{...j,verified:true}:j)};return s;}
      return {...s,stamps:kind==='visit'&&!s.stamps.includes(mid)?[...s.stamps,mid]:s.stamps,journal:[{mid,date,kind,title,verified,id},...s.journal]};
    }),
    []
  );

  const setDownload = useCallback(
    (museumId: string, d: Download | null) =>
      setState((s) => {
        const downloads = { ...s.downloads };
        if (d) downloads[museumId] = d;
        else delete downloads[museumId];
        return { ...s, downloads };
      }),
    []
  );

  const clearHistory=useCallback(()=>setState(s=>({...s,audioPlace:undefined,ratings:{},progress:{},seen:[],seenDates:{},notes:{},threads:{},journal:[],stamps:[],lastMuseum:undefined})),[]);
  const resetLocal=useCallback(()=>{writable.current=true;setState({...DEFAULT,onboarded:true});},[]);
  const value = useMemo(
    () => ({ state, storageUnavailable: ready && !writable.current, clearHistory, resetLocal, ready, set, saveProgress, markSeen, toggleFavorite, addStamp, setDownload }),
    [state, clearHistory, resetLocal, ready, set, saveProgress, markSeen, toggleFavorite, addStamp, setDownload]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore вне StoreProvider');
  return ctx;
}

// Цвета текущей темы
export function useColors(): Palette {
  const { state } = useStore();
  const system = useColorScheme();
  if (state.theme === 'light') return light;
  if (state.theme === 'system') return system === 'light' ? light : dark;
  return dark;
}

export function useIsDark() {
  return useColors() === dark;
}

