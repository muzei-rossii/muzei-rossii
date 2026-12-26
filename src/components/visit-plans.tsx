import React from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { Bookmark, BookmarkCheck, CalendarDays, MapPin } from 'lucide-react-native';
import { Card, Row, T, Btn } from './ui';
import { useColors, useStore } from '@/lib/store';
import { useCatalog } from '@/lib/content';
import { passportStats, inPeriod } from '@/lib/passport';
import { Reveal } from './reveal';

export function PlanButton({ id }: { id: string }) {
  const { state, set } = useStore(),
    saved = state.plans.includes(id);
  return (
    <Btn
      title={saved ? 'В планах · убрать' : 'Хочу посетить'}
      icon={saved ? BookmarkCheck : Bookmark}
      kind="dark"
      onPress={() => set({ plans: saved ? state.plans.filter((mid) => mid !== id) : [...state.plans, id] })}
    />
  );
}

export function NextMuseum({ id }: { id: string }) {
  const { state } = useStore(),
    { catalog } = useCatalog(),
    c = useColors();
  const visited = new Set(state.journal.filter((j) => j.kind === 'visit').map((j) => j.mid));
  const city = catalog?.museums.find((m) => m.id === id)?.city;
  const options = catalog?.museums.filter((m) => m.city === city && m.id !== id && !visited.has(m.id)) ?? [];
  const next = options.find((m) => state.plans.includes(m.id)) ?? options[0];
  if (!next) return null;
  return (
    <Card style={{ gap: 10, marginTop: 8 }}>
      <T v="caption" color={c.muted}>
        {state.plans.includes(next.id) ? 'Из ваших планов' : 'Ещё один музей в этом городе'}
      </T>
      <Row
        last
        icon={MapPin}
        title={next.name}
        sub={next.city}
        onPress={() => router.push('/museum/' + next.id)}
      />
      <PlanButton id={next.id} />
    </Card>
  );
}

export function YearBook() {
  const { state } = useStore(),
    { catalog } = useCatalog(),
    c = useColors();
  const museums = catalog?.museums ?? [];
  const stats = passportStats(state.journal, state.seen, state.seenDates, museums, 'year');
  const months = Array.from(
    { length: 12 },
    (_, i) =>
      new Set(
        state.journal
          .filter(
            (j) => j.kind === 'visit' && inPeriod(j.date, 'year') && Number(j.date.split('.')[1]) === i + 1,
          )
          .map((j) => j.mid + j.date),
      ).size,
  );
  const peak = Math.max(1, ...months);
  return (
    <View style={{ gap: 12 }}>
      <Card style={{ gap: 10 }}>
        <T v="h3">Хочу посетить · {state.plans.length}</T>
        {!state.plans.length && <T color={c.muted}>Добавляйте музеи в планы из их карточек.</T>}
        {state.plans.map((id) => (
          <Row
            key={id}
            last
            icon={Bookmark}
            title={museums.find((m) => m.id === id)?.name ?? id}
            onPress={() => router.push('/museum/' + id)}
          />
        ))}
        <Btn kind="dark" title="Выбрать музей" onPress={() => router.push('/museums')} />
      </Card>
      <Reveal>
        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
            <CalendarDays color={c.accent} />
            <T v="h3">{new Date().getFullYear()} в музеях</T>
          </View>
          <T v="strong">
            Визиты · {stats.visits} Музеи · {stats.museums} Города · {stats.cities}
          </T>
          <View style={{ flexDirection: 'row', gap: 3, alignItems: 'flex-end' }}>
            {months.map((n, i) => (
              <View
                key={i}
                style={{ flex: 1, gap: 5, alignItems: 'center' }}
                accessible
                accessibilityLabel={'Месяц ' + (i + 1) + ', посещений ' + n}
              >
                {!!n && <T v="caption">{n}</T>}
                <View
                  style={{
                    height: 4 + (48 * n) / peak,
                    width: '80%',
                    borderRadius: 6,
                    backgroundColor: n ? c.accent : c.line,
                  }}
                />
                <T v="caption" color={c.muted}>
                  {'ЯФМАМИИАСОНД'[i]}
                </T>
              </View>
            ))}
          </View>
          <T v="small" color={c.muted}>
            Экскурсии · {stats.tours} Нити · {stats.threads} Карточки · {stats.exhibits}
          </T>
        </Card>
      </Reveal>
    </View>
  );
}
