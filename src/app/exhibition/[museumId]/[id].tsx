import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Info } from 'lucide-react-native';
import React from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, EmptyState, goBack, IconBtn, List, Row, T, Thumb } from '@/components/ui';
import { usePack } from '@/lib/content';
import { tourById } from '@/lib/museum';
import { useColors } from '@/lib/store';

export default function ExhibitionScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { museumId, id } = useLocalSearchParams<{ museumId: string; id: string }>();
  const { pack, loading, reload } = usePack(museumId);
  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  const x = pack.exhibitions.find((e) => e.id === id);
  const tour = x ? tourById(pack, x.tourId) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 120 }}>
        <Thumb museumId={museumId} photo={x?.cover} w="100%" h={300} r={0} label="АФИША ВЫСТАВКИ" />
        <View style={{ padding: 20 }}>
          {!x ? (
            <EmptyState icon={Info} title="Выставка закончилась" text="Музей убрал её из приложения." />
          ) : (
            <>
              <T v="caption" color={c.muted} style={{ fontSize: 14 }}>
                Временная выставка{x.to ? ` · до ${x.to}` : ''}
              </T>
              <T v="name" style={{ marginTop: 6 }}>
                {x.title}
              </T>
              {x.about ? (
                <T v="reading" color={c.text2} style={{ marginTop: 12, fontSize: 17 }}>
                  {x.about}
                </T>
              ) : null}
            </>
          )}
          <List style={{ marginTop: 16 }}>
            <Row title={pack.museum.name} sub={pack.museum.address} thumb={<Thumb museumId={museumId} photo={pack.museum.cover} />} onPress={() => router.push(`/museum/${museumId}`)} last={!x?.inTicket} />
            {x?.inTicket ? <Row title="Входит в билет музея" right={null} last /> : null}
          </List>
        </View>
      </ScrollView>
      <View style={{ position: 'absolute', top: insets.top + 6, left: 12 }}>
        <IconBtn icon={ChevronLeft} label="Назад" overlay onPress={goBack} />
      </View>
      {tour && (
        <View style={{ position: 'absolute', left: 20, right: 20, bottom: insets.bottom + 24 }}>
          <Btn title="Аудиогид по выставке" sub={`${tour.minutes} мин · бесплатно`} onPress={() => router.push(`/exhibit/${museumId}/${tour.stops[0]}?tour=${tour.id}&i=0`)} />
        </View>
      )}
    </View>
  );
}
