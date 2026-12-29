import {demoCode} from '@/lib/discovery';
import {ThreadPhoto} from '@/components/thread-photo';
import {Edition,Artifact} from '@/components/edition';
import { TopScroll } from '@/components/top-scroll';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Camera as CameraIcon, Delete, ScanQrCode, Hash, Image as ImageIcon, ChevronDown } from 'lucide-react-native';
import React, { useCallback, useRef, useState, useEffect } from 'react';
import { File } from 'expo-file-system';
import { Image, Platform, Pressable, ScrollView, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MuseumCover } from '@/components/museum-cover';
import { Btn, EmptyState, List, Row, Segmented, T, Thumb, Header, goBack } from '@/components/ui';
import { SITE_URL, useCatalog, usePack } from '@/lib/content';
import { exhibitById } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import { fonts, radius } from '@/theme';

import { isThreadObject } from '@/lib/thread';
import { parseCode, parseManualId } from '@/lib/qr';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export default function Camera({contextMuseum}: {contextMuseum?:string} = {}) {
  const c = useColors();
  const {height}=useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { state, set } = useStore();
  const { catalog } = useCatalog();
  const params=useLocalSearchParams<{thread?:string;museum?:string}>();
  const scoped=params.thread==='1'&&!!params.museum;
  const [selectedMuseum,setSelectedMuseum]=useState(contextMuseum??params.museum);
  const contextual=!!contextMuseum||!!params.museum;
  const museumId = scoped?params.museum:contextual?selectedMuseum:state.lastMuseum;
  const back=()=>{if(router.canGoBack())goBack();else router.replace(contextMuseum?('/museum/'+contextMuseum) as any:'/home');};
  const { pack } = usePack(museumId);
  const [mode, setMode] = useState<'num' | 'qr' | 'photo'>(scoped?'photo':'num');
  const [code, setCode] = useState('');
  const [textCode,setTextCode]=useState(false);
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      if(scoped)setMode('photo');
      return () => setFocused(false);
    }, [scoped,museumId])
  );

  const buzz = () => Platform.OS !== 'web' && Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});

  const openCode = (raw: string,manual=false) => {
    const story=demoCode(raw.trim(),SITE_URL);
    if(!manual&&story&&!scoped){setError('');setCode('');router.push(story as any);return;}
    const visit=raw.trim().startsWith(SITE_URL+'/visit/')?raw.trim().slice(SITE_URL.length).match(/^\/visit\/([a-z0-9_-]+)\/([a-f0-9]{32})$/i):null;
    if(!manual&&visit&&!scoped){setError('');setCode('');router.push('/visit/'+visit[1]+'/'+visit[2] as any);return;}
    const manualId=manual?parseManualId(raw):null;
    const p = manual?(manualId?{museumId:undefined,exhibitId:manualId}:null):parseCode(raw, SITE_URL);
    const fail = (message: string) => { setError(message); buzz(); };
    if(scoped && p?.museumId && p.museumId!==museumId)return fail('Этот QR-код относится к другому музею. Нить остаётся в выбранном музее.');
    if (!p) return fail(manual?'Введите номер или код экспоната с таблички.':'Это не QR-код музея. Попробуйте другой код.');
    if (p.museumId && !catalog?.museums.some((m) => m.id === p.museumId && m.connected)) return fail('Музей не подключён к гиду.');
    if (p.museumId && !p.exhibitId) {
      if(scoped)return fail('Наведите камеру на QR-код предмета, а не музея.');
      setError('');
      setCode('');
      set({ lastMuseum: p.museumId });
      router.push(`/museum/${p.museumId}?here=1`);
      return;
    }
    const mid = p.museumId ?? museumId;
    if (!mid || !p.exhibitId) return fail('Для номера экспоната сначала выберите музей.');
    if ((mid === museumId && pack && !exhibitById(pack, p.exhibitId)) || (mid!==museumId && catalog?.museums.find(m=>m.id===mid)?.exhibits && !catalog.museums.find(m=>m.id===mid)?.exhibits?.some(e=>e.id===p.exhibitId))) {
      setError(`Экспоната № ${p.exhibitId} нет в гиде. Проверьте номер на табличке.`);
      buzz();
      return;
    }
    setError('');
    set({ lastMuseum: mid });
    if(scoped){
      if(!pack?.exhibits.some(e=>e.id===p.exhibitId&&isThreadObject(e)))return fail('Этот предмет пока не участвует в нити.');
      router.replace(`/threads/${mid}?from=${p.exhibitId}`);
    }else router.push(`/exhibit/${mid}/${p.exhibitId}`);
  };

  /* Камера без музея: номера на табличках свои в каждом музее */
  if (!museumId && mode !== 'qr') {
    const connected = catalog?.museums.filter((m) => m.connected) ?? [];
    return (
      <TopScroll style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{paddingTop:insets.top+12,paddingHorizontal:20,width:'100%',maxWidth:720,alignSelf:'center',gap:12}}>
        {contextual&&<Header title="Самостоятельный осмотр" onBack={back}/>}
        {!contextual&&<Edition title="Найти экспонат" kind="camera"/>}
        <Btn title="Сканировать QR-код" onPress={() => { setError(''); setMode('qr'); }} />
        <EmptyState icon={ScanQrCode} title="Выберите музей для поиска" text="В музее можно искать по номеру или фото." />
        <List>
          {connected.map((m, i) => (
            <Row key={m.id} title={m.name} sub={m.district} thumb={<View style={{width:76,borderRadius:10,overflow:'hidden'}}><MuseumCover id={m.id} photo={m.cover} height={72} compactCredit/></View>} onPress={() => {setSelectedMuseum(m.id);set({ lastMuseum: m.id });}} last={i === connected.length - 1} />
          ))}
        </List>
      </TopScroll>
    );
  }

  const manualCode = parseManualId(code);
  const found = pack && manualCode ? exhibitById(pack, manualCode) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: contextual?0:insets.top + 12,width:'100%',maxWidth:720,alignSelf:'center' }}>
      {contextual&&<Header title="Самостоятельный осмотр" onBack={back}/>}
      <View style={{ paddingHorizontal: 20 }}>
        {!contextual&&<T v="name" style={{marginVertical:8}}>Найти экспонат</T>}
        <Segmented<'num' | 'qr' | 'photo'>
          items={[
            { id: 'num', title: 'Номер' },
            { id: 'qr', title: 'QR-код' },
            { id: 'photo', title: pack?.exhibits.some(e=>e.photos.length)?'Фото':'Описание' },
          ]}
          value={mode}
          onChange={(next) => { setError(''); setMode(next); }}
        />
        {museumId&&!scoped&&mode!=='photo'&&<Pressable accessibilityRole="button" onPress={()=>router.push(`/gallery/${museumId}`)} style={{minHeight:44,justifyContent:'center'}}>
          <T v="strong" color={c.text} style={{textDecorationLine:"underline"}}>Выбрать из каталога</T>
        </Pressable>}
        {contextMuseum?<T v="caption" color={c.muted} style={{marginTop:10,marginBottom:8}}>{pack?.museum.name??'Выбранный музей'}</T>:<Pressable accessibilityRole="button" accessibilityLabel="Выбрать другой музей" onPress={()=>{if(scoped){router.replace(`/threads/${museumId}`);return;}setSelectedMuseum(undefined);set({lastMuseum:undefined});setMode('num');setCode('');setError('');}} style={{minHeight:44,flexDirection:'row',alignItems:'center',gap:6}}>
          <T v="small" color={c.text2} style={{flex:1}}>{pack?.museum.name??'Музей не выбран'}</T><T v="caption" color={c.accent}>{scoped?'К нитям':'Сменить'}</T><ChevronDown size={16} color={c.muted}/>
        </Pressable>}
      </View>

      {mode === 'photo' && museumId ? (
        <TopScroll style={{flex:1}} contentContainerStyle={{padding:20,paddingBottom:24}}>{focused&&pack&&<ThreadPhoto museumId={museumId} variant={scoped?'thread':'lookup'} objects={scoped?pack.exhibits.filter(isThreadObject):pack.exhibits} onCancel={()=>scoped?router.replace(`/threads/${museumId}`):setMode('num')} onSelect={e=>openCode(e.id,true)}/>}</TopScroll>
      ) : mode === 'num' ? (
        <>
        <TopScroll style={{flex:1}} contentContainerStyle={{paddingHorizontal:20,paddingBottom:16}}>
          <View style={{ marginTop: 6, minHeight: height<720?54:72, backgroundColor:c.surface,borderRadius:22,paddingHorizontal:18,borderWidth:1,borderColor:c.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <TextInput accessibilityLabel="Номер экспоната" value={code} onChangeText={value=>{setCode(value);
              if (/[^0-9]/.test(value)) setTextCode(true);
              setError(value && !parseManualId(value) ? 'Используйте латинские буквы и цифры. Внутри кода допустимы дефис и подчёркивание. До 64 знаков.' : '');}} inputMode={textCode?'text':'numeric'} keyboardType={textCode?'default':'number-pad'} autoCapitalize="none" autoCorrect={false} showSoftInputOnFocus={textCode} placeholder={textCode?'Код':'№'} placeholderTextColor={c.muted} onSubmitEditing={()=>code&&openCode(code,true)} style={{flex:1,minWidth:95,fontFamily:fonts.bold,fontSize:textCode?20:38,color:c.text,padding:0}}/>
            <T v="small" color={c.muted} style={{ flex: 1, textAlign: 'right', marginLeft: 12 }} numberOfLines={2}>
              {found?.title ?? ''}
            </T>
          </View>
          <T v="small" color={error ? c.danger : c.muted} style={{ minHeight: 22, marginTop: 6 }}>
            {error || (scoped?'Введите код предмета с таблички.':'Введите номер или код с таблички. Если его нет, откройте каталог.')}
          </T>
          <Btn kind="dark" title={textCode?'Цифровая клавиатура':'Ввести буквенный код'} onPress={()=>{setCode('');setError('');setTextCode(!textCode)}}/>
          {!textCode&&<View style={{gap: 8, marginTop: 6}}>
            {[0,3,6,9].map(start=><View key={start} style={{flexDirection:'row',gap:8}}>
            {KEYS.slice(start,start+3).map((k, i) => (
              <Pressable
                key={i}
                disabled={!k}
                accessibilityRole="button" accessibilityLabel={k === '⌫' ? 'Стереть' : k}
                onPress={() => {
                  setError('');
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  setCode((s) => (k === '⌫' ? s.slice(0, -1) : s.length < 64 ? s + k : s));
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  height: height<720?44:54,
                  borderRadius: radius.m,
                  backgroundColor: k ? (pressed ? c.line : c.surface2) : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                })}>
                {k === '⌫' ? <Delete size={24} color={c.text} /> : <T style={{ fontFamily: fonts.semi, fontSize: 24 }}>{k}</T>}
              </Pressable>
            ))}
            </View>)}
          </View>}
        </TopScroll>
        <View style={{paddingHorizontal:20,paddingTop:8,paddingBottom:insets.bottom+10,backgroundColor:c.bg,borderTopWidth:1,borderColor:c.line}}><Btn title="Открыть экспонат" disabled={!manualCode} onPress={()=>openCode(code,true)}/></View>
        </>
      ) : (
        <>
          {!!error && <T color={c.danger} style={{ marginHorizontal: 20, marginTop: 10 }}>{error}</T>}
          <QrPane active={focused && mode === 'qr'} onCode={s=>openCode(s)} />
        </>
      )}
    </View>
  );
}

function QrPane({ active, onCode }: { active: boolean; onCode: (s: string) => void }) {
  const c = useColors();
  const [permission, requestPermission] = useCameraPermissions();
  const lock = useRef(false);
  const [cameraError,setCameraError]=useState('');
  useEffect(()=>{if(!active){lock.current=false;setCameraError('');}},[active]);
  if (!permission) return <T style={{padding:20}}>Проверяем доступ к камере…</T>;
  if (!permission.granted)
    return (
      <TopScroll contentContainerStyle={{padding:20}}>
        <View style={{backgroundColor:c.surface,borderRadius:24,borderWidth:1,borderColor:c.line,padding:24,alignItems:"center",gap:16}}><ScanQrCode size={84} color={c.accent} strokeWidth={1.2}/><T v="name" style={{textAlign:"center"}}>Сканировать QR-код</T><T v="body" color={c.text2} style={{textAlign:"center"}}>
          Чтобы считать QR-код у экспоната, разрешите доступ к камере. Снимки никуда не отправляются.
        </T>
        {permission.canAskAgain?<Btn title="Разрешить камеру" style={{ marginTop: 16 }} onPress={requestPermission} />:<T color={c.muted}>Доступ запрещён в настройках устройства. Используйте номер экспоната.</T>}</View>
      </TopScroll>
    );
  return (
    <View style={{ flex: 1, margin: 20, borderRadius: radius.xl, overflow: 'hidden', backgroundColor: '#1A1A1A' }}>
      {active && (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          onMountError={()=>setCameraError('Камера недоступна. Введите номер экспоната.')}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (lock.current) return;
            lock.current = true;
            onCode(data);
            setTimeout(() => (lock.current = false), 2000);
          }}
        />
      )}
      <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: '66%', maxWidth:220, aspectRatio:1, borderRadius: 24, borderWidth: 3, borderColor: '#FFFFFF' }} />
        <T v="small" color="#FFFFFF" style={{ marginTop: 14, textAlign: 'center', paddingHorizontal: 24 }}>
          {cameraError||'Наведите камеру на QR-код'}
        </T>
      </View>
    </View>
  );
}

