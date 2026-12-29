import {Reveal} from '@/components/reveal';
import {recommendations,visit} from '@/lib/thread';
import {Edition,Artifact} from '@/components/edition';
import { TopScroll } from '@/components/top-scroll';
import { ThreadFeature } from '@/components/thread-feature';
import { PackUnavailable } from '@/components/pack-unavailable';
import { Image } from 'expo-image';
import { router, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { ChevronDown, ChevronLeft, ChevronRight, Check, Heart, Image as ImageIcon, Info, List as ListIcon, Pause, Play, Share2, RotateCcw, RotateCw } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, EmptyState, goBack, IconBtn, FavoriteButton, T } from '@/components/ui';
import { Photo } from '@/data/types';
import { photoUri, recordingUri, prefetchPhotos, SITE_URL, usePack } from '@/lib/content';
import { exhibitById, exhibitMeta, exhibitText, tourById } from '@/lib/museum';
import { usePlayer } from '@/lib/player';
import { useColors, useStore } from '@/lib/store';
import { fonts, radius } from '@/theme';

const familyTasks:Record<string,string>={
 '105':'Представьте, что экран стал размером с открытку. Как всей семье увидеть изображение? Найдите подсказку в рассказе про линзу.',
 '106':'Придумайте название семейной передачи. Кто из вас станет ведущим, а кто будет гостем?',
 '108':'Выберите три предмета разных цветов. Какие из них было бы трудно различить на чёрно-белом экране?',
 '112':'Один из вас режиссёр, другой оператор. Покажите руками общий план и крупный план. Когда стоит переключить камеру?',
};
const RATES = [0.75, 1, 1.25, 1.5, 2];
const clock=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');

export default function ExhibitScreen() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { museumId, id, tour: tourId, i: iParam, autoplay, thread } = useLocalSearchParams<{ museumId: string; id: string; tour?: string; i?: string; autoplay?: string; thread?:string }>();
  const { pack, loading, reload } = usePack(museumId);
  const { state, saveProgress, markSeen, toggleFavorite, addStamp, set } = useStore();
  const player = usePlayer();
  const [settings, showSettings] = useState(false);
  const [full, setFull] = useState(false);
  useEffect(()=>setFull(false),[id]);
  const auto=state.autoAdvance;
  const setAuto=(value:boolean)=>set({autoAdvance:value});

  const e = pack ? exhibitById(pack, id) : undefined;
  const tour = React.useMemo(()=>{const t=pack?tourById(pack,tourId):undefined;return t?.stops.includes(id)?t:undefined;},[pack,tourId,id]);
  const index = tour ? Math.max(0, tour.stops.indexOf(id)) : -1;
  const nextId = tour ? tour.stops[index + 1] : undefined;
  const next = pack && nextId ? exhibitById(pack, nextId) : undefined;
  const key = `${museumId}/${id}`;
  const level = tour?.kids ? 'kid' : state.level;
  const text = e ? exhibitText(e, level) : '';
  const audioUri=e?recordingUri(museumId,e.audio?.[level]??(e.text.long===text?e.audio?.long:undefined)??(e.text.short===text?e.audio?.short:undefined)??(e.text.kid===text?e.audio?.kid:undefined)):undefined;
  const isCurrent = player.track?.key === key && player.track.text===e?.title+". "+text;

  // Отмечаем, где человек, и заранее грузим фото следующих остановок
  useEffect(() => {
    if (!pack || !e) return;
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
      audioUri,
      route: `/exhibit/${museumId}/${id}${tour ? `?tour=${tour.id}&i=${index}` : thread==='1'?'?thread=1':''}`,
    });

  const goNext = (withAudio = false) => {
    if (!tour) return;
    if (next) {player.close();router.replace(`/exhibit/${museumId}/${next.id}?tour=${tour.id}&i=${index + 1}${withAudio ? '&autoplay=1' : ''}`);}
    else if(!withAudio){
      const done=()=>{addStamp(museumId,'tour',tour.title,false,tour.id);saveProgress(museumId,null);player.close();router.replace(`/tour-complete/${museumId}/${tour.id}`);};
      if(Platform.OS==='web'){if(globalThis.confirm('Завершить экскурсию? Изученные экспонаты сохранятся в истории.'))done();}
      else Alert.alert('Завершить экскурсию?','Изученные экспонаты сохранятся в истории.',[{text:'Продолжить',style:'cancel'},{text:'Завершить',onPress:done}]);
    }
  };

  const previous=()=>{if(tour&&index>0){player.close();router.replace(`/exhibit/${museumId}/${tour.stops[index-1]}?tour=${tour.id}&i=${index-1}`);}};
  // Автозапуск: при «Дальше сам» следующий рассказ начинается после окончания текущего
  useEffect(() => {
    if (autoplay === '1' && e && !isCurrent) play();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplay, e?.id]);

  useFocusEffect(React.useCallback(()=>{
    player.onEnd.current=auto&&tour&&next&&isCurrent?()=>goNext(true):null;
    return ()=>{player.onEnd.current=null;};
  },[auto,tour,next,isCurrent,index,museumId]));

  if (!pack) return <PackUnavailable loading={loading} reload={reload} />;
  if (!e)
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 8, paddingHorizontal: 20 }}>
        <IconBtn icon={ChevronLeft} label="Назад" onPress={goBack} />
        <EmptyState icon={Info} title={`Экспоната № ${id} нет в гиде`} text="Проверьте номер на табличке или посмотрите все экспонаты музея." action="Все экспонаты" onAction={() => router.replace(`/gallery/${museumId}`)} />
      </View>
    );

  const fav = state.favorites.some((f) => f.key === key);
  const inThread=thread==='1';
  const studied=state.seen.includes(key);
  const leave=()=>{if(tour){player.close();router.dismissTo(`/museum/${museumId}`);}else if(router.canGoBack())goBack();else router.replace(inThread?`/threads/${museumId}`:`/museum/${museumId}`);};
  const favorite=()=>toggleFavorite({key,title:e.title,museumId,exhibitId:e.id});
  const share=()=>Share.share({ message: `${e.title}: ${SITE_URL}/e/${museumId}/${e.id}` }).catch(()=>{});
  const advanceThread=()=>{markSeen(key);const active=state.threads[museumId];if(active){const option=recommendations(pack,active,{favorites:state.favorites.filter(f=>f.museumId===museumId&&f.exhibitId).map(f=>f.exhibitId!)}).find(x=>x.exhibit.id===id);if(option)set({threads:{...state.threads,[museumId]:visit(active,option)}});}player.close();router.dismissTo(`/threads/${museumId}`);};
  const playing=isCurrent&&player.playing;
  const canSeek=isCurrent&&player.canSeek;
  const long = text.length > 320 && level==='short';
  const shown = full || !long ? text : `${text.slice(0, 300).replace(/\s+\S*$/, '')}…`;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{paddingTop:insets.top+4,backgroundColor:c.surface,borderBottomWidth:1,borderColor:c.line}}>
        <View style={{width:'100%',maxWidth:760,alignSelf:'center',paddingHorizontal:10,paddingBottom:8,flexDirection:'row',alignItems:'center',gap:6}}>
          <IconBtn icon={ChevronLeft} label="Назад" onPress={leave}/>
          <View style={{flex:1,minWidth:0,gap:3}}>
            <T v="caption" color={c.muted} numberOfLines={1}>{tour?tour.title:inThread?'Нити истории':pack.museum.name}</T>
            <T v="strong" numberOfLines={1}>{tour?`Остановка ${index+1} из ${tour.stops.length}`:inThread?'Связанный предмет':'Экспонат'}</T>
            {tour&&<View style={{flexDirection:'row',gap:tour.stops.length>28?0:3}}>{tour.stops.map((stop,n)=><View key={n} style={{flex:1,height:4,borderRadius:2,backgroundColor:n<=index?c.accent:c.line}}/>)}</View>}
          </View>
          {tour?<IconBtn icon={ListIcon} label="Список остановок" onPress={()=>router.replace(`/stops/${museumId}/${tour.id}?i=${index}`)}/>:<FavoriteButton selected={fav} onPress={favorite}/>}
        </View>
      </View>
      <TopScroll key={key} contentContainerStyle={{paddingBottom:30,width:'100%',maxWidth:700,alignSelf:'center'}} showsVerticalScrollIndicator={false}>
        <View style={{marginHorizontal:16,marginTop:14,borderRadius:16,overflow:"hidden"}}><Reveal key={id} zoom>{e.photos.length?<Photos museumId={museumId} photos={e.photos} />:<Artifact id={id}/>}</Reveal></View>
        <View style={{ paddingHorizontal: 20, paddingTop: 14 }}>
          <T v="caption" color={c.muted} style={{ fontSize: 14 }}>
            {exhibitMeta(pack, e)}
          </T>
          {e.available===false&&<T color={c.danger}>Сейчас предмет недоступен для осмотра. Описание можно прочитать.</T>}
          {e.visitKind==='story'&&<T color={c.muted}>Справка для экскурсии, не отдельный предмет в зале.</T>}
          {e.visitKind==='external'&&<T color={c.muted}>Этот объект находится вне музейной экспозиции.</T>}
          <View style={{flexDirection:'row',alignItems:'center',gap:4,marginTop:6}}>
            <T v="name" style={{flex:1,fontSize:28,lineHeight:34}}>{e.title}</T>
            {tour&&<FavoriteButton selected={fav} onPress={favorite}/>}
            <IconBtn icon={Share2} label="Поделиться" onPress={share}/>
          </View>
          <View style={{marginTop:8,paddingVertical:12}}><T v="reading">
            {isCurrent && !audioUri ? (text.match(/[^.!?…]+[.!?…]*\s*/g)||[]).map((s,i,a)=><T key={i} v="reading" color={i===player.sentenceIndex-((player.track!.text.match(/[^.!?…]+[.!?…]*\s*/g)?.length??a.length)-a.length)?c.accent:c.text}>{s}</T>) : shown}
          </T>
          {long && !isCurrent && (
            <Pressable onPress={() => setFull(!full)} hitSlop={8}>
              <T v="strong" style={{ marginTop: 10, textDecorationLine: 'underline', fontSize: 15 }}>
                {full ? 'Свернуть' : 'Читать полностью'}
              </T>
            </Pressable>
          )}
          </View>
          {level === 'kid' && e.question ? (
            <View style={{ marginTop: 16, padding: 14, borderRadius: radius.l, backgroundColor: c.surface }}>
              <T v="caption" color={c.muted}>
                {tour?.kids ? 'Семейное задание' : 'Вопрос'}
              </T>
              <T v="body" style={{ marginTop: 4 }}>
                {tour?.kids && museumId==='tv' ? familyTasks[id] || e.question : e.question}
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
          {!inThread&&<View style={{marginTop:12}}><Btn title={studied?'Экспонат изучен':'Отметить изученным'} icon={Check} disabled={studied} kind="dark" onPress={()=>markSeen(key)}/></View>}
          {!tour&&!inThread&&e.visitKind==='object'&&(e.tags?.length??0)>0&&<ThreadFeature exhibit onPress={()=>router.push(`/threads/${museumId}?from=${id}`)}/>}
          {audioUri&&<T v="caption" color={c.muted}>Есть запись музея. Если она не загрузится, приложение прочитает текст голосом устройства.</T>}
          {e.draft&&<T v="small" color={c.muted} style={{marginTop:14}}>Черновой текст, ждёт сверки с музеем.</T>}
        </View>
      </TopScroll>

      {/* Панель не перекрывает текст и не меняет расположение при включении звука. */}
      <View style={{backgroundColor:c.surface,borderTopWidth:1,borderColor:c.line,paddingBottom:insets.bottom+8}}>
        <View style={{width:'100%',maxWidth:700,alignSelf:'center',paddingHorizontal:14,paddingTop:9,gap:5}}>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
            <T v="caption" color={c.muted} style={{flex:1}}>{isCurrent&&player.timing?clock(player.timing.current)+' / '+clock(player.timing.total):isCurrent?(playing?'Идёт рассказ':player.progress>=1?'Рассказ завершён':'Пауза'):'Аудиорассказ'}</T>
            <Pressable accessibilityRole="button" accessibilityState={{expanded:settings}} onPress={()=>showSettings(!settings)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:6}}>
              <T v="strong">{settings?'Скрыть':'Аа · Настройки'}</T>
            </Pressable>
          </View>
          {settings&&<View style={{gap:4}}>
            <View style={{flexDirection:'row',gap:6}}>
              {['Обычный','Крупный','Очень крупный'].map((label,i)=>{
                const selected=i===(state.customReading?(state.extraReading?2:state.largeReading?1:0):state.largeText?1:0);
                return <Pressable key={label} accessibilityRole="button" accessibilityLabel={'Текст: '+label} accessibilityState={{selected}} onPress={()=>set({customReading:true,largeReading:i===1,extraReading:i===2})} style={{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',backgroundColor:selected?c.accent:c.surface2,borderRadius:12}}>
                  <T v="caption" style={{textAlign:'center'}} color={selected?c.onAccent:c.text}>{label}</T>
                </Pressable>;
              })}
            </View>
            <View style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between'}}>
            <Pressable accessibilityRole="button" accessibilityLabel="Скорость речи" onPress={()=>player.setRate(RATES[(RATES.indexOf(player.rate)+1)%RATES.length])} style={{paddingHorizontal:8,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:c.surface2}}>
              <T v="strong">Скорость {String(player.rate).replace('.',',')}×</T>
            </Pressable>
            {tour&&<Pressable accessibilityRole="switch" accessibilityLabel="Автопереход" accessibilityHint="После рассказа автоматически открыть следующую остановку" aria-checked={auto} accessibilityState={{checked:auto}} onPress={()=>setAuto(!auto)} style={{flexDirection:'row',alignItems:'center',gap:7,minHeight:44,paddingLeft:4}}>
              <T v="caption" color={c.text}>Автопереход {auto?'включён':'выключен'}</T>
              <View style={{width:38,height:23,borderRadius:13,backgroundColor:auto?c.accent:c.line,padding:3,justifyContent:'center',alignItems:auto?'flex-end':'flex-start'}}><View style={{width:17,height:17,borderRadius:9,backgroundColor:auto?c.onAccent:c.muted}}/></View>
            </Pressable>}
            </View>
          </View>}
          <View accessibilityRole="progressbar" accessibilityLabel="Прогресс аудиорассказа" accessibilityValue={{min:0,max:100,now:Math.round((isCurrent?player.progress:0)*100)}} style={{height:5,borderRadius:3,backgroundColor:c.line}}>
            <View style={{height:5,borderRadius:3,backgroundColor:c.accent,width:`${(isCurrent?player.progress:0)*100}%`}}/>
          </View>
          <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6,minHeight:54}}>

            <View style={{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:width<360?5:12}}>
              {[-15,0,15].map(delta=>delta===0?<Pressable key={delta} accessibilityRole="button" accessibilityLabel={playing?'Пауза':'Слушать рассказ'} onPress={()=>isCurrent?player.toggle():play()} style={{width:58,height:58,borderRadius:29,backgroundColor:c.accent,alignItems:'center',justifyContent:'center'}}>
                {playing?<Pause size={23} color={c.onAccent} fill={c.onAccent}/>:<Play size={23} color={c.onAccent} fill={c.onAccent}/>}
              </Pressable>:<Pressable key={delta} accessibilityRole="button" accessibilityLabel={delta<0?'Назад на 15 секунд':'Вперёд на 15 секунд'} accessibilityState={{disabled:!canSeek}} disabled={!canSeek} onPress={()=>player.seek(delta)} style={{width:width<360?44:48,minHeight:48,alignItems:'center',justifyContent:'center',opacity:canSeek?1:.4}}>
                {delta<0?<RotateCcw color={c.text} size={19}/>:<RotateCw color={c.text} size={19}/>}<T v="caption" color={c.muted}>15 с</T>
              </Pressable>)}
            </View>
            
          </View>
          {tour&&<T v="caption" color={c.muted}>Автопереход {auto?'включён':'выключен'}</T>}
           {tour&&next&&<T v="caption" numberOfLines={2} color={c.text2}>Далее · {next.title}{next.visitKind==='story'?' (справка)':next.visitKind==='external'?' (объект вне музея)':''}</T>}
          {tour&&<View style={{flexDirection:'row',gap:8,paddingTop:4}}>
            <Btn title="Предыдущий" kind="dark" disabled={index===0} onPress={previous} style={{flex:1,minHeight:48,paddingHorizontal:5}}/>
            <Btn title={next?'Дальше':'Завершить'} onPress={()=>goNext(!!next&&auto&&playing)} style={{flex:1,minHeight:48,paddingHorizontal:6}}/>
          </View>}
          {inThread&&<Btn title={state.threads[museumId]?.visited.includes(id)?'К маршруту':'Продолжить нить'} kind="thread" onPress={advanceThread} style={{minHeight:48}}/>}
        </View>
      </View>
    </View>
  );
}

// Фото целиком на тёмном фоне: горизонтальное во всю ширину, вертикальное по высоте
function Photos({ museumId, photos }: { museumId: string; photos: Photo[] }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 700);
  const H = photos.length ? Math.min(470,w*1.08) : 110;
  const [page, setPage] = useState(0);
  if (!photos.length)
    return (
      <View style={{ height: H, backgroundColor: c.surface2, alignItems: 'center', justifyContent: 'flex-end',paddingBottom:12 }}>
        <T v="caption" color={c.muted} style={{ marginTop: 12 }}>
          Фото пока не предоставлено музеем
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

