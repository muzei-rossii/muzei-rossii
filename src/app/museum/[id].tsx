import {PlanButton} from '@/components/visit-plans';
import {Reveal} from '@/components/reveal';

import { TopScroll } from '@/components/top-scroll';
import * as Network from 'expo-network';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ChevronLeft,
  Compass,
  Download,
  ExternalLink,
  Frame,
  Heart,
  Headphones,
  ChevronRight,
  MapPin,
  MoreHorizontal,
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
import { Alert, Linking, Platform, Pressable, ScrollView, Share, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {PackUnavailable} from '@/components/pack-unavailable';
import { ThreadFeature } from '@/components/thread-feature';
import { MuseumCover } from '@/components/museum-cover';
import { MiniPlayer } from '@/components/mini-player';
import { Btn, Card, EmptyState, goBack, IconBtn, FavoriteButton, List, Loading, Row, T, Thumb } from '@/components/ui';
import { downloadPack, forgetPack, formatBytes, removePack, SITE_URL, useCatalog, usePack } from '@/lib/content';
import { formatDistance, openRoute, useGeo, withDistance } from '@/lib/geo';
import { audioguides, today, tourById } from '@/lib/museum';
import { useColors, useStore } from '@/lib/store';
import type { PackMuseum, CatalogMuseum } from '@/data/types';
import { radius } from '@/theme';
import { hasActiveThread, isThreadObject } from '@/lib/thread';

export default function MuseumScreen() {
  const c = useColors();
  const {width}=useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { id, here, offline: showOffline } = useLocalSearchParams<{ id: string; here?: string; offline?:string }>();
  const { state, addStamp, set, setDownload, toggleFavorite } = useStore();
  const marked=state.journal.some(j=>j.kind==='visit'&&j.mid===id&&j.date===new Date().toLocaleDateString('ru-RU'));
  const passport=<Card style={{marginVertical:12}}><Row icon={Frame} last title={marked?'Личная отметка в паспорте':'Отметить посещение'} sub="Самостоятельная отметка. Для подтверждённого визита нужен QR или код сотрудника." onPress={()=>{if(!marked)addStamp(id,'visit','Посещение');router.push('/collection/passport')}}/></Card>;
  const { catalog, reload: reloadCatalog } = useCatalog();
  const { geo } = useGeo(state.useLocation);
  const entry = catalog ? withDistance(catalog.museums, geo).find((m) => m.id === id) : undefined;
  const { pack, source, loading, reload } = usePack(entry?.connected === false ? undefined : id);
  const [more,setMore] = useState(false);
  const [offlineOpen,setOfflineOpen]=useState(showOffline==='1');
  const [dl, setDl] = useState<string | null>(null);

  useEffect(() => {
    if (entry?.connected) set({ lastMuseum: id });
  }, [entry?.connected, id, set]);

  if (!catalog || (entry?.connected !== false && loading && !pack)) return <PackUnavailable loading reload={reload}/>;

  const name = pack?.museum.name ?? entry?.name ?? 'Музей';
  const fav = state.favorites.some((f) => f.key === id);
  const downloaded = source === 'offline' ? state.downloads[id] : undefined;
  const offline = source === 'offline';
  const updateAvailable = offline && !!pack && (entry?.packVersion ?? 0) > pack.version;

  const heroHeight=width>=700?330:Math.min(300,width*.68);
  const hero = (
    <View style={{ height: heroHeight, overflow:"hidden", backgroundColor: c.photo }}>
      <Reveal zoom><MuseumCover id={id} photo={pack?.museum.cover??entry?.cover} height={heroHeight} large /></Reveal>
      <View pointerEvents="none" style={{position:'absolute',left:0,right:0,bottom:0,top:0}}>
       <View style={{flex:1,justifyContent:'flex-end',paddingHorizontal:20,paddingBottom:30}}>
        <T v="name" color="#FFFFFF" style={{fontSize:width>=700?44:name.length>35?24:32,lineHeight:width>=700?49:name.length>35?28:36,letterSpacing:-1}}>{name}</T>
       </View>
      </View>

    </View>
  );

  const actions=(
      <View style={{ position: 'absolute', top: insets.top + 6, width:'100%',maxWidth:900,paddingHorizontal:12,alignSelf:'center',zIndex:5, flexDirection: 'row', justifyContent: 'space-between' }} pointerEvents="box-none">
        <IconBtn icon={ChevronLeft} label="Назад" overlay onPress={goBack} />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn icon={Share2} label="Поделиться" overlay onPress={() => Share.share({ message: `${name}: ${SITE_URL}/m/${id}` }).catch(() => {})} />
          <FavoriteButton selected={fav} overlay onPress={() => toggleFavorite({ key: id, title: name, museumId: id })}
          />
        </View>
      </View>
  );

  /* ----- Музей без гида ----- */
  if (entry && !entry.connected) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollViewWithHero hero={hero}>
          
          <MuseumAddress address={entry.address} detail={entry.dist!=null?formatDistance(entry.dist):undefined} onRoute={()=>openRoute(entry.lat,entry.lon)}/>
          <VisitInfo museum={entry} expanded={more} onToggle={()=>setMore(!more)}/>
          <EmptyState icon={Info} title="У музея пока нет гида" text="Покажем адрес и маршрут. Гиды подключаем по очереди." />
          {!!entry.exhibitions?.length&&<Card style={{marginBottom:12}}><Row icon={Frame} title="Выставки" onPress={()=>router.push(`/exhibitions?museumId=${id}`)} last/></Card>}
          <PlanButton id={id}/>
        <T v="caption" color={c.muted}>Планы - будущие визиты. Сердечко - сохранить в избранное.</T>
        {passport}
        </ScrollViewWithHero>
        {actions}
      </View>
    );
  }

  /* ----- Нет интернета и музей ещё не открывали ----- */
  if (!pack) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <ScrollViewWithHero hero={hero}>
          
          <EmptyState icon={WifiOff} title="Нет интернета" text="Этот музей ещё не открывали на телефоне. Он загрузится, когда появится связь." action="Попробовать снова" onAction={reload} />
        </ScrollViewWithHero>
        {actions}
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

  const statusLine = [m.district, entry?.dist != null ? formatDistance(entry.dist) : null].filter(Boolean).join(' · ');

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollViewWithHero hero={hero}>
        
        <MuseumAddress address={m.address} detail={statusLine} onRoute={()=>openRoute(m.lat,m.lon)}/>
        <VisitInfo museum={m} expanded={more} onToggle={()=>setMore(!more)}/>
        {progress && progTour && progTour.stops[progress.index] && <Card style={{marginTop:8,flexDirection:'row',gap:10,alignItems:'center'}} onPress={()=>router.push(`/exhibit/${id}/${progTour.stops[progress.index]}?tour=${progTour.id}&i=${progress.index}`)}><View style={{flex:1}}><T v="caption" color={c.muted}>Продолжить экскурсию</T><T v="strong">{progTour.title} · {progress.index+1} из {progTour.stops.length}</T></View><ChevronRight color={c.text}/></Card>}
        <View style={{gap:10,marginTop:12}}>
          {pack.tours.some(t=>!!tourById(pack,t.id)) && <Btn title={progTour && progress && progTour.stops[progress.index] ? 'Выбрать другую экскурсию' : 'Выбрать экскурсию'} icon={Headphones} onPress={()=>router.push(`/tours/${id}`)} />}
          <Btn kind="dark" icon={ScanQrCode} title="Самостоятельный осмотр" sub="Каталог, номер, QR-код, фото" onPress={()=>{set({lastMuseum:id});router.push(`/find/${id}`);}}/>
        </View>
        {pack.exhibits.some(isThreadObject)&&<ThreadFeature resume={hasActiveThread(pack,state.threads[id])} onPress={()=>router.push(`/threads/${id}`)}/>}
        {!!exhibitions.length&&<Card style={{marginTop:12}}><Row last icon={Frame} title="Выставки" onPress={()=>router.push(`/exhibitions?museumId=${id}`)}/></Card>}
        <View style={{flexDirection:'row',gap:6,marginTop:12}}>
          <QuickAction icon={Download} title={offline?'Скачано':'Скачать'} onPress={()=>setOfflineOpen(!offlineOpen)}/>
          {guide&&<QuickAction icon={Users} title="Живой гид" onPress={()=>router.push(`/guide/${id}`)}/>}

        </View>
        {offlineOpen&&<Card style={{marginTop:8,gap:10}}><T v="h3">{offline?(Platform.OS==='web'?'Тексты скачаны':'Музей скачан'):'Читать без интернета'}</T><T color={c.muted}>{offline?('Версия '+pack.version+(Platform.OS==='web'?' · фото и внешнее аудио требуют интернет.':'')):(Platform.OS==='web'?'Без интернета: тексты и каталог. Фото и записи музея могут требовать связь.':'Будут сохранены тексты и медиа, которые музей добавил в пакет.')+' · '+(formatBytes(entry?.packBytes)||'размер уточняется')}</T>{offline?<><Btn title={updateAvailable?'Обновить':'Проверить обновления'} kind="dark" loading={!!dl} onPress={updateAvailable?startDownload:reloadCatalog}/><Btn title="Удалить скачанные данные" kind="dark" onPress={remove}/></>:<Btn title={dl||'Скачать'} loading={!!dl} onPress={startDownload}/>}</Card>}
        
        <PlanButton id={id}/>
        {passport}
        {pack.exhibits.some((e) => e.draft) && (
          <T v="small" color={c.muted} style={{ marginTop: 18 }}>
            Тексты пилотного музея черновые и ждут сверки с музеем.
          </T>
        )}
      </ScrollViewWithHero>
      <MiniPlayer />
      {actions}
    </View>
  );
}

function VisitInfo({museum,expanded,onToggle}:{museum:PackMuseum|CatalogMuseum;expanded:boolean;onToggle:()=>void}){
 const c=useColors();
 const fields=[['Режим работы',museum.hours],['Стоимость посещения',museum.price],['Правила посещения и пропускной режим',museum.access],['Доступность',museum.accessibility],['Контакты',museum.phone],['Дополнительная информация',museum.note]] as const;
 return <View style={{marginBottom:8}}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={onToggle} style={{minHeight:50,flexDirection:'row',alignItems:'center',gap:9,borderBottomWidth:1,borderColor:c.line}}>
   <Info size={19} color={c.text}/><View style={{flex:1,gap:3}}><T v="strong">Режим работы и правила посещения</T><T v="small" color={c.muted}>{museum.hours||'Режим работы уточняется'}{museum.access?' · Есть особые условия':''}</T></View><ChevronRight size={19} color={c.muted} style={{transform:[{rotate:expanded?'90deg':'0deg'}]}}/>
  </Pressable>
  {expanded&&<Card style={{marginTop:8,gap:10}}>{fields.map(([label,value])=><View key={label} style={{gap:3}}><T v="strong">{label}</T><T color={c.text2}>{value||'Музей пока не предоставил сведения'}</T></View>)}{museum.about&&<T color={c.text2}>{museum.about}</T>}{museum.phone&&<Row icon={Users} title="Позвонить в музей" onPress={()=>Linking.openURL('tel:'+museum.phone!.replace(/[^+0-9]/g,'')).catch(()=>{})}/>}{museum.ticketsUrl&&<Row icon={ExternalLink} title="Билеты и запись" onPress={()=>Linking.openURL(museum.ticketsUrl!).catch(()=>{})}/>} {museum.site&&<Row last icon={ExternalLink} title="Сайт музея" onPress={()=>Linking.openURL(museum.site!).catch(()=>{})}/>}</Card>}
 </View>;
}
// Address is informational, with a single, clearly labelled route action.
function MuseumAddress({address,detail,onRoute}:{address?:string;detail?:string;onRoute:()=>void}){
 const c=useColors();
 const {state}=useStore();
 const {width}=useWindowDimensions();
 return <View style={{flexDirection:width<360||state.largeText?'column':'row',alignItems:'center',gap:10,paddingVertical:12}}>
  <View style={{flex:width<360||state.largeText?undefined:1,flexDirection:'row',alignItems:'flex-start',gap:8,alignSelf:'stretch',paddingVertical:4}}><MapPin size={19} color={c.muted}/><View style={{flex:1,gap:4}}><T v="small">{address||'Адрес уточняется'}</T>{detail&&<T v="caption" color={c.muted}>{detail}</T>}</View></View>
  <Pressable accessibilityRole="button" accessibilityLabel="Как добраться" onPress={onRoute} style={({pressed})=>({flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,alignSelf:width<360||state.largeText?'stretch':'center',minHeight:44,paddingHorizontal:12,borderRadius:10,backgroundColor:c.surface2,opacity:pressed?.7:1})}><Navigation size={19} color={c.text}/><T v="caption">{width<360||state.largeText?'Как добраться':'Маршрут'}</T></Pressable>
 </View>;
}

function QuickAction({icon:Icon,title,onPress}:{icon:typeof Info;title:string;onPress:()=>void}){
 const c=useColors();
 return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({pressed})=>({flex:1,minHeight:64,alignItems:'center',justifyContent:'center',gap:5,padding:6,opacity:pressed?.65:1})}><Icon color={c.text} size={23} strokeWidth={1.65}/><T v="caption" style={{textAlign:'center'}} color={c.text2}>{title}</T></Pressable>;
}

function ScrollViewWithHero({ hero, children }: { hero: React.ReactNode; children: React.ReactNode }) {
  return (
    <TopScroll contentContainerStyle={{ paddingBottom: 32, width:'100%', maxWidth:900, alignSelf:'center' }} showsVerticalScrollIndicator={false}>
      {hero}
      <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>{children}</View>
    </TopScroll>
  );
}
