import { useStore } from '@/lib/store';
import * as Speech from 'expo-speech';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

// Общий плеер приложения. Пока рассказ читает голос телефона (работает без интернета).
// Текст режется на предложения: пауза останавливает чтение, «играть» продолжает
// с того же предложения. Когда у музеев появятся записи диктора, сюда добавится
// проигрывание аудиофайлов, а экраны менять не придётся.

export type Track = {
  key: string; // "museumId/exhibitId"
  museumId: string;
  exhibitId: string;
  title: string;
  subtitle: string; // «Музей телевидения · 5 из 12»
  text: string;
  route: string; // куда вести при нажатии на мини-плеер
};

type Ctx = {
  track: Track | null;
  playing: boolean;
  progress: number; // 0..1
  rate: number;
  play: (t: Track) => void;
  toggle: () => void;
  close: () => void;
  setRate: (r: number) => void;
  onEnd: React.MutableRefObject<(() => void) | null>;
};

const PlayerContext = createContext<Ctx | null>(null);

function splitSentences(text: string) {
  return (text.match(/[^.!?…]+[.!?…]*\s*/g) ?? [text]).map((s) => s.trim()).filter(Boolean);
}

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [track, setTrack] = useState<Track | null>(null);
  const [playing, setPlaying] = useState(false);
  const [index, setIndex] = useState(0);
  const { state, set } = useStore();
  const rate = [0.75, 1, 1.25, 1.5, 2].includes(state.speechRate) ? state.speechRate : 1;
  const setRate = useCallback((r: number) => {
    if ([0.75, 1, 1.25, 1.5, 2].includes(r)) set({ speechRate: r });
  }, [set]);
  const rateRef = useRef(rate);
  rateRef.current = rate;
  const parts = useRef<string[]>([]);
  const session = useRef(0); // защита от «хвостов» прошлого рассказа
  const onEnd = useRef<(() => void) | null>(null);

  const speakFrom = useCallback(
    (i: number, sid: number, r: number) => {
      if (sid !== session.current) return;
      if (i >= parts.current.length) {
        setPlaying(false);
        setIndex(parts.current.length);
        onEnd.current?.();
        return;
      }
      setIndex(i);
      Speech.speak(parts.current[i], {
        language: 'ru-RU',
        rate: r,
        onDone: () => speakFrom(i + 1, sid, rateRef.current),
        onError: () => { if (sid === session.current) setPlaying(false); },
      });
    },
    []
  );

  const play = useCallback(
    (t: Track) => {
      Speech.stop();
      session.current += 1;
      parts.current = splitSentences(t.text);
      setTrack(t);
      setPlaying(true);
      speakFrom(0, session.current, rate);
    },
    [rate, speakFrom]
  );

  const toggle = useCallback(() => {
    if (!track) return;
    if (playing) {
      session.current += 1;
      Speech.stop();
      setPlaying(false);
    } else {
      session.current += 1;
      setPlaying(true);
      speakFrom(index >= parts.current.length ? 0 : index, session.current, rate);
    }
  }, [track, playing, index, rate, speakFrom]);

  const close = useCallback(() => {
    session.current += 1;
    Speech.stop();
    setPlaying(false);
    setTrack(null);
    setIndex(0);
  }, []);

  useEffect(() => () => {
    Speech.stop();
  }, []);

  const progress = parts.current.length ? Math.min(1, index / parts.current.length) : 0;

  const value = useMemo(
    () => ({ track, playing, progress, rate, play, toggle, close, setRate, onEnd }),
    [track, playing, progress, rate, play, toggle, close, setRate]
  );
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer вне PlayerProvider');
  return ctx;
}
