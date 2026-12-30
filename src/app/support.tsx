import React,{useState} from 'react';
import {TextInput} from 'react-native';
import {Btn,Card,Header,Screen,T,goBack} from '@/components/ui';
import {useColors} from '@/lib/store';
import {useBackendReady} from '@/lib/backend';
import {SITE_URL} from '@/lib/content';
export default function Support(){
 const c=useColors(),ready=useBackendReady(),[contact,setContact]=useState(''),[body,setBody]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const send=async()=>{if(!ready||!body.trim()||busy)return;setBusy(true);try{const r=await fetch(SITE_URL+'/api/request',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({contact,body})});const b=await r.json();if(!r.ok||!b.ok)throw Error();setStatus('Сообщение принято.');setBody('');}catch{setStatus('Сообщение не отправлено. Попробуйте позже.')}finally{setBusy(false)}};
 return <Screen header={<Header title="Поддержка"/>}><Card style={{gap:14}}><T v="h3">Обратная связь</T>{!ready?<><T>Онлайн-поддержка пока не подключена в публичной тестовой версии.</T><T color={c.muted}>Если заметили ошибку, запишите название музея, экран и что произошло.</T><Btn title="Вернуться к профилю" onPress={goBack} kind="dark"/></>:<>
 <T v="small" color={c.muted}>Укажите музей и ошибку. Контакт нужен только для ответа. Не отправляйте личные данные других людей.</T>
 <TextInput value={contact} onChangeText={setContact} placeholder="Контакт (необязательно)" accessibilityLabel="Контакт" placeholderTextColor={c.muted} maxLength={200} style={{padding:12,borderWidth:1,borderColor:c.line,borderRadius:12,color:c.text}}/>
 <TextInput value={body} onChangeText={setBody} placeholder="Сообщение" accessibilityLabel="Сообщение" placeholderTextColor={c.muted} multiline maxLength={3000} style={{padding:12,minHeight:140,borderWidth:1,borderColor:c.line,borderRadius:12,color:c.text}}/>
 <Btn title={busy?'Отправляем…':'Отправить сообщение'} onPress={()=>void send()} disabled={!body.trim()||busy}/>{!!status&&<T>{status}</T>}
 </>}</Card></Screen>;
}
