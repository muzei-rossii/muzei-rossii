import { PackUnavailable } from '@/components/pack-unavailable';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronDown, ChevronLeft, Heart, Info, List as ListIcon, Pause, Play, Share2 } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, EmptyState, goBack, IconBtn, T } from '@/components/ui';
import { Photo } from '@/data/types';
import { photoUri, prefetchPhotos, SITE_URL, usePack } from '@/lib/content';
import { exhibitById, exhibitMeta, exhibitText, tourById } from '@/lib/museum';
import { usePlayer } from '@/lib/player';
import { useColors, useStore } from '@/lib/store';
import { fonts, radius } from '@/theme';

const RATES = [0.75, 1, 1.25, 1.5, 2];

export default function ExhibitScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { museumId, id, tour: tourId, i: iParam, autoplay } = useLocalSearchParams<{ museumId: string; id: string; tour?: string; i?: string; autoplay?: string }>();
  const { pack, loading, reload } = usePack(museumId);
  const { state, saveProgress, markSeen, toggleFavorite, addStamp } = useStore();
  const player = usePlayer();
  const [full, setFull] = useState(false);
  const [auto, setAuto] = useState(false);

  const e = pack ? exhibitById(pack, id) : undefined;
  const tour = pack ? tourById(pack, tourId) : undefined;
  const index = tour ? Math.max(0, Number(iParam ?? tour.stops.indexOf(id))) : -1;
  const nextId = tour ? tour.stops[index + 1] : undefined;
  const next = pack && nextId ? exhibitById(pack, nextId) : undefined;
  const key = `${museumId}/${id}`;
  const text = e ? exhibitText(e, state.level) : '';
  const isCurrent = player.track?.key === key;

  // Отмечаем, где человек, и заранее грузим фото следующих остановок
  useEffect(() => {
    if (!pack || !e) return;
    markSeen(key);
    if (tour) {
      saveProgress(museumId, { tourId: tour.id, index, title: tour.title });
      prefetchPhotos(
        museumId,
        tour.stops.slice(index + 1, index + 3).flatMap((s) => exhibitById(pack, s)?.photos.slice(0, 1) ?? [])
      );
    }
  }, [pack, e, key, tour, index, museumId, markSeen, saveProgress]);

  const play = () =>
    e &&
    pack &&
    player.play({
      key,
      museumId,
      exhibitId: id,
      title: e.title,
      subtitle: tour ? `${pack.museum.name} · ${index + 1} из ${tour.stops.length}` : pack.museum.name,
      text: `${e.title}. ${text}`,
      route: `/exhibit/${museumId}/${id}${tour ? `?tour=${tour.id}&i=${index}` : ''}`,
    });

  const goNext = (withAudio = false) => {
    if (!tour) return;
    if (next) router.replace(`/exhibit/${museumId}/${next.id}?tour=${tour.id}&i=${index + 1}${withAudio ? '&autoplay=1' : ''}`);
    else {
      addStamp(museumId);
      saveProgress(museumId, null);
      player.close();
      router.replace(`/museum/${museumId}?here=1`);
    }
  };

  // Автозапуск: при «Дальше сам» следующий рассказ начинается после окончания текущего
  useEffect(() => {
    if (autoplay === '1' && e && !isCurrent) play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, e?.id]);

  useEffect(() => {
    player.onEnd.current = auto && tour && isCurrent ? () => goNext(true) : null;
    return () => {
      player.onEnd.current = null;
    };
  });

  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  if (!e)
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingHorizontal: 20 }}>
        <IconBtn icon={ChevronLeft} label="Назад" onPress={goBack} />
        <EmptyState icon={Info} title={`Экспоната № ${id} нет в гиде`} text="Проверьте номер на табличке или посмотрите все экспонаты музея." action="Все экспонаты" onAction={() => router.replace(`/gallery/${museumId}`)} />
      </View>
    );

  const fav = state.favorites.some((f) => f.key === key);
  const long = text.length > 320;
  const shown = full || !long ? text : `${text.slice(0, 300).replace(/\s+\S*$/, '')}…`;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 200 }} showsVerticalScrollIndicator={false}>
        <Photos museumId={museumId} photos={e.photos} />
        <View style={{ paddingHorizontal: 20, paddingTop: 18 }}>
          <T v="caption" color={c.muted} style={{ fontSize: 14 }}>
            {exhibitMeta(pack, e)}
          </T>
          <T v="name" style={{ marginTop: 6 }}>
            {e.title}
          </T>
          <T v="reading" style={{ marginTop: 12 }}>
            {shown}
          </T>
          {long && (
            <Pressable onPress={() => setFull(!full)} hitSlop={8}>
              <T v="strong" style={{ marginTop: 10, textDecorationLine: 'underline', fontSize: 15 }}>
                {full ? 'Свернуть' : 'Читать полностью'}
              </T>
            </Pressable>
          )}
          {state.level === 'kid' && e.question ? (
            <View style={{ marginTop: 16, padding: 14, borderRadius: radius.l, backgroundColor: c.surface }}>
              <T v="caption" color={c.muted}>
                Вопрос
              </T>
              <T v="body" style={{ marginTop: 4 }}>
                {e.question}
              </T>
            </View>
          ) : null}
          {e.facts && e.facts.length > 0 && (
            <View style={{ marginTop: 18, gap: 8 }}>
              {e.facts.map((f) => (
                <View key={f.label} style={{ flexDirection: 'row', gap: 10 }}>
                  <T v="small" color={c.muted} style={{ width: 120 }}>
                    {f.label}
                  </T>
                  <T v="small" style={{ flex: 1 }}>
                    {f.value}
                  </T>
                </View>
              ))}
            </View>
          )}
          {!tour && (e.tags?.length ?? 0) > 0 && <Btn title="Продолжить от этого экспоната" sub="Мой маршрут" style={{marginTop:18}} onPress={()=>router.push(`/threads/${museumId}?from=${id}`)} />}
          {e.draft && (
            <T v="small" color={c.muted} style={{ marginTop: 18 }}>
              Черновой текст, ждёт сверки с музеем.
            </T>
          )}
          <Pressable onPress={() => Share.share({ message: `${e.title}: ${SITE_URL}/e/${museumId}/${e.id}` }).catch(() => {})} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 18 }}>
            <Share2 size={18} color={c.text2} />
            <T v="strong" color={c.text2} style={{ fontSize: 15 }}>
              Поделиться
            </T>
          </Pressable>
        </View>
      </ScrollView>

      {/* Верх: свернуть, прогресс экскурсии, остановки */}
      <View style={{ position: 'absolute', top: insets.top + 6, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconBtn icon={tour ? ChevronDown : ChevronLeft} label={tour ? 'Свернуть, рассказ продолжится' : 'Назад'} overlay onPress={goBack} />
        {tour ? (
          <View style={{ flex: 1, height: 48, borderRadius: 24, backgroundColor: c.overlay, justifyContent: 'center', paddingHorizontal: 16 }}>
            <T v="caption" color="#FFFFFF">
              {tour.title} · {index + 1} из {tour.stops.length}
            </T>
            <View style={{ marginTop: 5, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.3)' }}>
              <View style={{ width: `${((index + 1) / tour.stops.length) * 100}%`, height: 3, borderRadius: 2, backgroundColor: '#FFFFFF' }} />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {tour ? (
          <IconBtn icon={ListIcon} label="Список остановок" overlay onPress={() => router.push(`/stops/${museumId}/${tour.id}?i=${index}`)} />
        ) : (
          <IconBtn icon={Heart} label={fav ? 'Убрать из избранного' : 'В избранное'} overlay color={fav ? c.accent : undefined} onPress={() => toggleFavorite({ key, title: e.title, museumId, exhibitId: e.id })} />
        )}
      </View>

      {/* Низ: плеер */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: 16, paddingBottom: insets.bottom + 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isCurrent && player.playing ? 'Пауза' : 'Слушать рассказ'}
            onPress={() => (isCurrent ? player.toggle() : play())}
            style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.inverse, alignItems: 'center', justifyContent: 'center' }}>
            {isCurrent && player.playing ? <Pause size={22} color={c.onInverse} fill={c.onInverse} /> : <Play size={22} color={c.onInverse} fill={c.onInverse} />}
          </Pressable>
          <View style={{ flex: 1 }}>
            <View style={{ height: 4, borderRadius: 2, backgroundColor: c.line }}>
              <View style={{ width: `${isCurrent ? player.progress * 100 : 0}%`, height: 4, borderRadius: 2, backgroundColor: c.text }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <T v="caption" color={c.muted} style={{ fontFamily: fonts.medium }}>
                {isCurrent ? (player.playing ? 'Идёт рассказ' : 'Пауза') : 'Голос телефона'}
              </T>
              <Pressable
                hitSlop={10}
                accessibilityLabel="Скорость речи"
                onPress={() => player.setRate(RATES[(RATES.indexOf(player.rate) + 1) % RATES.length])}>
                <T v="caption" style={{ fontFamily: fonts.bold }}>
                  {String(player.rate).replace('.', ',')}×
                </T>
              </Pressable>
            </View>
          </View>
        </View>
        {tour && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: auto }}
              onPress={() => setAuto(!auto)}
              style={{ flex: 1, height: 50, borderRadius: radius.m, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <T v="strong" style={{ fontSize: 14 }}>
                Дальше сам: {auto ? 'вкл' : 'выкл'}
              </T>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => goNext(auto)}
              style={{ flex: 1.4, height: 50, borderRadius: radius.m, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
              <T v="h3" color={c.onAccent} style={{ fontSize: 15 }} numberOfLines={1}>
                {next ? `Дальше: ${next.title}` : 'Завершить экскурсию'}
              </T>
            </Pressable>
          </View>
        )}
      </View>
    </View>
  );
}

// Фото целиком на тёмном фоне: горизонтальное во всю ширину, вертикальное по высоте
function Photos({ museumId, photos }: { museumId: string; photos: Photo[] }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 700);
  const H = 380;
  const [page, setPage] = useState(0);
  if (!photos.length)
    return (
      <View style={{ height: H, backgroundColor: c.photo, alignItems: 'center', justifyContent: 'center' }}>
        <T v="caption" color={c.photoText} style={{ letterSpacing: 1, marginTop: 40 }}>
          ФОТО ПОЯВИТСЯ ПОСЛЕ ОЦИФРОВКИ
        </T>
      </View>
    );
  const onScroll = (ev: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(ev.nativeEvent.contentOffset.x / w));
  return (
    <View style={{ height: H, backgroundColor: '#0E0E0E' }}>
      <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={onScroll}>
        {photos.map((p, i) => (
          <Image key={i} source={{ uri: photoUri(museumId, p) }} style={{ width: w, height: H }} contentFit="contain" transition={150} accessibilityLabel={p.caption} />
        ))}
      </ScrollView>
      {photos.length > 1 && (
        <View style={{ position: 'absolute', bottom: 10, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
          {photos.map((_, i) => (
            <View key={i} style={{ width: i === page ? 16 : 6, height: 6, borderRadius: 3, backgroundColor: i === page ? '#FFFFFF' : 'rgba(255,255,255,0.4)' }} />
          ))}
        </View>
      )}
    </View>
  );
}

