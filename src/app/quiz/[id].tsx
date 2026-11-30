import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { Btn, ProgressTicks, Screen, T } from '@/components/ui';
import { quizById } from '@/data/tours';
import { useStore } from '@/lib/store';
import { colors, fonts, space } from '@/theme';

export default function QuizScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const quiz = quizById(id);
  const { saveQuiz } = useStore();
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  if (!quiz) return <Screen title="Тест">{<T style={{ marginTop: 20 }}>Тест не найден</T>}</Screen>;
  const q = quiz.questions[i];
  const total = quiz.questions.length;

  const pick = (n: number) => {
    if (picked !== null) return;
    setPicked(n);
    const ok = n === q.correct;
    if (ok) setScore((s) => s + 1);
    if (Platform.OS !== 'web')
      Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
  };

  const next = () => {
    if (i + 1 < total) {
      setI(i + 1);
      setPicked(null);
    } else {
      saveQuiz(quiz.id, score, total);
      setDone(true);
    }
  };

  if (done) {
    const ratio = score / total;
    return (
      <Screen title="Результат">
        <T style={{ fontFamily: fonts.displayBlack, fontSize: 96, textAlign: 'center', marginTop: space.xxl }} color={colors.onAir}>
          {score}/{total}
        </T>
        <T v="h1" style={{ textAlign: 'center' }}>
          {ratio === 1 ? 'Идеально!' : ratio >= 0.6 ? 'Отличный результат' : 'Есть куда расти'}
        </T>
        <T color={colors.ink2} style={{ textAlign: 'center', marginTop: 8 }}>
          Лучший результат сохранён в паспорте.
        </T>
        <Btn
          title="Ещё раз"
          kind="ghost"
          style={{ marginTop: space.xxl }}
          onPress={() => {
            setI(0);
            setPicked(null);
            setScore(0);
            setDone(false);
          }}
        />
        <Btn title="В паспорт" kind="secondary" style={{ marginTop: space.m }} onPress={() => router.replace('/passport')} />
      </Screen>
    );
  }

  return (
    <Screen
      title={quiz.title}
      footer={picked !== null ? <Btn title={i + 1 < total ? 'Следующий вопрос' : 'Узнать результат'} icon="arrow-forward" onPress={next} /> : undefined}>
      <View style={{ marginTop: space.l }}>
        <ProgressTicks total={total} current={i} />
      </View>
      <T v="label" color={colors.muted} style={{ marginTop: 10 }}>
        Вопрос {i + 1} из {total}
      </T>
      <T v="h1" style={{ marginTop: 6 }}>
        {q.q}
      </T>
      {q.options.map((o, n) => {
        const isRight = picked !== null && n === q.correct;
        const isWrong = picked === n && n !== q.correct;
        return (
          <Pressable
            key={o}
            onPress={() => pick(n)}
            style={[
              st.opt,
              isRight && { borderColor: colors.ok, backgroundColor: '#DDEFE3' },
              isWrong && { borderColor: colors.onAir, backgroundColor: colors.onAirSoft },
            ]}>
            <T style={{ fontFamily: fonts.display, width: 26 }} color={colors.muted}>
              {String.fromCharCode(1040 + n)}
            </T>
            <T v="bodyStrong" style={{ flex: 1 }}>
              {o}
            </T>
            {isRight ? <Ionicons name="checkmark-circle" size={22} color={colors.ok} /> : null}
            {isWrong ? <Ionicons name="close-circle" size={22} color={colors.onAir} /> : null}
          </Pressable>
        );
      })}
      {picked !== null ? (
        <View style={st.explain}>
          <T v="bodyStrong">{picked === q.correct ? 'Верно!' : 'Не совсем.'}</T>
          <T color={colors.ink2} style={{ marginTop: 4 }}>
            {q.explain}
          </T>
        </View>
      ) : null}
    </Screen>
  );
}

const st = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, padding: space.l, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  explain: { marginTop: space.l, padding: space.l, borderLeftWidth: 4, borderLeftColor: colors.teal, backgroundColor: colors.tealSoft },
});
