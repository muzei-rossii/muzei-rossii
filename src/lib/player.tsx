import { pagesBase } from './web-base';
import { useStore } from '@/lib/store';
import voices from '@/data/voice.json';
import { Platform } from 'react-native';
import * as Speech from 'expo-speech';
import {createAudioPlayer,setAudioModeAsync,type AudioPlayer} from 'expo-audio';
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
  audioUri?:string; // запись музея на выбранном языке/уровне
  route: string; // куда вести при нажатии на мини-плеер
};

type Ctx = {
  track: Track | null;
  playing: boolean;
  canSeek:boolean;seek:(delta:number)=>void;
  progress: number; // 0..1
  timing: {current:number;total:number}|null;
  sentenceIndex:number;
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
  const [timing,setTiming]=useState<{current:number;total:number}|null>(null);
  const { state, set, markSeen } = useStore();
  const activeKey=useRef<string|null>(null);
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
        if(activeKey.current)markSeen(activeKey.current);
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
    [markSeen]
  );

  const audio=useRef<HTMLAudioElement|null>(null);
  const nativeAudio=useRef<AudioPlayer|null>(null);
  const nativeSubscription=useRef<{remove:()=>void}|null>(null);
  useEffect(()=>{if(audio.current)audio.current.playbackRate=rate;if(nativeAudio.current)try{nativeAudio.current.setPlaybackRate(rate)}catch{}},[rate]);
  const release=useCallback(()=>{
    const native=nativeAudio.current;nativeAudio.current=null;nativeSubscription.current?.remove();nativeSubscription.current=null;
    if(native){try{native.pause();native.remove()}catch{}}
    const a=audio.current;
    if(!a)return;
    audio.current=null;
    a.pause();
    a.removeAttribute('src');
    a.load();
    if(navigator.mediaSession){
      navigator.mediaSession.metadata=null;
      for(const action of ['play','pause','seekbackward','seekforward','seekto'] as const){
        try{navigator.mediaSession.setActionHandler(action,null)}catch{}
      }
    }
  },[]);
  const play = useCallback(
    (t: Track) => {
      Speech.stop();
      session.current += 1;
      parts.current = splitSentences(t.text);
      activeKey.current=t.key;
      setTrack(t);
      setPlaying(true);
      release();
      setIndex(t.audioUri?-1:0);setTiming(null);
      const found=t.museumId==='tv'?Object.entries(voices).find(([key,v])=>key.startsWith(t.exhibitId+'-')&&v.text===t.text):undefined;
      if(Platform.OS==='web'&&(t.audioUri||found)&&typeof Audio!=='undefined'){
        const file=t.audioUri||found![0];
        const marks=t.audioUri?undefined:found?.[1].marks;
        const a=new Audio(t.audioUri||pagesBase + '/voice/'+file+'.mp3');
        audio.current=a;
        const sid=session.current;
        let saved=state.audioPlace?.file===file?(state.audioPlace?.seconds??0):0;
        const updateTiming=()=>{if(audio.current===a&&Number.isFinite(a.duration)&&a.duration>0)setTiming({current:a.currentTime,total:a.duration})};
        a.onloadedmetadata=()=>{if(saved>0&&saved<a.duration-1)a.currentTime=saved;updateTiming()};
        const remember=()=>{if(audio.current===a&&!a.ended&&a.currentTime>0){
          saved=a.currentTime;set({audioPlace:{file,seconds:saved}})
        }};
        a.playbackRate=rate;
        const resume=()=>{void a.play().catch(()=>{if(audio.current===a)setPlaying(false)})};
        a.onplay=()=>{if(audio.current===a)setPlaying(true)};
        a.onpause=()=>{remember();if(audio.current===a)setPlaying(false)};
        a.ontimeupdate=()=>{updateTiming();if(Math.abs(a.currentTime-saved)>4)remember();if(audio.current===a&&!a.ended&&marks)setIndex(Math.max(0,marks.filter(m=>m<=a.currentTime).length-1))};
        a.onended=()=>{if(audio.current===a){updateTiming();set({audioPlace:undefined});setIndex(parts.current.length);setPlaying(false);markSeen(t.key);onEnd.current?.()}};
        a.onerror=()=>{if(audio.current===a){release();setTiming(null);setPlaying(true);speakFrom(0,sid,rateRef.current)}};
        if(navigator.mediaSession){
          const ms=navigator.mediaSession;
          try{
            ms.metadata=new MediaMetadata({title:t.title,artist:t.subtitle});
            ms.setActionHandler('play',resume);
            ms.setActionHandler('pause',()=>a.pause());
            ms.setActionHandler('seekbackward',()=>{a.currentTime=Math.max(0,a.currentTime-10)});
            ms.setActionHandler('seekforward',()=>{a.currentTime=Math.min(a.duration,a.currentTime+10)});
            ms.setActionHandler('seekto',d=>{if(d.seekTime!=null)a.currentTime=d.seekTime});
          }catch{}
        }
        resume();return;
      }
      if(Platform.OS!=='web'&&t.audioUri){
        const sid=session.current,uri=t.audioUri;
        const fallback=()=>{if(sid!==session.current)return;release();setTiming(null);setPlaying(true);speakFrom(0,sid,rateRef.current)};
        void setAudioModeAsync({playsInSilentMode:true,allowsRecording:false,shouldPlayInBackground:false}).then(()=>{
          if(sid!==session.current)return;
          const a=createAudioPlayer({uri},{updateInterval:400});
          nativeAudio.current=a;
          let saved=state.audioPlace?.file===uri?state.audioPlace.seconds:0,restored=false,finished=false;
          nativeSubscription.current=a.addListener('playbackStatusUpdate',status=>{
            if(nativeAudio.current!==a||sid!==session.current)return;
            if(status.error){fallback();return}
            if(status.isLoaded&&Number.isFinite(status.duration)&&status.duration>0){
              if(!restored){restored=true;if(saved>0&&saved<status.duration-1)void a.seekTo(saved).catch(()=>{})}
              setTiming({current:status.currentTime,total:status.duration});
              if(Math.abs(status.currentTime-saved)>4&&!status.didJustFinish){saved=status.currentTime;set({audioPlace:{file:uri,seconds:saved}})}
            }
            if(!status.isBuffering)setPlaying(status.playing);
            if(status.didJustFinish&&!finished){finished=true;setPlaying(false);set({audioPlace:undefined});setIndex(parts.current.length);markSeen(t.key);onEnd.current?.()}
            else if(status.playing)finished=false;
          });
          a.setPlaybackRate(rateRef.current);a.play();
        }).catch(fallback);return;
      }
      speakFrom(0, session.current, rate);
    },
    [rate, speakFrom,release,state.audioPlace,set,markSeen]
  );

  const toggle = useCallback(() => {
    if (!track) return;
    const native=nativeAudio.current;if(native){try{if(native.playing){native.pause();setPlaying(false)}else{if(native.duration>0&&native.currentTime>=native.duration-.1)void native.seekTo(0).catch(()=>{});native.play();setPlaying(true)}}catch{setPlaying(false)}return;}
    const a=audio.current;
    if(a){if(a.paused){if(a.ended)a.currentTime=0;void a.play().catch(()=>setPlaying(false));}else a.pause();return;}
    if (playing) {
      session.current += 1;
      Speech.stop();
      setPlaying(false);
    } else {
      if(track.audioUri&&Platform.OS!=='web'&&index<0){play(track);return;}
      session.current += 1;
      setPlaying(true);
      speakFrom(index >= parts.current.length ? 0 : Math.max(0,index), session.current, rate);
    }
  }, [track, playing, index, rate, speakFrom,play]);

  const close = useCallback(() => {
    session.current += 1;
    Speech.stop();
    setPlaying(false);
    release();setTiming(null);activeKey.current=null;setTrack(null);
    setIndex(0);
  }, [release]);

  useEffect(() => () => {
    release();Speech.stop();
  }, [release]);

  const progress = timing?Math.max(0,Math.min(1,timing.current/timing.total)):parts.current.length ? Math.min(1, index / parts.current.length) : 0;

  const seek=useCallback((delta:number)=>{
    const a=audio.current;
    if(a&&isFinite(a.duration))a.currentTime=Math.min(a.duration,Math.max(0,a.currentTime+delta));
    const native=nativeAudio.current;if(native&&Number.isFinite(native.duration)&&native.duration>0)void native.seekTo(Math.min(native.duration,Math.max(0,native.currentTime+delta))).catch(()=>{});
  },[]);
  const canSeek=!!(audio.current||nativeAudio.current)&&!!timing;
  const value = useMemo(
    () => ({ seek,canSeek,track, playing, progress, timing, sentenceIndex:index, rate, play, toggle, close, setRate, onEnd }),
    [seek,canSeek,track, playing, progress, timing,index, rate, play, toggle, close, setRate]
  );
  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer вне PlayerProvider');
  return ctx;
}
