import {useBackendReady} from '@/lib/backend';
import React,{useState} from 'react';
import {router,useLocalSearchParams} from 'expo-router';
import {Btn,Screen,Header,T,Card} from '@/components/ui';
import {useStore} from '@/lib/store';
import {SITE_URL} from '@/lib/content';
export default function Visit(){const {museumId,code}=useLocalSearchParams<{museumId:string,code:string}>(),{addStamp}=useStore(),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const backendReady=useBackendReady();
 const redeem=async()=>{if(busy)return;setBusy(true);try{const r=await fetch(SITE_URL+'/api/redeem',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({mid:museumId,code})});if(!r.headers.get('content-type')?.includes('application/json'))throw Error('Сервис подтверждения посещения пока недоступен.');const b=await r.json();if(!r.ok||!b.ok)throw Error(b.error||'Сервис подтверждения недоступен');addStamp(museumId,'visit','Посещение',true);setStatus('Подтверждённый штамп добавлен.');}catch(e){setStatus(e instanceof Error&&e.message.length<160?e.message:'Сервис подтверждения недоступен.');}finally{setBusy(false)}};
 return <Screen header={<Header title="Подтверждение визита"/>}><Card style={{gap:12}}><T v="h3">Музейный штамп</T><T>Одноразовый код выдаётся сотрудником музея и действует 10 минут. {!backendReady?'В публичной тестовой версии сервис подтверждения пока не подключён; личную отметку можно сделать в карточке музея.':''}</T><Btn title={busy?'Проверяем…':'Подтвердить посещение'} disabled={!backendReady||busy} onPress={()=>void redeem()}/>{!!status&&<T>{status}</T>}<Btn title="Открыть паспорт" kind="dark" onPress={()=>router.replace('/collection/passport')}/></Card></Screen>}
