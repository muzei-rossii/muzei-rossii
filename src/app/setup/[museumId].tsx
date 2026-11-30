import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Btn, Chip, ProgressTicks, Screen, T } from '@/components/ui';
import { museumById } from '@/data/museums';
import { AUDIENCE, INTERESTS, toursOf } from '@/data/tours';
import { Level, LEVELS, Tour } from '@/data/types';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

const TIMES = [20, 30, 45, 60, 90];
const STEPS = ['Уровень', 'С кем', 'Время', 'Интересы', 'Подборка'];

export default function Setup() {
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const m = museumById(museumId);
  const { state, set } = useStore();
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level>(state.level);
  const [audience, setAudience] = useState(state.audience);
  const [minutes, setMinutes] = useState(state.minutes);
  const [interests, setInterests] = useState<string[]>(state.interests);

  const ranked = useMemo(() => {
    const score = (t: Tour) =>
      (t.levels.includes(level) ? 3 : 0) +
      (t.audience.includes(audience) ? 2 : 0) +
      (t.minutes <= minutes ? 3 : -Math.ceil((t.minutes - minutes) / 15)) +
      t.interests.filter((i) => interests.includes(i)).length;
    return toursOf(museumId)
      .map((t) => ({ t, s: score(t) }))
      .sort((a, b) => b.s - a.s);
  }, [museumId, level, audience, minutes, interests]);

  const next = () => {
    if (step === 3) set({ level, audience, minutes, interests });
    setStep((x) => Math.min(x + 1, STEPS.length - 1));
  };

  const footer =
    step < 4 ? (
      <View style={{ flexDirection: 'row', gap: 10 }}>
        {step > 0 ? <Btn title="Назад" kind="ghost" style={{ flex: 0.6 }} onPress={() => setStep(step - 1)} /> : null}
        <Btn title={step === 3 ? 'Показать подборку' : 'Дальше'} style={{ flex: 1 }} onPress={next} />
      </View>
    ) : undefined;

  return (
    <Screen title={m?.name ?? 'Подбор'} footer={footer}>
      <View style={{ marginTop: space.l }}>
        <ProgressTicks total={STEPS.length} current={step} />
        <T v="label" color={colors.muted} style={{ marginTop: 10 }}>
          Шаг {step + 1} из {STEPS.length} · {STEPS[step]}
        </T>
      </View>

      {step === 0 && (
        <>
          <T v="h1" style={{ marginTop: space.m }}>
            Как подробно рассказывать?
          </T>
          {LEVELS.map((l) => (
            <Option key={l.id} on={level === l.id} title={l.title} sub={l.hint} onPress={() => setLevel(l.id)} />
          ))}
        </>
      )}

      {step === 1 && (
        <>
          <T v="h1" style={{ marginTop: space.m }}>
            С кем вы пришли?
          </T>
          {AUDIENCE.map((a) => (
            <Option key={a} on={audience === a} title={a} onPress={() => setAudience(a)} />
          ))}
        </>
      )}

      {step === 2 && (
        <>
          <T v="h1" style={{ marginTop: space.m }}>
            Сколько есть времени?
          </T>
          <View style={st.times}>
            {TIMES.map((t) => (
              <Pressable key={t} onPress={() => setMinutes(t)} style={[st.time, minutes === t && { backgroundColor: colors.ink }]}>
                <T style={{ fontFamily: fonts.displayBlack, fontSize: 26 }} color={minutes === t ? colors.paper : colors.ink}>
                  {t}
                </T>
                <T v="caption" color={minutes === t ? colors.paper : colors.muted}>
                  минут
                </T>
              </Pressable>
            ))}
          </View>
        </>
      )}

      {step === 3 && (
        <>
          <T v="h1" style={{ marginTop: space.m }}>
            Что интересно?
          </T>
          <T v="small" color={colors.muted} style={{ marginTop: 4 }}>
            Можно выбрать несколько или пропустить
          </T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: space.l }}>
            {INTERESTS.map((i) => (
              <Chip
                key={i}
                label={i}
                on={interests.includes(i)}
                onPress={() => setInterests((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]))}
              />
            ))}
          </View>
        </>
      )}

      {step === 4 && (
        <>
          <T v="h1" style={{ marginTop: space.m }}>
            Ваша подборка
          </T>
          <T v="small" color={colors.muted} style={{ marginTop: 4 }}>
            {LEVELS.find((l) => l.id === level)?.title} · {audience} · до {minutes} мин
          </T>
          {ranked.map(({ t }, i) => (
            <Pressable key={t.id} onPress={() => router.push(`/tour/${t.id}`)} style={[st.result, i === 0 && st.best]}>
              {i === 0 ? <Badge text="Лучше всего подходит" tone="red" /> : null}
              <T v="h2" style={{ marginTop: i === 0 ? 10 : 0 }}>
                {t.title}
              </T>
              <T v="small" color={colors.ink2} style={{ marginTop: 4 }}>
                {t.subtitle}
              </T>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
                <Ionicons name="time-outline" size={15} color={colors.muted} />
                <T v="caption" color={colors.muted}>
                  {t.minutes} мин · {t.stops.length} остановок
                </T>
              </View>
            </Pressable>
          ))}
          <Btn title="Изменить ответы" kind="ghost" style={{ marginTop: space.l }} onPress={() => setStep(0)} />
        </>
      )}
    </Screen>
  );
}

function Option({ on, title, sub, onPress }: { on: boolean; title: string; sub?: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.opt, on && { borderColor: colors.ink, backgroundColor: colors.card }]}>
      <View style={[st.radio, on && st.radioOn]} />
      <View style={{ flex: 1 }}>
        <T v="h3">{title}</T>
        {sub ? (
          <T v="small" color={colors.muted}>
            {sub}
          </T>
        ) : null}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10, padding: space.l, borderWidth: 2, borderColor: colors.line },
  radio: { width: 22, height: 22, borderRadius: 22, borderWidth: 2, borderColor: colors.line },
  radioOn: { borderWidth: 7, borderColor: colors.onAir },
  times: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: space.l },
  time: { width: '30%', aspectRatio: 1, borderWidth: 2, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  result: { marginTop: space.m, padding: space.l, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card },
  best: { borderColor: colors.ink, borderWidth: 2, borderLeftWidth: 8, borderLeftColor: colors.onAir },
});
