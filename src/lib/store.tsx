import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { Level } from '@/data/types';

// Гостевой режим: всё хранится только на телефоне, без сервера.
// Когда появятся аккаунты, эти данные можно будет перенести в профиль.

export type State = {
  onboarded: boolean;
  guestName: string;
  level: Level;
  audience: string;
  interests: string[];
  minutes: number;
  textScale: number; // 1 = обычный, 1.2 = крупный
  speechRate: number;
  seen: string[]; // открытые экспонаты
  favorites: string[];
  toursDone: string[];
  quiz: Record<string, { score: number; total: number; date: string }>;
  stamps: string[]; // музеи, где получен штамп
};

const DEFAULT: State = {
  onboarded: false,
  guestName: 'Гость',
  level: 'novice',
  audience: 'Один',
  interests: [],
  minutes: 45,
  textScale: 1,
  speechRate: 1,
  seen: [],
  favorites: [],
  toursDone: [],
  quiz: {},
  stamps: [],
};

const KEY = 'muzei-rossii/state/v1';

type Ctx = {
  state: State;
  ready: boolean;
  set: (patch: Partial<State>) => void;
  markSeen: (id: string) => void;
  toggleFavorite: (id: string) => void;
  finishTour: (tourId: string, museumId: string) => void;
  saveQuiz: (id: string, score: number, total: number) => void;
  reset: () => void;
};

const StoreContext = createContext<Ctx | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(DEFAULT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState({ ...DEFAULT, ...JSON.parse(raw) });
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const set = useCallback((patch: Partial<State>) => setState((s) => ({ ...s, ...patch })), []);

  const markSeen = useCallback(
    (id: string) => setState((s) => (s.seen.includes(id) ? s : { ...s, seen: [...s.seen, id] })),
    []
  );

  const toggleFavorite = useCallback(
    (id: string) =>
      setState((s) => ({
        ...s,
        favorites: s.favorites.includes(id) ? s.favorites.filter((f) => f !== id) : [...s.favorites, id],
      })),
    []
  );

  const finishTour = useCallback(
    (tourId: string, museumId: string) =>
      setState((s) => ({
        ...s,
        toursDone: s.toursDone.includes(tourId) ? s.toursDone : [...s.toursDone, tourId],
        stamps: s.stamps.includes(museumId) ? s.stamps : [...s.stamps, museumId],
      })),
    []
  );

  const saveQuiz = useCallback(
    (id: string, score: number, total: number) =>
      setState((s) => {
        const prev = s.quiz[id];
        if (prev && prev.score >= score) return s;
        const d = new Date();
        const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
        return { ...s, quiz: { ...s.quiz, [id]: { score, total, date } } };
      }),
    []
  );

  const reset = useCallback(() => setState({ ...DEFAULT, onboarded: true }), []);

  const value = useMemo(
    () => ({ state, ready, set, markSeen, toggleFavorite, finishTour, saveQuiz, reset }),
    [state, ready, set, markSeen, toggleFavorite, finishTour, saveQuiz, reset]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore вне StoreProvider');
  return ctx;
}
