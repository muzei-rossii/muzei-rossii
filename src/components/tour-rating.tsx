import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import {Btn,Card,T} from './ui';
import {useBackendReady} from '@/lib/backend';
import {SITE_URL} from '@/lib/content';
import {useColors,useStore} from '@/lib/store';

const reasons=['Понятный рассказ','Удобный маршрут','Проблема со звуком','Трудно найти предмет','Слишком длинно'];
export function TourRating({mid,tour}:{mid:string;tour:string}){
 const c=useColors(),online=useBackendReady(),{state,set}=useStore();
 const key=mid+'/'+tour, saved=state.ratings[key];
 const [rating,rate]=useState(saved?.rating??0),[reason,choose]=useState(saved?.reason??'');
 const [status,change]=useState(''),[busy,wait]=useState(false);
 const [id]=useState(()=>'rating-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
 const send=async()=>{
   set({ratings:{...state.ratings,[key]:{rating,reason}}});
   if(!online){change('Сохранено на устройстве');return}
   wait(true);
   try{
     const r=await fetch(SITE_URL+'/api/rating',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,mid,tour,rating,reason})});
     if(!r.ok||!(await r.json()).ok)throw Error();
     change('Спасибо! Оценка передана музею.');
   }catch{change('Оценка осталась на устройстве. Повторите отправку.')}
   finally{wait(false)}
 };
 return <Card style={{marginTop:16,gap:12}}>
   <T v="h3">Как вам экскурсия?</T>
   <View style={{flexDirection:'row',gap:6}}>
    {[1,2,3,4,5].map(n=><Pressable key={n} accessibilityRole="button" accessibilityLabel={n+' из 5'} accessibilityState={{selected:n===rating}} disabled={busy} onPress={()=>{rate(n);change('')}} style={{flex:1,minHeight:46,alignItems:'center',justifyContent:'center',borderRadius:14,backgroundColor:n===rating?c.accent:c.surface2}}><T v="strong" color={n===rating?c.onAccent:c.text}>{n}</T></Pressable>)}
   </View>
   <T color={c.muted}>1 - плохо, 5 - отлично</T>
   {!!rating&&<>{reasons.map(r=><Pressable key={r} accessibilityRole="checkbox" accessibilityState={{checked:reason===r}} disabled={busy} onPress={()=>{choose(reason===r?'':r);change('')}} style={{padding:12,borderWidth:1,borderRadius:14,borderColor:reason===r?c.accent:c.line}}><T>{reason===r?'✓ ':''}{r}</T></Pressable>)}
   <T color={c.muted}>{online?'Музей получит номер маршрута, оценку и выбранную причину.':'Кабинет недоступен. Оценка сохранится только на этом устройстве.'}</T>
   {(!status||status.includes('Повторите')||online&&status==='Сохранено на устройстве')&&<Btn title={online?'Отправить музею':'Сохранить оценку'} disabled={busy} onPress={send}/>}</>}
   {!!status&&<T>{status}</T>}
 </Card>;
}
