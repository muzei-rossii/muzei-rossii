import {Edition} from '@/components/edition';
import {TopScroll} from '@/components/top-scroll';
import {ResumeTour} from '@/components/resume-tour';
import {router} from 'expo-router';
import {BookOpen,Download,Heart,History,Award,Route,ChevronRight} from 'lucide-react-native';
import React from 'react';
import {View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Card,T,Section} from '@/components/ui';
import {useCatalog} from '@/lib/content';
import {useColors,useStore} from '@/lib/store';

export default function Mine(){
 const c=useColors(),insets=useSafeAreaInsets(),{width}=useWindowDimensions(),{state}=useStore(),{catalog}=useCatalog();
 const name=(mid:string)=>catalog?.museums.find(m=>m.id===mid)?.name??mid;
 const progress=Object.entries(state.progress).sort((a,b)=>b[1].updated-a[1].updated);
 const threads=Object.entries(state.threads).filter(([,t])=>!t.finished).sort((a,b)=>b[1].updated-a[1].updated);
 const visits=new Set(state.journal.filter(j=>j.kind==='visit').map(j=>j.mid)).size;
 const cards=[
  {id:'passport',title:'Музейный паспорт',desc:visits?visits+' музеев в коллекции':'Отметки посещений',icon:BookOpen},
  {id:'favorites',title:'Избранное',desc:state.favorites.length?state.favorites.length+' сохранено':'Музеи и экспонаты',icon:Heart},
  {id:'history',title:'История',desc:'Посещения и просмотренное',icon:History},
  {id:'offline',title:'Скачанное',desc:Object.keys(state.downloads).length?Object.keys(state.downloads).length+' сохранено':'Доступно без интернета',icon:Download},
  {id:'achievements',title:'Личные достижения',desc:'Прогресс и статистика',icon:Award},
 ] as const;
 return <TopScroll style={{flex:1,backgroundColor:c.bg}} contentContainerStyle={{paddingTop:insets.top+12,paddingHorizontal:20,paddingBottom:24,width:'100%',maxWidth:820,alignSelf:'center',gap:12}}>
  <Edition title="Мои музеи" kind="mine"/>
  {(!!progress.length||!!threads.length)&&<><Section title="Продолжить посещение"/>
   {progress.map(([mid,p])=><ResumeTour key={mid} mid={mid} progress={p} name={name(mid)}/>)}
   {threads.map(([mid,t])=><Card key={mid} onPress={()=>router.push(`/threads/${mid}`)} style={{flexDirection:'row',alignItems:'center',gap:12,borderColor:c.gold,borderWidth:1}}>
    <Route size={24} color={c.gold}/><View style={{flex:1,gap:3}}><T v="caption" color={c.gold}>Продолжить нить</T><T v="strong">{t.interest}</T><T v="small" color={c.muted}>{name(mid)} · предметов: {t.visited.length}</T></View><ChevronRight color={c.muted} size={19}/>
   </Card>)}
  </>}
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
   {cards.map(({id,title,desc,icon:Icon})=><Card key={id} onPress={()=>router.push(`/collection/${id}`)} style={{width:width<360||state.largeText||id==='achievements'?'100%':'48%',flexGrow:1,minHeight:116,gap:8}}>
    <Icon color={id==='achievements'?c.gold:c.text} size={25}/><T v="h3">{title}</T><T v="small" color={c.muted}>{desc}</T>
   </Card>)}
  </View>
 </TopScroll>;
}
