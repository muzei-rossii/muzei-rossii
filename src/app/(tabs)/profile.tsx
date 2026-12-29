import {useBackendReady} from '@/lib/backend';
import {Edition,Artifact} from '@/components/edition';
import { TopScroll } from '@/components/top-scroll';
import Constants from 'expo-constants';
import {router} from 'expo-router';
import { User, Info, SlidersHorizontal } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert, Platform, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppUpdate } from '@/components/app-update';
import { Btn, Card, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { Level, LEVELS } from '@/data/types';
import { clearContentCache, useCatalog } from '@/lib/content';
import { forgetLocation, locate } from '@/lib/geo';
import { usePlayer } from '@/lib/player';
import { State, useColors, useStore } from '@/lib/store';
export default function Profile() {
  const c=useColors(), insets=useSafeAreaInsets();
  const {state,set,clearHistory,resetLocal,storageUnavailable}=useStore(), {source}=useCatalog(), player=usePlayer();
  const backendReady=useBackendReady();
  const [about,setAbout]=useState(false), [privacy,setPrivacy]=useState(false),[manageData,setManageData]=useState(false);
  const confirm=(title:string,action:()=>void)=>Platform.OS==='web'?(globalThis.confirm(title)&&action()):Alert.alert(title,'Действие нельзя отменить.',[{text:'Отмена',style:'cancel'},{text:'Удалить',style:'destructive',onPress:action}]);
  const erase=async()=>{try{player.close();await clearContentCache(Object.keys(state.downloads));forgetLocation();resetLocal();}catch{if(Platform.OS==='web')globalThis.alert('Не удалось удалить локальные данные. Завершите скачивание и попробуйте ещё раз.');else Alert.alert('Не удалось удалить данные');}};
  return <TopScroll style={{flex:1,backgroundColor:c.bg}} contentContainerStyle={{paddingTop:insets.top+12,paddingHorizontal:20,paddingBottom:24,width:'100%',maxWidth:720,alignSelf:'center'}}>
    <Edition title="Настройки" kind="profile" detail="Без регистрации · данные на этом устройстве"/>

    {storageUnavailable && <Card><T v="strong">Временный режим</T><T v="small">Не удалось прочитать профиль. Старые данные не изменены. Перезапустите приложение, чтобы снова открыть их. Новые изменения пока не сохраняются.</T></Card>}
    <Section title="Экскурсии"/>
    <Card style={{gap:10}}>
      <T v="strong">Формат рассказа</T><Segmented<Level> items={LEVELS} value={state.level} onChange={level=>set({level})}/>
      <T v="strong" style={{marginTop:8}}>Скорость голоса</T>
      <Segmented items={[{id:'0.75',title:'0,75×'},{id:'1',title:'1×'},{id:'1.25',title:'1,25×'},{id:'1.5',title:'1,5×'},{id:'2',title:'2×'}]} value={String(player.rate)} onChange={r=>player.setRate(Number(r))}/>
      <Toggle title="Автопереход в экскурсиях" value={state.autoAdvance} onChange={autoAdvance=>set({autoAdvance})}/>
    </Card>
    <Section title="Оформление и доступность"/>
    <Card style={{gap:10}}>
      <T v="strong">Тема приложения</T><Segmented<State['theme']> items={[{id:'dark',title:'Тёмная'},{id:'light',title:'Светлая'},{id:'system',title:'Как на устройстве'}]} value={state.theme} onChange={theme=>set({theme})}/>
      <Toggle title="Крупный текст" value={state.largeText} onChange={largeText=>set({largeText})}/>
    </Card>
    <Section title="Данные и геолокация"/>
    <Card>
      {Platform.OS==='web'?<><T v="strong">Скачивание через интернет</T><T v="caption" color={c.muted}>Браузер не определяет Wi-Fi и мобильную сеть. Проверяйте подключение перед скачиванием.</T></>:<Toggle title="Скачивать только по Wi-Fi" value={state.wifiOnly} onChange={wifiOnly=>set({wifiOnly})}/>}
      <Toggle title="Искать музеи рядом" value={state.useLocation} onChange={async on=>{if(!on)forgetLocation();set({useLocation:on?await locate(true):false});}}/>
    </Card>
    <Section title="Конфиденциальность"/>
    <Card>{backendReady?<Toggle title="Делиться обезличенной статистикой" value={state.shareStatistics} onChange={shareStatistics=>set({shareStatistics})}/>:<><T v="strong">Обезличенная статистика</T><T v="caption" color={c.muted}>Общая база пока не подключена.</T></>}<T v="small" color={c.muted}>По желанию: просмотры экспонатов, выставки, нити, завершение и длительность экскурсий. Подтверждение визита передаётся при использовании одноразового кода. Заметки и местоположение не передаются. {backendReady?"Сервис подключён в локальном кабинете.":""}</T></Card>
    <Card style={{gap:8}}><Row title="Как хранятся данные" onPress={()=>setPrivacy(!privacy)} last/>{privacy&&<T color={c.text2}>Избранное, оценки, история, темы и настройки сохраняются на устройстве. Камера нужна для QR и снимков; фото не передаются. Геолокация запрашивается по вашему выбору и используется для расстояний. Карта загружает картографические данные OpenFreeMap; это внешние сетевые запросы. В тестовой версии информация хранится на этом устройстве.</T>}<Row title="Управление локальными данными" onPress={()=>setManageData(!manageData)} last/>{manageData&&<><Btn title="Очистить историю и прогресс" kind="dark" onPress={()=>confirm('Удалить посещения, просмотры экспонатов, заметки, нити и прогресс экскурсий? Избранное и скачанные музеи останутся.',()=>{player.close();clearHistory();})}/><Btn title="Удалить все локальные данные" kind="dark" onPress={()=>confirm('Удалить избранное, настройки, историю и скачанные музеи?',()=>void erase())}/></>}</Card>
    <Section title="Поддержка"/><Card><Row title="Сообщить об ошибке или задать вопрос" onPress={()=>router.push('/support')} last/></Card>
    <AppUpdate/>
    <Section title="О приложении"/>
    <Card><Row icon={Info} title="Музеи России" sub={`Версия ${Constants.expoConfig?.version??'0.9.1'} · 30.12.2026`} onPress={()=>setAbout(!about)} last/>
      {about && <T v="small" color={c.muted}>Данные: {source==='network'?'из интернета':source==='cache'?'сохранённые на устройстве':'встроенные'}{'\n'}Версия сборки: {Constants.expoConfig?.version??'0.9.1'}</T>}
    </Card>
  </TopScroll>;
}
