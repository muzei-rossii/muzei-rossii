import {Edition,Artifact} from '@/components/edition';
import { PackUnavailable } from '@/components/pack-unavailable';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';

import { MiniPlayerDock } from '@/components/mini-player';
import { Btn, Chips, Header, Screen, SearchField, T, Thumb } from '@/components/ui';
import { ChevronRight, Landmark } from "lucide-react-native";
import { Exhibit } from '@/data/types';
import { usePack } from '@/lib/content';
import { hallTitle } from '@/lib/museum';
import { useColors } from '@/lib/store';

// «Просто смотреть»: все экспонаты музея без экскурсии
export default function Gallery() {
  const c = useColors();
  const {width}=useWindowDimensions();
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  const { pack, loading, reload } = usePack(museumId);
  const [q, setQ] = useState('');
  const [hall, setHall] = useState('all');
  const [plans,setPlans]=useState(false);

  const list = useMemo(() => {
    if (!pack) return [];
    const query = q.trim().toLowerCase();
    return pack.exhibits.filter(
      (e) => (hall === 'all' || e.hall === hall) && (!query || e.id.startsWith(query) || e.title.toLowerCase().includes(query))
    );
  }, [pack, q, hall]);

  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  const halls = pack.halls.filter((h) => pack.exhibits.some((e) => e.hall === h.id));
  

  return (
    <Screen header={<Header title={pack.museum.name} />} footer={<MiniPlayerDock />}>
      <Edition title="Экспонаты" kind="gallery" detail=""/>
      <View style={{ marginTop: 14 }}>
        <SearchField value={q} onChange={setQ} placeholder="Название или номер с таблички" />
      </View>
      {halls.length > 1 && (
        <View style={{ marginTop: 12 }}>
          <Chips items={[{ id: 'all', title: `Все · ${pack.exhibits.length}` }, ...halls.map((h) => ({ id: h.id, title: hallTitle(pack, h.id) ?? h.title }))]} value={hall} onChange={setHall} />
        </View>
      )}
      {pack.halls.some(h=>h.plan)&&<View style={{marginTop:10,gap:8}}><Btn title={plans?'Скрыть планы залов':'Планы залов'} kind="dark" onPress={()=>setPlans(!plans)}/>{plans&&pack.halls.filter(h=>h.plan).map(h=><View key={h.id}><T v="strong">{h.title}</T><Thumb museumId={museumId} photo={{src:h.plan!}} w="100%" h={240}/></View>)}</View>}
      <T v="small" color={c.muted} style={{marginTop:18,marginBottom:8}}>Найдено: {list.length}</T>
      <View style={{flexDirection:width>=720?'row':'column',flexWrap:'wrap',gap:10}}>
       {list.map(e=><Pressable key={e.id} accessibilityRole="button" onPress={()=>router.push(`/exhibit/${museumId}/${e.id}`)} style={{width:width>=720?'48%':'100%',backgroundColor:c.surface,borderWidth:0,borderColor:c.line,borderRadius:20,padding:12,alignItems:'center',flexDirection:'row',gap:13,minHeight:88}}>
        {e.photos[0]?<Thumb museumId={museumId} photo={e.photos[0]} size={76} r={16}/>:<Artifact small id={e.id}/>}
        <View style={{flex:1,gap:5}}><T v="strong">{e.title}</T><T v="small" color={c.muted}>{['№ '+e.id,hallTitle(pack,e.hall),e.year].filter(Boolean).join(' · ')}</T></View><ChevronRight size={19} color={c.muted}/>
       </Pressable>)}
      </View>
      {list.length === 0 && (
        <T v="body" color={c.muted} style={{ marginTop: 20 }}>
          Ничего не нашли. Номер написан на табличке рядом с экспонатом.
        </T>
      )}
    </Screen>
  );
}
