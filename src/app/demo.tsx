import React, { useState } from 'react';
import { View, Pressable, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ArrowRight, ChevronRight, Shuffle, Waypoints, BookOpen } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { Btn, Card, Chips, Header, Screen, T } from '@/components/ui';
import { PackUnavailable } from '@/components/pack-unavailable';
import { Artifact } from '@/components/edition';
import { ConnectionMap } from '@/components/connection-map';
import { RouteShare } from '@/components/route-share';
import { NextMuseum } from '@/components/visit-plans';
import { Reveal } from '@/components/reveal';
import { useColors } from '@/lib/store';
import { usePack } from '@/lib/content';
import { chronology, itinerary, related, readRoute, extraStory } from '@/lib/discovery';
import type { Exhibit, Pack, Level } from '@/data/types';

const modes = [
  { id: 'plan', title: 'Маршрут' },
  { id: 'time', title: 'Время' },
  { id: 'halls', title: 'Залы' },
  { id: 'graph', title: 'Связи' },
];
const levels: { id: Level; title: string }[] = [
  { id: 'short', title: 'Кратко' },
  { id: 'long', title: 'Подробно' },
  { id: 'kid', title: 'С детьми' },
];
const questions: Record<string, string> = {
  '102': 'Как бы ты передал картинку другу, если бы у тебя не было телефона?',
  '103': 'Как из прямых деталей можно собрать изогнутую башню?',
  '108': 'Какую передачу ты хотел бы впервые увидеть в цвете?',
  '110': 'Что нужно подготовить, чтобы показать соревнование зрителям дома?',
};
const today: Record<string, string> = {
  '101': 'Посмотрите на экран телефона. С какого расстояния удаётся различить отдельные точки изображения?',
  '105': 'Сравните экран КВН-49 с экраном вашего телефона. Как вы смотрите видео вместе с семьёй сегодня?',
  '111': 'Откройте камеру телефона. Какие задачи студийной камеры теперь вы можете выполнить сами?',
  '112':
    'Представьте прямой эфир с двух телефонов. В какой момент вы переключитесь с общего плана на лицо ведущего?',
};
const topics = [
  'Изобретения',
  'За кадром',
  'Телевидение дома',
  'История телевидения',
  'Архитектура',
  'Передачи',
];
const exit = () => (router.canGoBack() ? router.back() : router.replace('/home'));
function tap() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
}

export default function Demo() {
  const { pack, loading, reload } = usePack('tv');
  const { route, level, view, object } = useLocalSearchParams<{
    route?: string;
    level?: string;
    view?: string;
    object?: string;
  }>();
  if (!pack || pack.museum.id !== 'tv' || !chronology(pack).length)
    return <PackUnavailable loading={loading} reload={reload} />;
  return (
    <Experience
      key={JSON.stringify([route, level, view, object])}
      pack={pack}
      shared={route}
      level={level === 'kid' || level === 'long' ? level : 'short'}
      view={view}
      object={object}
    />
  );
}

function Experience({
  pack,
  shared,
  level,
  view,
  object,
}: {
  pack: Pack;
  shared?: string;
  level: Level;
  view?: string;
  object?: string;
}) {
  const c = useColors(),
    timeline = chronology(pack);
  const [mode, switchMode] = useState(modes.find((x) => x.id === view)?.id ?? 'plan');
  const [minutes, time] = useState('15'),
    [theme, prefer] = useState(topics[0]),
    [voice, select] = useState(level);
  const [hall, room] = useState(pack.halls[0]?.id);
  const [focus, center] = useState(object ?? '101');
  const [route, setRoute] = useState(() => readRoute(pack, shared));
  const [index, step] = useState(0),
    [compare, pair] = useState(false);
  const [open, expand] = useState(false);
  const root = timeline.find((e) => e.id === focus) ?? timeline[0];
  const links = related(pack, root);
  const plan = itinerary(pack, Number(minutes), theme);
  const current = route[index],
    complete = route.length > 0 && index === route.length;
  const bonus = complete
    ? extraStory(
        pack,
        route.map((e) => e.id),
      )
    : undefined;
  const start = (items: Exhibit[]) => {
    tap();
    setRoute(items);
    step(0);
    pair(false);
    expand(false);
  };
  const move = (n: number) => {
    tap();
    step(n);
    pair(false);
    expand(false);
  };
  const close = () => {
    if (route.length) start([]);
    else exit();
  };
  const chips = <Chips items={levels} value={voice} onChange={select} />;
  const list = (items: Exhibit[]) =>
    items.map((e) => (
      <Pressable
        key={e.id}
        accessibilityRole="button"
        onPress={() => start([e])}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 64,
          paddingVertical: 9,
          borderBottomWidth: 1,
          borderColor: c.line,
        }}
      >
        <T v="caption" color={c.muted} style={{ width: 50 }}>
          {e.year ?? e.id}
        </T>
        <View style={{ flex: 1, gap: 3 }}>
          <T v="strong">{e.title}</T>
          <T v="small" color={c.muted}>
            № {e.id} ·{' '}
            {e.visitKind === 'object' ? 'Предмет' : e.visitKind === 'external' ? 'Место' : 'История'}
          </T>
        </View>
        <ChevronRight size={18} color={c.muted} />
      </Pressable>
    ));
  const story = (e: Exhibit) => (
    <View style={{ gap: 12 }}>
      <View style={{ borderRadius: 20, overflow: 'hidden' }}>
        <Artifact id={e.id} />
      </View>
      <T v="caption" color={c.muted}>
        {e.year} / № {e.id}
      </T>
      <T v="name">{e.title}</T>
      <T>{e.text[voice] ?? e.text.short ?? e.text.long}</T>
      {voice === 'kid' && !!e.question && (
        <Card style={{ gap: 6 }}>
          <T v="strong">Обсудите вместе</T>
          <T>{questions[e.id] ?? e.question}</T>
        </Card>
      )}
      {voice === 'long' &&
        e.facts?.map((f) => (
          <View key={f.label}>
            <T v="caption" color={c.muted}>
              {f.label}
            </T>
            <T v="strong">{f.value}</T>
          </View>
        ))}
    </View>
  );
  const others = current ? related(pack, current) : [];
  const other = others.find((o) => o.item.id === route[index + 1]?.id) ?? others[0];
  return (
    <Screen
      key={route.length ? 'read' + index + '-' + route[0].id : mode}
      header={<Header title="Демо · Музей телевидения" onBack={close} />}
    >
      <View style={{ gap: 14, maxWidth: 650, width: '100%', alignSelf: 'center', paddingTop: 8 }}>
        {!current && <Card style={{gap:10}}>
          <T v="strong">Показ для музея</T>
          <T color={c.text2}>Карточки и расположение предметов пока демонстрационные. Выберите время прогулки или посмотрите, как один предмет ведёт к другому.</T>
          <Btn kind="thread" title="Показать нить от КВН-49" onPress={()=>router.push('/threads/tv?from=105')}/>
        </Card>}
        {current ? (
          <Reveal style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <T v="strong">
                {index + 1} / {route.length}
              </T>
              <View style={{ flex: 1, backgroundColor: c.line, borderRadius: 6, height: 5 }}>
                <View
                  style={{
                    backgroundColor: c.accent,
                    borderRadius: 6,
                    height: 5,
                    width: `${((index + 1) * 100) / route.length}%`,
                  }}
                />
              </View>
            </View>
            {chips}
            {story(current)}
            <Btn
              title={index + 1 === route.length ? 'Мои итоги' : 'Следующая история'}
              onPress={() => move(index + 1)}
              icon={ArrowRight}
            />
            {index > 0 && <Btn kind="dark" title="Предыдущая история" onPress={() => move(index - 1)} />}
            {today[current.id] && (
              <Card style={{ gap: 6 }}>
                <T v="strong">Тогда и сейчас</T>
                <T>{today[current.id]}</T>
              </Card>
            )}
            {other && (
              <>
                <Btn
                  title={compare ? 'Свернуть сравнение' : 'Сравнить истории'}
                  sub={other.item.title}
                  kind="dark"
                  onPress={() => pair(!compare)}
                />
                {compare && (
                  <Card style={{ gap: 10 }}>
                    <T v="strong">
                      {other.item.year} · {other.item.title}
                    </T>
                    <T>{other.item.text[voice] ?? other.item.text.short}</T>
                    <T color={c.muted} v="small">
                      {other.link.reason}
                    </T>
                  </Card>
                )}
              </>
            )}
            <Btn
              title="Карта связей"
              kind="dark"
              icon={Waypoints}
              onPress={() => {
                center(current.id);
                switchMode('graph');
                start([]);
              }}
            />
          </Reveal>
        ) : complete ? (
          <Reveal style={{ gap: 14 }}>
            <T v="caption" color={c.muted}>
              ИТОГИ ДЕМО
            </T>
            <T v="name">Ваш путь по музею</T>
            <Card style={{ gap: 12 }}>
              <T v="h3">Историй · {route.length}</T>
              {route.map((e, i) => (
                <Pressable
                  key={e.id}
                  onPress={() => move(i)}
                  accessibilityRole="button"
                  style={{ minHeight: 44, flexDirection: 'row', gap: 12, alignItems: 'center' }}
                >
                  <T v="caption" color={c.muted}>
                    {String(i + 1).padStart(2, '0')}
                  </T>
                  <T v="strong" style={{ flex: 1 }}>
                    {e.title}
                  </T>
                  <ChevronRight size={18} color={c.muted} />
                </Pressable>
              ))}
            </Card>
            {bonus && (
              <Card style={{ gap: 10 }}>
                <T v="caption" color={c.gold}>
                  ОТКРЫТА ДОПОЛНИТЕЛЬНАЯ ИСТОРИЯ
                </T>
                <T v="h3">{bonus.item.title}</T>
                <T>{bonus.item.text[voice] ?? bonus.item.text.short}</T>
              </Card>
            )}
            <T v="small" color={c.muted}>
              Демо не добавляет посещение в паспорт.
            </T>
            <RouteShare ids={route.map((e) => e.id)} level={voice} />
            <Btn
              title="Собрать другой маршрут"
              onPress={() => {
                switchMode('plan');
                start([]);
              }}
            />
            <NextMuseum id="tv" />
          </Reveal>
        ) : (
          <>
            <Chips items={modes} value={mode} onChange={switchMode} />
            {shared !== undefined && !readRoute(pack, shared).length && (
              <T color={c.text2}>Ссылка устарела или содержит неизвестные номера. Выберите новый маршрут.</T>
            )}
            {mode === 'plan' ? (
              <>
                <View style={{ borderRadius: 22, overflow: 'hidden', backgroundColor: '#101624' }}>
                  <View style={{ height: 124, overflow: 'hidden', justifyContent: 'center' }}>
                    <Artifact id={plan[0].id} />
                  </View>
                  <View style={{ padding: 18, gap: 6 }}>
                    <T v="caption" color="#9bd9ff">
                      ОСТАНКИНО / АСК-3
                    </T>
                    <T v="name" color="#fff">
                      Личный маршрут
                    </T>
                    <T color="#dce6f6" v="small">
                      Выберите тему и темп. Можно пройти дома без геолокации и отметки в паспорте.
                    </T>
                  </View>
                </View>
                <T v="strong">Сколько у вас времени?</T>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {['15', '30', '60'].map((n) => (
                    <Pressable
                      key={n}
                      accessibilityRole="button"
                      accessibilityState={{ selected: n === minutes }}
                      onPress={() => time(n)}
                      style={{
                        flex: 1,
                        alignItems: 'center',
                        backgroundColor: n === minutes ? c.inverse : c.surface2,
                        paddingVertical: 14,
                        borderRadius: 14,
                      }}
                    >
                      <T v="strong" color={n === minutes ? c.onInverse : c.text}>
                        {n} мин
                      </T>
                    </Pressable>
                  ))}
                </View>
                <T v="strong">Что интересно?</T>
                <View style={{ flexDirection: 'row', gap: 7, flexWrap: 'wrap' }}>
                  {topics
                    .filter((t) => timeline.some((e) => e.tags?.includes(t)))
                    .map((t) => (
                      <Pressable
                        key={t}
                        accessibilityRole="button"
                        accessibilityState={{ selected: theme === t }}
                        onPress={() => prefer(t)}
                        style={{
                          borderWidth: 1,
                          backgroundColor: t === theme ? c.surface2 : c.bg,
                          borderColor: t === theme ? c.accent : c.line,
                          borderRadius: 22,
                          paddingHorizontal: 13,
                          minHeight: 44,
                          justifyContent: 'center',
                        }}
                      >
                        <T v="small" color={c.text}>
                          {t}
                        </T>
                      </Pressable>
                    ))}
                </View>
                {chips}
                <Btn
                  title="Начать демо"
                  icon={ArrowRight}
                  sub={'Карточек · ' + plan.length + '   /   около ' + minutes + ' мин'}
                  onPress={() => start(plan)}
                />
                <Btn
                  kind="dark"
                  title="Удивите меня"
                  icon={Shuffle}
                  onPress={() => start([timeline[Math.floor(Math.random() * timeline.length)]])}
                />
                <Btn
                  kind="dark"
                  title={open ? 'Скрыть список' : 'Что входит в маршрут'}
                  onPress={() => expand(!open)}
                />
                {open && list(plan)}
              </>
            ) : mode === 'time' ? (
              <>
                <T v="name">История телевидения</T>
                <T color={c.muted}>
                  От механической развёртки до работы в студии. Выберите историю или пройдите их по порядку.
                </T>
                <Btn icon={BookOpen} title="Пройти по годам" onPress={() => start(timeline)} />
                {list(timeline)}
              </>
            ) : mode === 'halls' ? (
              <>
                <T v="name">По залам</T>
                <T color={c.muted}>
                  Условная схема по разделам пилота. Расположение предметов в АСК-3 уточняется.
                </T>
                {pack.halls.map((h) => (
                  <View key={h.id}>
                    <Btn
                      title={h.title}
                      kind={hall === h.id ? 'accent' : 'dark'}
                      onPress={() => room(h.id)}
                    />
                    {hall === h.id && <Reveal>{list(timeline.filter((e) => e.hall === hall))}</Reveal>}
                  </View>
                ))}
              </>
            ) : (
              <>
                <T v="name">Карта связей</T>
                <T v="strong">
                  № {root.id} · {root.title}
                </T>
                <T color={c.muted} v="small">
                  Нажмите на номер, чтобы увидеть связи другой карточки.
                </T>
                <ConnectionMap root={root} items={links.map((l) => l.item)} choose={center} />
                <Btn
                  title={root.visitKind === 'object' ? 'История предмета' : 'Читать историю'}
                  onPress={() => start([root])}
                />
                {links.map(({ item, link }) => (
                  <Card key={item.id} style={{ gap: 8 }}>
                    <T v="strong">
                      № {item.id} · {item.title}
                    </T>
                    <T v="small" color={c.text2}>
                      {link.reason}
                    </T>
                    <Btn
                      title="Сравнить"
                      kind="dark"
                      onPress={() => {
                        start([root, item]);
                        pair(true);
                      }}
                    />
                  </Card>
                ))}
              </>
            )}
          </>
        )}
        <T v="small" color={c.muted}>
          Пилотная версия. Тексты и связи ждут сверки с музеем. Иллюстрации условные.
        </T>
      </View>
    </Screen>
  );
}
