import * as Network from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  Compass,
  Download,
  ExternalLink,
  Frame,
  Heart,
  Info,
  LayoutGrid,
  Navigation,
  ScanQrCode,
  Share2,
  Trash2,
  Users,
  WifiOff,
} from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MiniPlayerDock } from '@/components/mini-player';
import { Btn, Card, EmptyState, goBack, IconBtn, List, Loading, Row, Segmented, T, Thumb } from '@/components/ui';
import { downloadPack, forgetPack, formatBytes, removePack, SITE_URL, useCatalog, usePack } from '@/lib/content';
import { formatDistance, openRoute, useGeo, withDistance } from '@/lib/geo';
import { audioguides, today, tourById } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { radius } from '@/theme';

export default function MuseumScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id, here } = useLocalSearchParams<{ id: string; here?: string }>();
  const { state, set, setDownload, toggleFavorite } = useStore();
  const { catalog, reload: reloadCatalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const entry = catalog ? withDistance(catalog.museums, geo).find((m) => m.id === id) : undefined;
  const { pack, source, loading, reload } = usePack(entry?.connected === false ? undefined : id);
  const [inside, setInside] = useState(here === '1');
  const [dl, setDl] = useState<string | null>(null);

  useEffect(() => {
    if (entry?.connected) set({ lastMuseum: id });
  }, [entry?.connected, id, set]);

  if (!catalog || (entry?.connected !== false && loading && !pack)) return <Loading />;

  const name = pack?.museum.name ?? entry?.name ?? 'Музей';
  const fav = state.favorites.some((f) => f.key === id);
  const downloaded = source === 'offline' ? state.downloads[id] : undefined;
  const offline = source === 'offline';
  const updateAvailable = offline && !!pack && (entry?.packVersion ?? 0) > pack.version;

  const hero = (
    <View style={{ height: inside ? 190 : 230, backgroundColor: c.photo }}>
      <Thumb museumId={id} photo={pack?.museum.cover} w="100%" h={inside ? 190 : 230} r={0} label="ФОТО МУЗЕЯ" />
      <View style={{ position: 'absolute', top: insets.top + 6, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}>
        <IconBtn icon={ChevronLeft} label="Назад" overlay onPress={goBack} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn icon={Share2} label="Поделиться" overlay onPress={() => Share.share({ message: `${name}: ${SITE_URL}/m/${id}` }).catch(() => {})} />
          <IconBtn
            icon={Heart}
            label={fav ? 'Убрать из избранного' : 'В избранное'}
            overlay
            color={fav ? c.accent : undefined}
            onPress={() => toggleFavorite({ key: id, title: name, museumId: id })}
          />
        </View>
      </View>
    </View>
  );

  /* ----- Музей без гида ----- */
  if (entry && !entry.connected) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {hero}
        <View style={{ padding: 20 }}>
          <T v="name" style={{ fontSize: 26 }}>
            {entry.name}
          </T>
          <T v="body" color={c.text2} style={{ marginTop: 6 }}>
            {[entry.address, entry.dist != null ? formatDistance(entry.dist) : null].filter(Boolean).join(' · ')}
          </T>
          {entry.about ? (
            <T v="body" color={c.text2} style={{ marginTop: 12 }}>
              {entry.about}
            </T>
          ) : null}
          <EmptyState icon={Info} title="У музея пока нет гида" text="Покажем адрес и маршрут. Гиды подключаем по очереди." />
          <Btn title="Как добраться" kind="dark" icon={Navigation} onPress={() => openRoute(entry.lat, entry.lon)} />
        </View>
      </View>
    );
  }

  /* ----- Нет интернета и музей ещё не открывали ----- */
  if (!pack) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        {hero}
        <View style={{ padding: 20 }}>
          <T v="name">{name}</T>
          <EmptyState icon={WifiOff} title="Нет интернета" text="Этот музей ещё не открывали на телефоне. Он загрузится, когда появится связь." action="Попробовать снова" onAction={reload} />
        </View>
      </View>
    );
  }

  const m = pack.museum;
  const progress = state.progress[id];
  const progTour = tourById(pack, progress?.tourId);
  const guide = pack.guide;
  const exhibitions = pack.exhibitions;

  const startDownload = async () => {

    try {
      const net = Platform.OS === 'web' ? null : await Network.getNetworkStateAsync();
      if (state.wifiOnly && net?.type === Network.NetworkStateType.CELLULAR) {
        const go = await new Promise<boolean>((res) =>
          Alert.alert('Вы не в Wi-Fi', `Музей займёт ${formatBytes(entry?.packBytes) || 'немного места'}. Скачать через мобильный интернет?`, [
            { text: 'Отмена', style: 'cancel', onPress: () => res(false) },
            { text: 'Скачать', onPress: () => res(true) },
          ])
        );
        if (!go) return;
      }
      setDl('0%');
      const r = await downloadPack(id, (d, t) => setDl(t ? `${Math.round((d / t) * 100)}%` : ''), Math.max(entry?.packVersion ?? 0, offline ? pack.version : 0));
      setDownload(id, { version: r.version, bytes: r.bytes, date: today() });
      forgetPack(id);
      reload();
    } catch (e: any) {
      if (Platform.OS === 'web') globalThis.alert(e?.message ?? 'Проверьте интернет и попробуйте ещё раз.');
      else Alert.alert('Не получилось скачать', e?.message ?? 'Проверьте интернет и попробуйте ещё раз.');
    } finally {
      setDl(null);
    }
  };

  const remove = () => {
    if (dl) return;
    if (Platform.OS === 'web') {
      if (globalThis.confirm('Удалить скачанные тексты музея?')) {removePack(id);setDownload(id,null);forgetPack(id);reload();} return;
    }
    Alert.alert('Удалить скачанный музей?', 'Он останется в приложении, но без интернета не откроется.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => {
          removePack(id);
          setDownload(id, null);
          forgetPack(id);
          reload();
        },
      },
    ]);
  };

  const statusLine = inside
    ? 'Вы в музее'
    : [m.district, entry?.dist != null ? formatDistance(entry.dist) : null, m.hours].filter(Boolean).join(' · ');

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollViewWithHero hero={hero}>
        <Segmented<'home' | 'inside'>
          items={[
            { id: 'home', title: 'Смотрю из дома' },
            { id: 'inside', title: 'Я в музее' },
          ]}
          value={inside ? 'inside' : 'home'}
          onChange={(k) => setInside(k === 'inside')}
        />
        <T v="name" style={{ fontSize: 26, marginTop: 16 }}>
          {m.name}
        </T>
        <T v="body" color={c.text2} style={{ marginTop: 6 }}>
          {statusLine}
          {offline ? ' · скачан, работает без интернета' : ''}
        </T>

        {offline && (
          <List style={{ marginTop: 12 }}>
            <Row icon={Download} title={dl ? `Обновляем… ${dl}` : updateAvailable ? 'Доступно обновление музея' : 'Проверить обновления'} sub={updateAvailable ? 'Загрузить новую версию, сохранив текущую' : `Версия ${pack.version}`} onPress={dl ? undefined : updateAvailable ? startDownload : reloadCatalog} right={null} last />
          </List>
        )}
        <Btn title={state.threads[id] ? 'Продолжить мой маршрут' : 'Мой маршрут'} sub="Экспонаты по вашим интересам" icon={Compass} style={{ marginTop: 16 }} onPress={() => router.push(`/threads/${id}`)} />
        {inside ? (
          <>
            {progress && progTour && (
              <Card
                style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center' }}
                onPress={() => router.push(`/exhibit/${id}/${progTour.stops[progress.index]}?tour=${progTour.id}&i=${progress.index}`)}>
                <View style={{ flex: 1 }}>
                  <T v="caption" color={c.muted}>
                    Вы остановились
                  </T>
                  <T v="h3" style={{ marginTop: 2 }}>
                    {progTour.title} · {progress.index + 1} из {progTour.stops.length}
                  </T>
                </View>
                <T v="h3" style={{ fontSize: 15 }}>
                  Продолжить
                </T>
              </Card>
            )}
            <Btn
              title={progress ? 'Начать другую экскурсию' : 'Начать экскурсию'}
              sub={progress ? undefined : `${audioguides(pack.tours.length)} · бесплатно`}
              style={{ marginTop: 10 }}
              onPress={() => router.push(`/tours/${id}`)}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Tile icon={ScanQrCode} title="Номер или QR" onPress={() => router.push('/camera')} />
              <Tile icon={LayoutGrid} title="Экспонаты" onPress={() => router.push(`/gallery/${id}`)} />
            </View>
            {(exhibitions.length > 0 || guide) && (
            <List style={{ marginTop: 12 }}>
              {exhibitions.map((x, n) => (
                <Row
                  key={x.id}
                  icon={Frame}
                  title={x.title}
                  sub={x.to ? `до ${x.to}` : undefined}
                  onPress={() => router.push(`/exhibition/${id}/${x.id}`)}
                  last={!guide && n === exhibitions.length - 1}
                />
              ))}
              {guide && <Row icon={Users} title="Живой гид" sub="Экскурсии с сотрудником" onPress={() => router.push(`/guide/${id}`)} last />}
            </List>
            )}
          </>
        ) : (
          <>
            <Btn title="Экскурсии" sub={`${audioguides(pack.tours.length)} · бесплатно`} style={{ marginTop: 16 }} onPress={() => router.push(`/tours/${id}`)} />
            <List style={{ marginTop: 14 }}>
              {offline ? (
                <Row icon={Trash2} title="Скачан для офлайна" sub={downloaded ? `${formatBytes(downloaded.bytes)} · ${downloaded.date} · удалить` : 'Удалить'} onPress={dl ? undefined : remove} right={null} />
              ) : (
                <Row
                  icon={Download}
                  title={dl ? `Скачиваем… ${dl}` : 'Скачать для офлайна'}
                  sub={`${formatBytes(entry?.packBytes) || 'меньше 1 МБ'} · ${Platform.OS === 'web' ? 'тексты без интернета' : 'работает без интернета'}`}
                  onPress={dl ? undefined : startDownload}
                  right={null}
                />
              )}
              <Row icon={LayoutGrid} title="Экспонаты" sub="Смотреть и читать без экскурсии" onPress={() => router.push(`/gallery/${id}`)} />
              {exhibitions.length > 0 && (
                <Row icon={Frame} title="Выставки" sub={exhibitions.length === 1 ? exhibitions[0].title : `${exhibitions.length} сейчас`} onPress={() => router.push(exhibitions.length === 1 ? `/exhibition/${id}/${exhibitions[0].id}` : '/exhibitions')} />
              )}
              {guide && <Row icon={Users} title="Живой гид" sub="Как записаться" onPress={() => router.push(`/guide/${id}`)} />}
              <Row icon={Navigation} title="Как добраться" sub={m.address} onPress={() => openRoute(m.lat, m.lon)} right={null} />
              {m.ticketsUrl && <Row icon={ExternalLink} title="Билеты" sub="На сайте музея" onPress={() => Linking.openURL(m.ticketsUrl!)} right={null} />}
              {m.site && !m.ticketsUrl && <Row icon={ExternalLink} title="Сайт музея" sub={m.site.replace(/^https?:\/\//, '')} onPress={() => Linking.openURL(m.site!)} right={null} />}
            </List>
            {m.about ? (
              <T v="body" color={c.text2} style={{ marginTop: 18 }}>
                {m.about}
              </T>
            ) : null}
          </>
        )}
        {pack.exhibits.some((e) => e.draft) && (
          <T v="small" color={c.muted} style={{ marginTop: 18 }}>
            Тексты пилотного музея черновые и ждут сверки с музеем.
          </T>
        )}
      </ScrollViewWithHero>
      <MiniPlayerDock />
    </View>
  );
}

function Tile({ icon: Icon, title, onPress }: { icon: typeof Info; title: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flex: 1, height: 70, borderRadius: radius.l, backgroundColor: c.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, opacity: pressed ? 0.7 : 1 })}>
      <Icon size={22} color={c.text} strokeWidth={1.75} />
      <T v="strong" style={{ fontSize: 15 }}>
        {title}
      </T>
    </Pressable>
  );
}

function ScrollViewWithHero({ hero, children }: { hero: React.ReactNode; children: React.ReactNode }) {
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
      {hero}
      <View style={{ paddingHorizontal: 20, paddingTop: 16 }}>{children}</View>
    </ScrollView>
  );
}

