import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { EXHIBITS } from '@/data/exhibits';
import { Exhibit, Level, LEVELS } from '@/data/types';
import { useSpeech } from '@/lib/speech';
import { useStore } from '@/lib/store';
import { colors, fonts, radius, space } from '@/theme';

import { Badge, T } from './ui';

// Общий блок рассказа об экспонате: уровень, озвучка, факты, вопрос, нить времени
export function ExhibitBody({ ex, showThread = true }: { ex: Exhibit; showThread?: boolean }) {
  const { state, set, markSeen } = useStore();
  const [level, setLevel] = useState<Level>(state.level);
  const { speaking, speak, stop } = useSpeech(state.speechRate);

  useEffect(() => {
    markSeen(ex.id);
    stop();
  }, [ex.id, markSeen, stop]);

  const text = ex.text[level];
  const sameMuseum = EXHIBITS.filter((e) => e.museumId === ex.museumId).sort((a, b) => a.year - b.year);
  const idx = sameMuseum.findIndex((e) => e.id === ex.id);
  const before = sameMuseum[idx - 1];
  const after = sameMuseum[idx + 1];

  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.l }}>
        <Badge text={`№ ${ex.id}`} />
        <T v="caption" color={colors.muted} style={{ flex: 1 }} numberOfLines={1}>
          {ex.hall}
        </T>
      </View>
      <T v="h1" style={{ marginTop: 10 }}>
        {ex.title}
      </T>
      <T style={{ fontFamily: fonts.displayMedium, fontSize: 15, marginTop: 4 }} color={colors.onAir}>
        {ex.yearLabel}
      </T>

      {/* Уровень рассказа */}
      <View style={st.seg}>
        {LEVELS.map((l) => (
          <Pressable
            key={l.id}
            onPress={() => {
              setLevel(l.id);
              set({ level: l.id });
              if (speaking) stop();
            }}
            style={[st.segItem, level === l.id && st.segOn]}>
            <T v="caption" color={level === l.id ? colors.paper : colors.ink} style={{ fontFamily: fonts.bodySemi, textAlign: 'center' }}>
              {l.title}
            </T>
          </Pressable>
        ))}
      </View>

      {/* Озвучка */}
      <Pressable onPress={() => (speaking ? stop() : speak(`${ex.title}. ${text}`))} style={st.audio}>
        <View style={st.play}>
          <Ionicons name={speaking ? 'pause' : 'play'} size={20} color={colors.white} />
        </View>
        <View style={{ flex: 1 }}>
          <T v="bodyStrong" color={colors.paper}>
            {speaking ? 'Идёт рассказ…' : 'Слушать рассказ'}
          </T>
          <T v="caption" color="#B9B1A2">
            {LEVELS.find((l) => l.id === level)?.title} · голос телефона
          </T>
        </View>
        <View style={st.bars}>
          {[0.4, 0.8, 0.55, 1, 0.65, 0.9, 0.5].map((h, i) => (
            <View key={i} style={{ width: 3, height: 22 * h, backgroundColor: speaking ? colors.amber : '#5A5346' }} />
          ))}
        </View>
      </Pressable>

      <T scalable style={{ marginTop: space.l }} color={colors.ink2}>
        {text}
      </T>

      {level === 'kid' && ex.question ? (
        <View style={st.question}>
          <T v="label" color={colors.teal}>
            Вопрос
          </T>
          <T v="bodyStrong" scalable style={{ marginTop: 4 }}>
            {ex.question}
          </T>
        </View>
      ) : null}

      {/* Факты */}
      <View style={st.facts}>
        {ex.facts.map((f) => (
          <View key={f.label} style={st.fact}>
            <T v="caption" color={colors.muted}>
              {f.label}
            </T>
            <T v="bodyStrong" style={{ marginTop: 2 }}>
              {f.value}
            </T>
          </View>
        ))}
      </View>

      {ex.draft ? (
        <T v="caption" color={colors.muted} style={{ marginTop: space.m }}>
          Черновой текст. Будет заменён описанием предмета из фондов музея после сверки.
        </T>
      ) : null}

      {/* Нить времени: что было до и после */}
      {showThread && (before || after) ? (
        <View style={{ marginTop: space.xxl }}>
          <T v="label" color={colors.onAir}>
            Нить времени
          </T>
          <View style={st.thread}>
            {before ? <ThreadNode ex={before} side="Раньше" /> : null}
            <View style={st.threadHere}>
              <View style={[st.knot, { backgroundColor: colors.onAir, borderColor: colors.onAirSoft }]} />
              <T v="caption" color={colors.onAir} style={{ fontFamily: fonts.bodyBold }}>
                Вы здесь · {ex.yearLabel}
              </T>
            </View>
            {after ? <ThreadNode ex={after} side="Позже" /> : null}
          </View>
          <Pressable onPress={() => router.push(`/thread/${ex.museumId}`)} style={{ marginTop: 6 }}>
            <T v="bodyStrong" color={colors.teal} style={{ textDecorationLine: 'underline' }}>
              Вся нить музея
            </T>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
}

function ThreadNode({ ex, side }: { ex: Exhibit; side: string }) {
  return (
    <Pressable onPress={() => router.push(`/exhibit/${ex.id}`)} style={st.node}>
      <View style={st.knot} />
      <View style={{ flex: 1 }}>
        <T v="caption" color={colors.muted}>
          {side} · {ex.yearLabel}
        </T>
        <T v="bodyStrong">{ex.title}</T>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  seg: {
    flexDirection: 'row',
    marginTop: space.xl,
    borderWidth: 2,
    borderColor: colors.ink,
    borderRadius: radius.s,
    overflow: 'hidden',
  },
  segItem: { flex: 1, paddingVertical: 10, paddingHorizontal: 2, justifyContent: 'center' },
  segOn: { backgroundColor: colors.ink },
  audio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: space.m,
    padding: 12,
    backgroundColor: colors.ink,
    borderRadius: radius.s,
  },
  play: { width: 42, height: 42, borderRadius: 42, backgroundColor: colors.onAir, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 3, height: 24 },
  question: { marginTop: space.l, padding: space.l, backgroundColor: colors.tealSoft, borderLeftWidth: 4, borderLeftColor: colors.teal },
  facts: { flexDirection: 'row', flexWrap: 'wrap', marginTop: space.xl, borderTopWidth: 1, borderColor: colors.line },
  fact: { width: '50%', paddingVertical: 10, paddingRight: 10, borderBottomWidth: 1, borderColor: colors.line },
  thread: { borderLeftWidth: 3, borderLeftColor: colors.onAir, marginLeft: 6, paddingLeft: 16 },
  node: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  threadHere: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  knot: {
    position: 'absolute',
    left: -25,
    width: 15,
    height: 15,
    borderRadius: 15,
    backgroundColor: colors.paper,
    borderWidth: 3,
    borderColor: colors.onAir,
  },
});
