import {Edition,Artifact} from '@/components/edition';
import { PackUnavailable } from '@/components/pack-unavailable';
import { useLocalSearchParams } from 'expo-router';
import { Clock, ExternalLink, Mail, Phone, Send } from 'lucide-react-native';
import React from 'react';
import { Linking, View } from 'react-native';

import { Btn, Header, List, Row, Screen, Section, T } from '@/components/ui';
import { usePack } from '@/lib/content';
import { useColors } from '@/lib/store';

// Живой гид: запись и оплата у музея, приложение только показывает, как записаться
export default function GuideScreen() {
  const c = useColors();
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const { pack, loading, reload } = usePack(museumId);
  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  const g = pack.guide;
  if (!g) return <Screen header={<Header title={pack.museum.name} />}><Edition title="Живой гид" kind="guide"/><T v="body" color={c.muted} style={{ marginTop: 12 }}>Музей пока не рассказал о живых гидах.</T></Screen>;

  const phoneLabel = g.phone?.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, '+7 ($1) $2-$3-$4');

  return (
    <Screen header={<Header title={pack.museum.name} />}>
      <Edition title="Живой гид" kind="guide" detail="Запись напрямую у музея"/>
      {g.about ? (
        <T v="body" color={c.text2} style={{ marginTop: 12, fontSize: 17, lineHeight: 25 }}>
          {g.about}
        </T>
      ) : null}

      {g.slots && g.slots.length > 0 && (
        <>
          <Section title="Ближайшие" />
          <List>
            {g.slots.map((s, i) => (
              <Row key={i} title={`${s.date}, ${s.time}`} sub={s.title} right={s.note ? <T v="small" color={c.muted}>{s.note}</T> : null} last={i === g.slots!.length - 1} />
            ))}
          </List>
        </>
      )}

      <Section title="Как записаться" />
      <List>
        {g.hours ? <Row icon={Clock} title="Когда" sub={g.hours} right={null} /> : null}
        {g.phone ? <Row icon={Phone} title="Позвонить" sub={phoneLabel} onPress={() => Linking.openURL(`tel:${g.phone}`)} right={null} /> : null}
        {g.email ? <Row icon={Mail} title="Написать на почту" sub={g.email} onPress={() => Linking.openURL(`mailto:${g.email}`)} right={null} /> : null}
        {g.telegram ? <Row icon={Send} title="Telegram" sub={g.telegram.replace('https://', '')} onPress={() => Linking.openURL(g.telegram!)} right={null} /> : null}
        {g.signupUrl ? <Row icon={ExternalLink} title="Запись на сайте" onPress={() => Linking.openURL(g.signupUrl!)} right={null} last /> : null}
      </List>
      {g.signupUrl ? <Btn title="Записаться на сайте музея" style={{ marginTop: 20 }} onPress={() => Linking.openURL(g.signupUrl!)} /> : null}
    </Screen>
  );
}
