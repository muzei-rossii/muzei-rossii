import {MuseumCover} from './museum-cover';
import React,{useState} from 'react';
import {View,TextInput,Pressable} from 'react-native';
import { Award, MapPin, Stamp, History, BookOpen } from 'lucide-react-native';
import {router} from 'expo-router';
import {Btn,Card,Chips,Row,T} from './ui';
import {useStore,useColors} from '@/lib/store';
import {useCatalog} from '@/lib/content';
import {achievements,passportStats,inPeriod,Period} from '@/lib/passport';
export function PassportPanel({section}:{section:"overview"|"history"|"awards"}){
 const c=useColors(),{state,set}=useStore(),{catalog}=useCatalog();
 const [period,choose]=useState<Period>('all');
 const list=catalog?.museums??[];
 const s=passportStats(state.journal,state.seen,state.seenDates,list,period);
 const a=achievements(passportStats(state.journal,state.seen,state.seenDates,list));
 const title=(mid:string)=>list.find(m=>m.id===mid)?.name??mid;
 const journal=state.journal.filter(j=>inPeriod(j.date,period));
 const legacy=state.stamps.filter(x=>!state.journal.some(j=>j.mid===x&&j.kind==='visit'));
 return <View style={{gap:12,marginTop:16}}>
  <Card style={{gap:12}}>
   {section==='overview'&&<T v="small" color={c.muted}>Билеты на память · сохраняются на этом устройстве</T>}
   {section==='awards'&&<T v="h3">Статистика</T>}
   {<Chips<Period> items={[{id:'month',title:'Месяц'},{id:'year',title:'Год'},{id:'all',title:'Всё время'}]} value={period} onChange={choose}/>}
   {section==='awards'&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{[['Музеи',s.museums],['Посещения',s.visits],['Города',s.cities],['Экспонаты',s.exhibits],['Выставки',s.exhibitions],['Экскурсии',s.tours],['Нити',s.threads],['Подтверждено',s.verified]].map(([label,n])=><View key={String(label)} style={{width:'30%',flexGrow:1,padding:12,backgroundColor:c.surface2,borderRadius:14}}><T v="name">{n}</T><T v="caption" color={c.muted}>{label}</T></View>)}</View>}
   {section==='overview'&&<>
    <Row icon={MapPin} title="Карта посещений" sub="Музеи с личной отметкой" onPress={()=>router.push('/map?passport=1')} last/>
    {s.mids.length===0&&<T color={c.muted}>Отметьте первый визит в карточке музея. Подтверждение кодом музея пока не подключено в публичной тестовой версии.</T>}
    {s.mids.map(mid=><View key={mid} style={{borderWidth:1,borderColor:c.line,borderRadius:16,overflow:'hidden'}}>
    <MuseumCover id={mid} height={118}/>
    <View style={{padding:12,gap:5,backgroundColor:c.surface2}}>
     <T v="caption" color={c.muted}>БИЛЕТ НА ПАМЯТЬ · НЕ ДЛЯ ВХОДА</T>
     <T v="strong">{journal.filter(j=>j.mid===mid&&j.kind==='visit').map(j=>j.date).join(' · ')}</T>
    </View>
    <View style={{borderTopWidth:1,borderStyle:'dashed',borderColor:c.muted,flexDirection:'row',alignItems:'center',gap:12,padding:12}}> <View style={{transform:[{rotate:"-9deg"}],width:72,height:72,borderRadius:36,borderWidth:2,borderColor:c.accent,justifyContent:'center',alignItems:'center'}}><Stamp color={c.accent} size={25}/><T v="caption" color={c.accent}>{(list.find(m=>m.id===mid)?.stamp||mid.slice(0,8)).slice(0,7).toUpperCase()}</T></View><View style={{flex:1}}><T v="strong">{title(mid)}</T><T v="small" color={c.muted}>{journal.some(j=>j.mid===mid&&j.verified)?'Подтверждённый штамп':'Личная отметка'}</T><TextInput value={state.notes[mid]??''} onChangeText={v=>set({notes:{...state.notes,[mid]:v.slice(0,1500)}})} placeholder="Моя заметка" placeholderTextColor={c.muted} multiline style={{color:c.text,borderColor:c.line,borderBottomWidth:1,padding:8,marginTop:4}}/></View></View></View>)}
    {legacy.length>0&&<T v="small" color={c.muted}>Старые цифровые отметки: {legacy.map(title).join(', ')}. Не считаются посещениями без личной отметки.</T>}
   </>}
   {section==='history'&&<>{journal.length===0&&<T color={c.muted}>Нет записей за этот период.</T>}{journal.map((j,i)=><Row key={i} icon={History} title={j.title} sub={title(j.mid)+' · '+j.date+(j.kind==='visit'?(j.verified?' · подтверждено':' · личная отметка'):' · цифровая активность')} onPress={()=>router.push('/museum/'+j.mid)} last={i===journal.length-1}/>)}</>}
   {section==='awards'&&<><T v="strong">Посещения по месяцам текущего года</T><View style={{flexDirection:'row',gap:3,alignItems:'flex-end',height:111}}>{Array.from({length:12},(_,i)=>{const n=new Set(state.journal.filter(j=>j.kind==='visit'&&j.date.slice(3,5)===String(i+1).padStart(2,'0')&&j.date.slice(-4)===String(new Date().getFullYear())).map(j=>j.mid+j.date)).size;return <View key={i} style={{flex:1,alignItems:'center',justifyContent:'flex-end'}}><T v="caption">{n||''}</T><View style={{height:Math.min(76,4+n*12),width:'80%',backgroundColor:n?c.accent:c.line,borderRadius:3}}/><T v="caption" color={c.muted}>{i+1}</T></View>})}</View><T v="small" color={c.muted}>Одна отметка на музей в день. График за текущий год, достижения за всё время.</T></>}
   {section==='awards'&&<><T v="strong">{a.filter(x=>x.value>=x.target).length} из {a.length} достижений</T>{a.map(x=><View key={x.title} style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:8}}><Award size={28} color={x.value>=x.target?c.accent:c.muted}/><View style={{flex:1,gap:5}}><T v="strong">{x.title}</T><T v="small" color={c.muted}>{x.description}</T><View style={{height:4,backgroundColor:c.line,borderRadius:3}}><View style={{width:Math.min(100,x.value/x.target*100)+'%' as `${number}%`,height:4,backgroundColor:c.accent,borderRadius:3}}/></View></View><T v="caption">{Math.min(x.value,x.target)}/{x.target}</T></View>)}</>}
  </Card>
 </View>
}
