import {extraStory} from '@/lib/discovery';
import {RouteShare} from '@/components/route-share';
import {NextMuseum} from '@/components/visit-plans';
import {Reveal} from '@/components/reveal';
import {ScrollView} from 'react-native';
import {PackUnavailable} from '@/components/pack-unavailable';
import {Edition,Artifact} from '@/components/edition';
import { TopScroll } from '@/components/top-scroll';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, Compass, Check, ArrowRight, Camera, Send, ChevronDown } from 'lucide-react-native';
import React from 'react';
import { Alert, Platform, BackHandler, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn, Card, EmptyState, IconBtn, Loading, T, Thumb, goBack } from '@/components/ui';
import { ThreadPhoto } from '@/components/thread-photo';
import { ThreadMark } from '@/components/thread-mark';
import { usePack } from '@/lib/content';
import { useColors, useStore } from '@/lib/store';
import { interests, recommendations, startThread, changeInterest, visit, skip, finish, Thread, isThreadObject, matchInterest, hasActiveThread } from '@/lib/thread';

const prompts:Record<string,string>={'Изобретения':'Как устроена техника','За кадром':'Как создавали передачи','Телевидение дома':'Как телевидение вошло в быт','История телевидения':'Как всё начиналось'};

export default function Threads() {
 const {museumId, from} = useLocalSearchParams<{museumId:string;from?:string}>();
 const {pack,loading,reload} = usePack(museumId);
 const {state,set,addStamp,markSeen} = useStore();
 const c=useColors(), insets=useSafeAreaInsets();
 const savedThread=state.threads[museumId];
 const thread=pack && savedThread && (savedThread.finished || hasActiveThread(pack,savedThread))?savedThread:undefined;
 const [choosing,setChoosing]=React.useState(!!from||!savedThread);
 const [originId,setOriginId]=React.useState(from);
 const [fresh,setFresh]=React.useState(!!from||!savedThread);
 const [photoStep,setPhotoStep]=React.useState(false);
 const [unidentified,setUnidentified]=React.useState(false);
 useFocusEffect(React.useCallback(()=>{if(!photoStep)return;const listener=BackHandler.addEventListener('hardwareBackPress',()=>{setPhotoStep(false);return true;});return()=>listener.remove();},[photoStep]));
 const [query,setQuery]=React.useState('');
 const [feedback,setFeedback]=React.useState('');
 const [branch,pick]=React.useState('');
 const [expanded,setExpanded]=React.useState(false);
 const [filter,setFilter]=React.useState('');
 const [showObjects,setShowObjects]=React.useState(false);
 React.useEffect(()=>{if(pack&&!thread){setChoosing(true);setFresh(true);}},[pack,thread]);
 React.useEffect(()=>{if(from){setOriginId(from);setChoosing(true);setFresh(true);setFeedback('');setQuery('');}},[from]);
 const save=(value:Thread)=>set({threads:{...state.threads,[museumId]:value},lastMuseum:museumId});
 if(loading&&!pack)return <PackUnavailable loading reload={reload}/>;
 if(!pack||pack.museum.id!==museumId)return <PackUnavailable loading={false} reload={reload} title="Музей недоступен"/>;
 const objects=pack.exhibits.filter(isThreadObject);
 const term=filter.trim().toLowerCase().replace(/^№\s*/, '');
 const matches=objects.filter(e=>(e.id+' '+e.title).toLowerCase().includes(term));
 const origin=objects.find(e=>e.id===originId);
 const current=objects.find(e=>e.id===thread?.current);
 const themes=[...new Set([...(origin?.tags??[]),...interests(pack)])].filter(t=>interests(pack).includes(t));
 const options=thread?recommendations(pack,thread,{favorites:state.favorites.filter(f=>f.museumId===museumId&&f.exhibitId).map(f=>f.exhibitId!)}):[];
 const next=options.find(o=>o.exhibit.id===branch)??options[0];
 const bonus=thread?extraStory(pack,thread.visited):undefined;
 const history=(thread?.steps??thread?.visited.map(id=>({id,interest:thread.interest}))??[]).filter(s=>objects.some(e=>e.id===s.id));
 const select=(theme:string)=>{const apply=()=>{pick('');save(!fresh&&thread?changeInterest(thread,theme):startThread(theme,origin?.id));setChoosing(false);setFeedback('');setQuery('');setPhotoStep(false);};if(fresh&&thread&&!thread.finished){if(Platform.OS==='web'){if(globalThis.confirm('Заменить текущую нить новой?'))apply();}else Alert.alert('Заменить текущую нить?','Текущая нить будет заменена.',[{text:'Отмена',style:'cancel'},{text:'Начать новую',onPress:apply}]);}else apply();};
 const ask=()=>{const found=matchInterest(query,themes);if(found)select(found);else setFeedback('Пока не нашёл такую тему в каталоге. Выберите близкую тему ниже или попробуйте описать интерес другими словами.');};
 const restart=()=>{setFilter('');setShowObjects(false);setFresh(true);setOriginId(undefined);setUnidentified(false);setChoosing(true);setPhotoStep(false);setFeedback('');setQuery('');};
 const camera=()=>{set({lastMuseum:museumId});setPhotoStep(true);};
 const back=()=>{if(photoStep)setPhotoStep(false);else if(choosing&&thread&&!fresh)setChoosing(false);else if(choosing&&fresh&&(origin||unidentified))restart();else goBack();};
 return <View style={{flex:1,backgroundColor:c.bg}}>
  <View style={{paddingTop:insets.top+4,paddingHorizontal:12,paddingBottom:6,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:1,borderColor:c.line}}><IconBtn icon={ChevronLeft} label={photoStep?"Назад к нитям":"Назад"} onPress={back}/><T v="caption" color={c.muted} style={{flex:1}} numberOfLines={1}>{pack.museum.name}</T></View>
  <TopScroll key={photoStep?"photo":choosing?"choose":"route"} keyboardShouldPersistTaps="handled" style={{flex:1}} contentContainerStyle={{paddingTop:12,paddingHorizontal:20,paddingBottom:insets.bottom+40,gap:12,width:'100%',maxWidth:720,alignSelf:'center'}}>
  <Edition title="Нити истории" kind="thread"/>
  {photoStep?<ThreadPhoto museumId={museumId} objects={objects} onCancel={()=>setPhotoStep(false)} onSelect={e=>{setOriginId(e.id);setUnidentified(false);setQuery('');setFresh(true);setPhotoStep(false);}} onTheme={description=>{setOriginId(undefined);setUnidentified(true);setQuery(description);setFresh(true);setPhotoStep(false);}}/>:objects.length===0?<EmptyState icon={Compass} title="Нити пока недоступны" text="Для маршрутов ещё не добавлены физические предметы музея."/>:choosing ? <>
   {fresh&&!origin&&!unidentified?<><T v="name">Что вас заинтересовало?</T><T color={c.text2}>{objects.some(o=>o.photos.length)?'Начните с фото, списка или темы.':'Выберите предмет или тему. Для поиска по фото музей ещё не добавил снимки.'} Нить свяжет экспонаты внутри этого музея.</T><View style={{backgroundColor:c.surface,borderWidth:1,borderColor:c.line,borderRadius:18,padding:14,gap:10}}><Btn title={objects.some(o=>o.photos.length)?'Начать с фото':'Сфотографировать и описать'} kind="thread" icon={Camera} onPress={camera}/><Btn title={showObjects?'Скрыть список':'Выбрать из списка'} kind="dark" onPress={()=>setShowObjects(!showObjects)}/> {showObjects&&<><TextInput value={filter} onChangeText={setFilter} placeholder="Номер или название" accessibilityLabel="Поиск предмета" placeholderTextColor={c.muted} style={{padding:12,fontSize:16,color:c.text,backgroundColor:c.surface2,borderRadius:12,minHeight:48}}/>
   {matches.length===0&&<T color={c.text2}>Предмет не найден. Проверьте номер или выберите тему.</T>}
   {matches.map(e=><Btn key={e.id} title={e.title} sub={'№ '+e.id} kind="dark" onPress={()=>{setOriginId(e.id);setShowObjects(false);setUnidentified(false);}}/>)}</>}<Btn title="Выбрать тему"  kind="dark" onPress={()=>{setUnidentified(true);setShowObjects(false);}}/></View>
   {from&&!origin&&<T color={c.muted}>Эта остановка - справка, а не физический предмет нити.</T>}
   {thread&&!thread.finished&&<Btn title="Вернуться к текущей нити" kind="dark" onPress={()=>setChoosing(false)}/>}</>:<>
   <Card style={{gap:10,borderLeftWidth:3,borderLeftColor:'#FFD052'}}><T v="caption" color={c.gold}>{fresh?'Отправная точка':'Продолжение нити'}</T><T v="h3">{fresh?(origin?.title??'Маршрут по интересу'):current?.title??thread?.interest}</T><T color={c.text2}>{fresh?(origin?'Что вас заинтересовало в этом предмете?':'Выберите тему, чтобы начать маршрут без исходного предмета.'):'Что хотелось бы узнать дальше?'}</T></Card>
   <View style={{flexDirection:'row',gap:8,alignItems:'center',backgroundColor:c.surface2,borderRadius:12,padding:8}}><TextInput value={query} onChangeText={value=>{setQuery(value);setFeedback('');}} onSubmitEditing={ask} placeholder="Например, как это работало" placeholderTextColor={c.muted} accessibilityLabel="Ваш интерес" style={{flex:1,color:c.text,minHeight:44,fontSize:16,paddingHorizontal:8}}/><IconBtn icon={Send} label="Подобрать тему" onPress={ask}/></View>
   {!!feedback&&<T color={c.muted}>{feedback}</T>}
   <T v="caption" color={c.muted}>Или выберите направление</T>
   {themes.map(t=><Btn key={t} title={prompts[t]??t} kind="dark" onPress={()=>select(t)}/>)}
   {fresh&&<Btn title="Другой предмет" kind="dark" onPress={restart}/>}
   </>}
  </> : thread ? <>
   <View style={{backgroundColor:c.surface,borderRadius:24,padding:20,gap:7,borderLeftWidth:3,borderLeftColor:'#FFD052'}}><T v="caption" color={c.gold}>{thread.finished?'Нить завершена':'Ваш интерес'}</T><T v="name">{thread.interest}</T><T v="small" color={c.muted}>Просмотрено: {history.length}</T></View>
   {history.length>0&&<Reveal key={thread.updated}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingVertical:6}} ref={el=>{if(el)requestAnimationFrame(()=>el.scrollToEnd({animated:false}))}}>
     {[...history.map(step=>objects.find(e=>e.id===step.id)),...(!thread.finished&&next?[next.exhibit]:[])].map((obj,i)=>obj&&<Pressable key={obj.id} accessibilityRole="button" onPress={()=>router.push(`/exhibit/${museumId}/${obj.id}?thread=1`)} style={{width:126,alignItems:'center',gap:6}}>
      <View style={{borderRadius:19,borderWidth:2,padding:2,borderColor:i===history.length?'#FFCA40':c.line}}>
       {obj.photos.length?<Thumb museumId={museumId} photo={obj.photos[0]} size={76}/>:<Artifact small id={obj.id}/>}
      </View>
      <View style={{height:14,width:'100%',justifyContent:'center',alignItems:'center'}}>
       <View style={{position:'absolute',height:2,left:i===0?'50%':0,right:i===history.length||((!next||thread.finished)&&i===history.length-1)?'50%':0,backgroundColor:c.gold}}/>
       <View style={{width:13,height:13,borderRadius:7,backgroundColor:i===history.length?c.bg:c.gold,borderWidth:2,borderColor:c.gold}}/>
      </View>
      <T v="caption" color={c.gold}>{i===history.length?'Далее':String(i+1).padStart(2,'0')}</T>
      <T v="small" numberOfLines={2} style={{textAlign:'center',paddingHorizontal:6}}>{obj.title}</T>
     </Pressable>)}
    </ScrollView>
   </Reveal>}
   {!thread.finished&&<>
   <T v="h3">{options.length>1?'Куда пойдём дальше?':'Следующий предмет'}</T>
   {options.length>1&&<View style={{gap:7}}>{options.map(({exhibit})=>{
    const active=next.exhibit.id===exhibit.id;
    return <Pressable key={exhibit.id} accessibilityRole="button" accessibilityState={{selected:active}} onPress={()=>pick(exhibit.id)} style={{flexDirection:'row',alignItems:'center',gap:10,padding:12,borderRadius:14,minHeight:48,borderWidth:1,borderColor:active?c.gold:c.line,backgroundColor:c.surface}}>
     <T v="caption" color={c.gold}>{exhibit.id}</T><T v="strong" style={{flex:1}}>{exhibit.title}</T>{active&&<Check size={18} color={c.gold}/>}
    </Pressable>;
   })}</View>}
   {next?<Reveal key={next.exhibit.id}><Card style={{gap:12}}><View style={{flexDirection:'row',gap:12,alignItems:'center'}}>{!history.length&&(next.exhibit.photos.length>0?<Thumb museumId={museumId} photo={next.exhibit.photos[0]} size={78}/>:<Artifact small id={next.exhibit.id}/>)}<View style={{flex:1,gap:4}}><T v="caption" color={c.gold}>{next.exhibit.hall?pack.halls.find(h=>h.id===next.exhibit.hall)?.title:'Связанный предмет'}</T><T v="name">{next.exhibit.title}</T></View></View>
   <T color={c.text2}>{next.reason}</T>

   <Btn title="Открыть описание" icon={ArrowRight} kind="dark" onPress={()=>router.push(`/exhibit/${museumId}/${next.exhibit.id}?thread=1`)}/>
   <Btn title="Просмотрено, дальше" kind="thread" icon={Check} onPress={()=>{markSeen(museumId+'/'+next.exhibit.id);save(visit(thread,next));}}/>
   <Pressable accessibilityRole="button" onPress={()=>save(skip(thread,next.exhibit.id))} style={{minHeight:44,alignItems:'center',justifyContent:'center'}}><T v="strong" color={c.muted}>Пропустить предмет</T></Pressable></Card></Reveal>:<T color={c.text2}>По этой теме больше нет непросмотренных предметов в пилотном каталоге. Выберите другую тему или завершите нить.</T>}
   {thread.skipped.length>0&&<Btn title={`Вернуть пропущенные · ${thread.skipped.length}`} kind="dark" onPress={()=>save({...thread,skipped:[],updated:Date.now()})}/>}
   <Btn title="Сменить тему"  kind="dark" onPress={()=>{setFresh(false);setChoosing(true);setFeedback('');setQuery('');}}/>
   <Btn title="Завершить нить" kind="dark" onPress={()=>{const done=()=>{save(finish(thread));addStamp(museumId,'thread','Нить · '+thread.interest,false,String(thread.updated));};if(Platform.OS==='web'){if(globalThis.confirm('Завершить нить? Пройденные предметы сохранятся в истории.'))done();}else Alert.alert('Завершить нить?','Пройденные предметы сохранятся в истории.',[{text:'Продолжить',style:'cancel'},{text:'Завершить',onPress:done}]);}}/></>}
   {museumId==='tv'&&current&&<Btn title="Посмотреть связи" sub="Карта историй в демо" kind="dark" onPress={()=>router.push('/demo?view=graph&object='+current.id)}/>}
   {bonus&&<Reveal><Card style={{gap:8}}><T v="caption" color={c.gold}>ИСТОРИЯ ЗА ТРИ ПРЕДМЕТА</T><T v="h3">{bonus.item.title}</T><T>{bonus.item.text[state.level]??bonus.item.text.short}</T></Card></Reveal>}
   {thread.finished&&museumId==='tv'&&history.length>0&&<RouteShare ids={history.map(s=>s.id)} level={state.level}/>}
   {thread.finished&&<Btn title="Начать новую нить" kind="thread" onPress={restart}/>}
   {thread.finished&&history.length>0&&<NextMuseum id={museumId}/>}
   {history.length>0&&<><Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(!expanded)} style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:12}}><T v="strong">Пройденная нить · {history.length}</T><ChevronDown color={c.muted}/></Pressable>
   {expanded&&history.map((step,i)=><Pressable key={step.id} accessibilityRole="button" onPress={()=>router.push(`/exhibit/${museumId}/${step.id}?thread=1`)} style={{minHeight:54,flexDirection:'row',gap:12}}><View style={{alignItems:'center',width:16}}><View style={{borderRadius:8,width:16,height:16,borderWidth:2,borderColor:'#FFD052',backgroundColor:i===history.length-1?'#FFD052':c.bg}}/>{i<history.length-1&&<View style={{width:2,backgroundColor:'#FFD052',flex:1}}/>}</View><View style={{flex:1,paddingBottom:14}}><T v="strong">{objects.find(e=>e.id===step.id)?.title}</T><T v="small" color={c.muted}>{step.interest}</T></View><ArrowRight size={18} color={c.muted}/></Pressable>)}</>}
  </>:null}
  <T v="caption" color={c.muted}>Маршрут составлен по каталогу музея. Расположение предметов уточняется.</T>
 </TopScroll></View>;
}
