import {museumFilters,matchesMuseum,type MuseumFilter} from '@/lib/museum-filters';
import {Edition,Artifact} from '@/components/edition';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from "react-native";
import { MuseumCover, covers } from '@/components/museum-cover';
import { Landmark, MapIcon } from 'lucide-react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Chips, Header, IconBtn, List, Row, Screen, SearchField, Segmented, T, Thumb } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance } from '@/lib/geo';
import { audioguides, museumsWord, norm } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';

type Filter = MuseumFilter;

export default function Museums() {
  const c = useColors();
  const { focus } = useLocalSearchParams<{ focus?: string }>();
  const { state, set } = useStore();
  const { catalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const cities = useMemo(() => Array.from(new Set(catalog?.museums.map((m) => m.city) ?? [state.city])), [catalog, state.city]);

  const list = useMemo(() => {
    if (!catalog) return [];
    const query = norm(q);
    return withDistance(catalog.museums, geo).filter(
      (m) =>
        m.city === state.city &&
        (!query || norm(m.name).includes(query) || norm(m.district ?? '').includes(query)) &&
        matchesMuseum(m,filter,!!state.downloads[m.id])
    );
  }, [catalog, geo, q, filter, state.city, state.downloads]);

  // Экспонаты ищем по названию и номеру с таблички
  const exhibits = useMemo(() => {
    const query = norm(q);
    if (!catalog || !query) return [];
    return catalog.museums
      .filter((m) => m.city === state.city && m.connected && matchesMuseum(m,filter,!!state.downloads[m.id]))
      .flatMap((m) => (m.exhibits ?? []).map((e) => ({ ...e, museum: m })))
      .filter((e) => norm(e.title).includes(query) || e.id === query.replace(/^№\s*/, ''))
      .slice(0, 20);
  }, [catalog, q, state.city,filter,state.downloads]);

  return (
    <Screen header={<Header title={state.city} right={<IconBtn icon={MapIcon} label="Карта музеев" onPress={()=>router.push('/map?from=list')}/>}/>} footer={<MiniPlayerDock />}>
      <Edition title="Музеи" kind="search" detail=""/>
      <View style={{ marginTop: 14 }}>
        <T v="small" color={c.muted}>Поиск только по выбранному городу. Смените город, чтобы искать в другом.</T>
        <SearchField value={q} onChange={setQ} placeholder="Музей или экспонат" autoFocus={focus === '1'} />
      </View>
      {cities.length > 1 && (
        <View style={{ marginTop: 12 }}>
          <Chips items={cities.map((x) => ({ id: x, title: x }))} value={state.city} onChange={(city) => set({ city })} />
        </View>
      )}
      <View style={{ marginTop: 12 }}>
        <Chips<Filter>
          items={[...museumFilters]}
          value={filter}
          onChange={setFilter}
        />
      </View>
      {exhibits.length > 0 && (
        <>
          <T v="small" color={c.muted} style={{ marginTop: 14 }}>
            Экспонаты
          </T>
          <List style={{ marginTop: 4, borderTopWidth: 0 }}>
            {exhibits.map((e, i) => (
              <Row
                key={`${e.museum.id}/${e.id}`}
                title={e.title}
                sub={[e.available===false?'Временно недоступен':e.visitKind==='story'?'Историческая справка':e.visitKind==='external'?'Объект вне экспозиции':/^\d+$/.test(e.id)?'№ '+e.id:null,e.museum.name].filter(Boolean).join(' · ')}
                thumb={<Thumb museumId={e.museum.id} label={`№ ${e.id}`} />}
                onPress={() => router.push(`/exhibit/${e.museum.id}/${e.id}`)}
                last={i === exhibits.length - 1}
              />
            ))}
          </List>
        </>
      )}
      {(!q.trim() || list.length > 0) && (
        <T v="small" color={c.muted} style={{ marginTop: 14 }}>
          {q.trim() ? `Музеи · ${list.length}` : `${geo.status === 'ok' ? 'Ближе всего' : 'Музеи'} · ${museumsWord(list.length)}`}
        </T>
      )}
      <List style={{ marginTop: 4, borderTopWidth: 0 }}>
        {list.map((m, i) => (
          <Row
            key={m.id}
            title={m.name}
            sub={[m.district,m.dist!=null?formatDistance(m.dist):null,m.connected?audioguides(m.tours??0):'Гид пока не подключён'].filter(Boolean).join(' · ')}
            thumb={<View style={{width:70,borderRadius:15,overflow:"hidden"}}><MuseumCover id={m.id} photo={m.cover} height={76} compactCredit/></View>}
            onPress={() => router.push(`/museum/${m.id}`)}
            last={i === list.length - 1}
          />
        ))}
      </List>
      {catalog && list.length === 0 && exhibits.length === 0 && (
        <T v="body" color={c.muted} style={{ marginTop: 20 }}>
          Ничего не нашли. Попробуйте другое название, номер с таблички или уберите фильтр.
        </T>
      )}
    </Screen>
  );
}
