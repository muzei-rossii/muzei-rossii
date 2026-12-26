import {OfflineMap} from '@/components/offline-map';
import { router,useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, List as ListIcon } from 'lucide-react-native';
import React, { useCallback, useMemo, useState } from 'react';
import { Pressable, View, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MuseumCover, covers } from "@/components/museum-cover";
import { MapView } from '@/components/map-view';
import { goBack, IconBtn, T, Thumb, Btn, Row, List } from '@/components/ui';
import { useCatalog } from '@/lib/content';
import { formatDistance, useGeo, withDistance } from '@/lib/geo';
import { audioguides } from '@/lib/museum';
import { useColors, useIsDark, useStore } from '@/lib/store';
import { radius } from '@/theme';

export default function MapScreen() {
  const c = useColors();
  const dark = useIsDark();
  const insets = useSafeAreaInsets();
  const { state } = useStore();
  const { catalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const [picked, setPicked] = useState<string | null>(null);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');const [attempt,setAttempt]=useState(0);
  const onError=useCallback(()=>setStatus('error'),[]);const onReady=useCallback(()=>setStatus('ready'),[]);
  React.useEffect(()=>{if(status!=='loading')return;const timer=setTimeout(()=>setStatus('error'),12000);return()=>clearTimeout(timer)},[status,attempt]);

  const params=useLocalSearchParams();const passport=params.passport==='1';
  const museums = useMemo(() => (catalog ? withDistance(catalog.museums.filter(m=>passport?state.journal.some(j=>j.kind==='visit'&&j.mid===m.id):m.city===state.city), geo) : []), [catalog, geo,passport,state.journal,state.city]);
  const points = useMemo(() => museums.map((m) => ({ id: m.id, name: m.name, lat: m.lat, lon: m.lon, on: m.connected })), [museums]);
  const me = useMemo(() => (geo.status === 'ok' ? { lat: geo.lat, lon: geo.lon } : null), [geo]);
  const sel = museums.find((m) => m.id === picked) ?? (me ? museums[0] : undefined);
  const onPick = useCallback((id: string | null) => setPicked(id), []);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {catalog&&points.length>0&&status!=='error'&&<View pointerEvents={status==='ready'?'auto':'none'} style={{position:'absolute',top:0,bottom:0,left:0,right:0,opacity:status==='ready'?1:0}}><MapView key={attempt} points={points} me={null} dark={dark} accent={c.accent} onPick={onPick} onError={onError} onReady={onReady}/></View>}
      <View style={{ position: 'absolute', top: insets.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between',zIndex:4 }} pointerEvents="box-none">
        <IconBtn icon={ChevronLeft} label="Назад" overlay onPress={goBack} />
        {!passport&&<Pressable accessibilityRole="button" onPress={()=>params.from==='list'?goBack():router.replace('/museums')} style={{padding:13,borderRadius:24,backgroundColor:c.overlay,flexDirection:'row',gap:6,alignItems:'center'}}><ListIcon color='#FFFFFF' size={18}/><T color='#FFFFFF' v="caption">Список</T></Pressable>}
      </View>
      {(status!=='ready'||!points.length)&&<ScrollView style={{position:"absolute",top:insets.top+68,bottom:insets.bottom,left:12,right:12,backgroundColor:c.bg,borderRadius:18,zIndex:2}} contentContainerStyle={{width:"100%",maxWidth:720,alignSelf:"center",padding:18,gap:12}}>
        <T v="h3">{!points.length?'Музеи на карте':status==='loading'?'Загружаем карту улиц…':'Карта улиц недоступна'}</T>
        <T v="small" color={c.muted}>{points.length?'Ниже доступна схема и список с адресами.':'Здесь появятся музеи, когда будут доступны данные.'}</T>
        <OfflineMap points={points} open={id=>router.push("/museum/"+id)}/>
        {status==='error'&&points.length>0&&<Btn title="Загрузить карту снова" kind="dark" onPress={()=>{setStatus('loading');setAttempt(n=>n+1)}}/>}
        <List>{museums.map((m,i)=><Row key={m.id} title={(i+1)+'. '+m.name} sub={m.address} onPress={()=>router.push(`/museum/${m.id}`)}/>)}</List>
      </ScrollView>}
      {status==='ready' && sel && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/museum/${sel.id}`)}
          style={{ position: 'absolute', left: 12, right: 12, bottom: insets.bottom + 16, padding: 14, borderRadius: radius.xl - 4, backgroundColor: c.bg, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{width:92,borderRadius:18,overflow:'hidden'}}><MuseumCover id={sel.id} height={94} compactCredit/></View>
          <View style={{ flex: 1 }}>
            <T v="h3">{sel.name}</T>
            <T v="small" color={c.muted} style={{ marginTop: 3 }}>
              {[sel.district, sel.dist != null ? formatDistance(sel.dist) : null, sel.connected ? audioguides(sel.tours ?? 1) : 'гид скоро'].filter(Boolean).join(' · ')}
            </T>
          </View>
          <ChevronRight size={20} color={c.muted} />
        </Pressable>
      )}
    </View>
  );
}
