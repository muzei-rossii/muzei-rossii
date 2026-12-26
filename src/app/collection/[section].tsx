import {YearBook} from '@/components/visit-plans';
import {View} from 'react-native';
import React from 'react';
import {router,useLocalSearchParams} from 'expo-router';
import {Bookmark,Download,History,Heart,Route} from 'lucide-react-native';
import {Card,EmptyState,FavoriteButton,Header,List,Row,Screen,Section,T} from '@/components/ui';
import {PassportPanel} from '@/components/passport-panel';
import {formatBytes,useCatalog} from '@/lib/content';
import {useStore,useColors} from '@/lib/store';
const labels={passport:'Музейный паспорт',history:'История',favorites:'Избранное',offline:'Скачанное',achievements:'Личные достижения'} as const;
type SectionKey=keyof typeof labels;
export default function Collection(){
 const {section}=useLocalSearchParams<{section:SectionKey}>(),{state,toggleFavorite}=useStore(),{catalog}=useCatalog(),c=useColors();
 const name=(id:string)=>catalog?.museums.find(m=>m.id===id)?.name??id;
 const empty=(title:string,text:string)=><EmptyState icon={Bookmark} title={title} text={text} action="Посмотреть музеи" onAction={()=>router.push('/home')}/>;
 return <Screen header={<Header title={labels[section]??'Мои музеи'} onBack={()=>router.canGoBack()?router.back():router.replace('/mine')}/>}>
  {section!=='passport'&&<T v="title">{labels[section]??'Мои музеи'}</T>}
  {section==='passport'&&<><View style={{marginTop:16}}><YearBook/></View><PassportPanel section="overview"/></>}
  {section==='achievements'&&<PassportPanel section="awards"/>}
  {section==='history'&&<>
    <PassportPanel section="history"/>
    <Section title="Изученные экспонаты · всё время"/>
    {!state.seen.length?<T color={c.muted}>Здесь появятся экспонаты, которые вы отметили изученными или дослушали.</T>:<List>{[...state.seen].reverse().map((key,i)=>{
      const [mid,eid]=key.split('/'),e=catalog?.museums.find(m=>m.id===mid)?.exhibits?.find(e=>e.id===eid);
      return <Row key={key} icon={History} title={e?.title??'Экспонат № '+eid} sub={name(mid)} last={i===state.seen.length-1} onPress={()=>router.push(`/exhibit/${mid}/${eid}`)}/>;
    })}</List>}
    {Object.entries(state.threads).some(([,t])=>t.finished)&&<><Section title="Завершённые нити"/><List>{Object.entries(state.threads).filter(([,t])=>t.finished).map(([mid,t])=><Row key={mid} icon={Route} title={t.interest} sub={name(mid)+' · предметов: '+t.visited.length} onPress={()=>router.push(`/threads/${mid}`)}/>)}</List></>}
  </>}
  {section==='favorites'&&(state.favorites.length?<List>{state.favorites.map((f,i)=><Row key={f.key} icon={Heart} right={<FavoriteButton selected onPress={()=>toggleFavorite(f)}/>} title={f.title} sub={f.exhibitId?name(f.museumId)+' · № '+f.exhibitId:'Музей'} last={i===state.favorites.length-1} onPress={()=>router.push(f.exhibitId?`/exhibit/${f.museumId}/${f.exhibitId}`:`/museum/${f.museumId}`)}/>)}</List>:empty('Нет избранного','Нажмите на сердце в карточке музея или экспоната.'))}
  {section==='offline'&&(Object.keys(state.downloads).length?<List>{Object.entries(state.downloads).map(([mid,d])=><Row key={mid} icon={Download} title={name(mid)} sub={formatBytes(d.bytes)+' · '+d.date+' · сохранено на устройстве'} onPress={()=>router.push(`/museum/${mid}?offline=1`)}/>)}</List>:empty('Нет скачанных музеев','Откройте музей и выберите «Скачать для офлайна».'))}
 </Screen>
}
