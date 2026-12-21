import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { Delete, ScanQrCode, Camera as CameraIcon, Flashlight, FlashlightOff } from 'lucide-react-native';
import React, { useCallback, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Image } from 'expo-image';
import { Btn, EmptyState, List, Row, Segmented, T, Thumb } from '@/components/ui';
import { SITE_URL, useCatalog, usePack } from '@/lib/content';
import { exhibitById } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { fonts, radius } from '@/theme';

import { parseCode } from '@/lib/qr';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export default function Camera() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { state, set } = useStore();
  const { catalog } = useCatalog();
  const museumId = state.lastMuseum;
  const { pack } = usePack(museumId);
  const [mode, setMode] = useState<'num' | 'qr' | 'photo'>(museumId ? 'num' : 'qr');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  const buzz = () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

  const openCode = (raw: string) => {
    const p = parseCode(raw, SITE_URL);
    const fail = (message: string) => { setError(message); buzz(); };
    if (!p) return fail('Это не QR-код музея. Попробуйте другой код.');
    if (p.museumId && catalog && !catalog.museums.some((m) => m.id === p.museumId && m.connected)) return fail('Музей не подключён к гиду.');
    if (p.museumId && !p.exhibitId) {
      setError('');
      setCode('');
      set({ lastMuseum: p.museumId });
      router.push(`/museum/${p.museumId}?here=1`);
      return;
    }
    const mid = p.museumId ?? museumId;
    if (!mid || !p.exhibitId) return fail('Для номера экспоната сначала выберите музей.');
    if (mid === museumId && pack && !exhibitById(pack, p.exhibitId)) {
      setError(`Экспоната № ${p.exhibitId} нет в гиде. Проверьте номер на табличке.`);
      buzz();
      return;
    }
    setError('');
    setCode('');
    set({ lastMuseum: mid });
    router.push(`/exhibit/${mid}/${p.exhibitId}`);
  };

  /* Камера без музея: номера на табличках свои в каждом музее */
  if (!museumId && mode === 'num') {
    const connected = catalog?.museums.filter((m) => m.connected) ?? [];
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12, paddingHorizontal: 20, width: '100%', maxWidth: 720, alignSelf:'center' }}>
        <T v="title" style={{marginBottom:14}}>Камера</T>
        <Btn title="Сканировать QR-код" onPress={() => { setError(''); setMode('qr'); }} />
        <EmptyState icon={ScanQrCode} title="Сначала выберите музей" text="Номера на табличках свои в каждом музее. QR-код на входе в музей откроет его сам." />
        <List>
          {connected.map((m, i) => (
            <Row key={m.id} title={m.name} sub={m.district} thumb={<Thumb museumId={m.id} />} onPress={() => set({ lastMuseum: m.id })} last={i === connected.length - 1} />
          ))}
        </List>
      </View>
    );
  }

  const found = pack && code ? exhibitById(pack, code) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12, width:'100%', maxWidth:720, alignSelf:'center' }}>
      <View style={{ paddingHorizontal: 20 }}>
        <T v="title" style={{marginBottom:14}}>Камера</T>
        <Segmented
          items={[
            { id: 'num', title: 'Номер' },
            { id: 'qr', title: 'QR-код' },
            { id: 'photo', title: 'Фото' },
          ]}
          value={mode}
          onChange={(next) => { setError(''); setMode(next); }}
        />
        <Pressable onPress={() => { set({ lastMuseum: undefined }); setMode('num'); setCode(''); setError(''); }} hitSlop={6}>
          <T v="small" color={c.text2} style={{ marginTop: 16, fontSize: 15 }}>
            {pack?.museum.name ?? (museumId ? 'Музей' : 'Музей не выбран')} · <T v="small" style={{ textDecorationLine: 'underline', fontSize: 15 }}>другой музей</T>
          </T>
        </Pressable>
      </View>

      {mode === 'num' ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{paddingHorizontal:20,paddingBottom:12}}>
          <View style={{ marginTop: 10, height: 76, borderBottomWidth: 2, borderBottomColor: c.text, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T style={{ fontFamily: fonts.bold, fontSize: 44, letterSpacing: 3, color: code ? c.text : c.line }}>{code || '000'}</T>
            <T v="small" color={c.muted} style={{ flex: 1, textAlign: 'right', marginLeft: 12 }} numberOfLines={2}>
              {found?.title ?? ''}
            </T>
          </View>
          <T v="small" color={error ? c.danger : c.muted} style={{ minHeight: 38, marginTop: 8 }}>
            {error || 'Номер написан на табличке у экспоната'}
          </T>
          <Btn title={found ? `Слушать № ${code}` : 'Открыть экспонат'} disabled={!code} onPress={() => openCode(code)} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
            {KEYS.map((k, i) => (
              <Pressable
                key={i}
                disabled={!k}
                accessibilityLabel={k === '⌫' ? 'Стереть' : k}
                onPress={() => {
                  setError('');
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setCode((s) => (k === '⌫' ? s.slice(0, -1) : s.length < 5 ? s + k : s));
                }}
                style={({ pressed }) => ({
                  width: '31.5%',
                  height: 56,
                  borderRadius: radius.m,
                  backgroundColor: k ? (pressed ? c.line : c.surface2) : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                })}>
                {k === '⌫' ? <Delete size={24} color={c.text} /> : <T style={{ fontFamily: fonts.semi, fontSize: 24 }}>{k}</T>}
              </Pressable>
            ))}
          </View>
        </ScrollView>
      ) : mode === 'photo' ? (
        <PhotoPane active={focused} onManual={()=>setMode('num')} />
      ) : (
        <>
          {!!error && <T color={c.danger} style={{ marginHorizontal: 20, marginTop: 10 }}>{error}</T>}
          <QrPane active={focused && mode === 'qr'} onCode={openCode} />
        </>
      )}
    </View>
  );
}

function QrPane({ active, onCode }: { active: boolean; onCode: (s: string) => void }) {
  const c = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const lock = useRef(false);
  const [torch,setTorch]=useState(false);
  if (!permission) return null;
  if (!permission.granted)
    return (
      <View style={{ padding: 20, gap:12 }}>
        <View style={{height:140,backgroundColor:c.surface,borderRadius:radius.xl,alignItems:'center',justifyContent:'center'}}><ScanQrCode color={c.muted} size={76} strokeWidth={1.2}/></View>
        <T v="body" color={c.text2}>
          Чтобы считать QR-код у экспоната, разрешите доступ к камере. Снимки никуда не отправляются.
        </T>
        <Btn title="Разрешить камеру" style={{ marginTop: 16 }} onPress={requestPermission} />
      </View>
    );
  return (
    <View style={{ flex: 1, margin: 20, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#1A1A1A' }}>
      {active && (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          enableTorch={torch}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (lock.current) return;
            lock.current = true;
            onCode(data);
            setTimeout(() => (lock.current = false), 2000);
          }}
        />
      )}
      {Platform.OS !== 'web' && <Pressable accessibilityLabel={torch?'Выключить фонарик':'Включить фонарик'} onPress={()=>setTorch(!torch)} style={{position:'absolute',top:14,right:14,backgroundColor:'#0009',padding:12,borderRadius:24}}>{torch?<FlashlightOff color="white"/>:<Flashlight color="white"/>}</Pressable>}
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: '70%', maxWidth: 240, aspectRatio: 1, borderRadius: 24, borderWidth: 3, borderColor: '#FFFFFF' }} />
        <T v="small" color="#FFFFFF" style={{ marginTop: 14, textAlign: 'center', paddingHorizontal: 24 }}>
          Код на входе откроет музей, код на табличке откроет экспонат
        </T>
      </View>
    </View>
  );
}

function PhotoPane({active,onManual}:{active:boolean;onManual:()=>void}) {
  const c=useColors();
  const [permission,request]=useCameraPermissions();
  const ref=useRef<CameraView>(null);
  const [photo,setPhoto]=useState<string>();
  const [ready,setReady]=useState(false),[error,setError]=useState('');
  return <ScrollView style={{flex:1}} contentContainerStyle={{padding:20,gap:12}}>
    <T v="small" color={c.muted}>Распознавание по фото пока не подключено. Можно сделать снимок для просмотра или открыть экспонат по номеру.</T>
    {!permission?.granted ? <Btn title="Разрешить камеру" onPress={()=>request()}/> : <>
      <View style={{height:260,overflow:'hidden',borderRadius:radius.xl,backgroundColor:c.surface}}>
        {photo ? <Image source={{uri:photo}} style={{width:'100%',height:'100%'}} contentFit="contain"/> : active && <CameraView ref={ref} style={{flex:1}} facing="back" onCameraReady={()=>setReady(true)} />}
      </View>
      {photo ? <Btn title="Удалить снимок" kind="dark" onPress={()=>{setPhoto(undefined);setReady(false);}}/> : <Btn title="Сделать фото" icon={CameraIcon} disabled={!ready} onPress={async()=>{try{const p=await ref.current?.takePictureAsync({quality:0.6});if(p?.uri)setPhoto(p.uri);}catch{setError('Не удалось сделать снимок. Попробуйте ещё раз.');}}}/>}
    </>}
    {!!error && <T color={c.danger}>{error}</T>}
    <Btn title="Ввести номер экспоната" kind="dark" onPress={onManual}/>
  </ScrollView>;
}
