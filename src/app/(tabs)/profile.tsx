import Constants from 'expo-constants';
import { User, Info } from 'lucide-react-native';
import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppUpdate } from '@/components/app-update';
import { Card, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { Level, LEVELS } from '@/data/types';
import { CONTENT_URL, useCatalog } from '@/lib/content';
import { locate } from '@/lib/geo';
import { usePlayer } from '@/lib/player';
import { State, useColors, useStore } from '@/lib/store';
export default function Profile() {
  const c=useColors(), insets=useSafeAreaInsets();
  const {state,set}=useStore(), {source}=useCatalog(), player=usePlayer();
  const [about,setAbout]=useState(false), [account,setAccount]=useState(false);
  return <ScrollView style={{flex:1,backgroundColor:c.bg}} contentContainerStyle={{paddingTop:insets.top+12,paddingHorizontal:20,paddingBottom:24,width:'100%',maxWidth:720,alignSelf:'center'}}>
    <T v="title">Профиль</T>
    <Card style={{marginTop:18}}>
      <Row icon={User} title="Гостевой режим" sub="Избранное и история сохраняются на устройстве" onPress={()=>setAccount(!account)} last/>
      {account && <T color={c.muted} v="small">Вход в аккаунт появится после подключения синхронизации. Сейчас регистрация не требуется.</T>}
    </Card>
    <Section title="Экскурсии"/>
    <Card style={{gap:10}}>
      <T v="strong">Формат рассказа</T><Segmented<Level> items={LEVELS} value={state.level} onChange={level=>set({level})}/>
      <T v="strong" style={{marginTop:8}}>Скорость голоса</T>
      <Segmented items={[{id:'0.75',title:'0,75×'},{id:'1',title:'1×'},{id:'1.25',title:'1,25×'},{id:'1.5',title:'1,5×'},{id:'2',title:'2×'}]} value={String(player.rate)} onChange={r=>player.setRate(Number(r))}/>
    </Card>
    <Section title="Оформление и доступность"/>
    <Card style={{gap:10}}>
      <T v="strong">Тема приложения</T><Segmented<State['theme']> items={[{id:'dark',title:'Тёмная'},{id:'light',title:'Светлая'},{id:'system',title:'Системная'}]} value={state.theme} onChange={theme=>set({theme})}/>
      <Toggle title="Крупный текст" value={state.largeText} onChange={largeText=>set({largeText})}/>
    </Card>
    <Section title="Данные и геолокация"/>
    <Card>
      <Toggle title="Скачивать только по Wi-Fi" value={state.wifiOnly} onChange={wifiOnly=>set({wifiOnly})}/>
      <Toggle title="Искать музеи рядом" value={state.useLocation} onChange={async on=>set({useLocation:on?await locate(true):false})}/>
    </Card>
    <AppUpdate/>
    <Section title="О приложении"/>
    <Card><Row icon={Info} title="Музеи России" sub="Версия интерфейса 0.3.0 · тестовая" onPress={()=>setAbout(!about)} last/>
      {about && <T v="small" color={c.muted}>Данные: {source==='network'?'из интернета':source==='cache'?'сохранённые на устройстве':'встроенные'}{'\n'}{CONTENT_URL}{'\n'}Версия сборки: {Constants.expoConfig?.version??'0.2.0'}</T>}
    </Card>
  </ScrollView>;
}
