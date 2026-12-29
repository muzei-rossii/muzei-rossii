import React from 'react';
import { Camera, ImagePlus, Search, X } from 'lucide-react-native';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths } from 'expo-file-system';
import { Image, Platform, TextInput, View } from 'react-native';
import type { Exhibit } from '@/data/types';
import { useColors } from '@/lib/store';
import { Btn, Card, T, Thumb } from './ui';
import { photoUri } from '@/lib/content';
import { searchPhotoObjects, visualMatches } from '@/lib/photo-match';
import { visualSignature } from '@/lib/visual-signature';

type Props={museumId:string;objects:Exhibit[];onSelect:(e:Exhibit)=>void;onTheme?:(description:string)=>void;onCancel:()=>void;variant?:'thread'|'lookup'};
export function ThreadPhoto({museumId,objects,onSelect,onTheme,onCancel,variant='thread'}:Props){
 const c=useColors(),[photo,setPhoto]=React.useState<string>(),[query,setQuery]=React.useState(''),[error,setError]=React.useState(''),[status,setStatus]=React.useState(''),[matches,setMatches]=React.useState<string[]>([]),[busy,setBusy]=React.useState(false);
 const [showCatalog,setShowCatalog]=React.useState(false);
 const mounted=React.useRef(true),generation=React.useRef(0);
 React.useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;generation.current++;};},[]);
 React.useEffect(()=>()=>{if(photo&&Platform.OS!=='web'&&photo.startsWith(Paths.cache.uri)){try{new File(photo).delete();}catch{}}},[photo]);
 const usePhoto=async(uri:string)=>{
  const epoch=++generation.current;
  const alive=()=>mounted.current&&generation.current===epoch;
  if(!mounted.current)return;
  setPhoto(uri);setQuery('');setError('');setMatches([]);setStatus('Ищем визуально похожие предметы…');
  const refs=objects.flatMap(e=>e.photos.map(p=>({id:e.id,uri:photoUri(museumId,p)}))).filter((r):r is {id:string;uri:string}=>!!r.uri);
  if(!refs.length){setStatus('Не удалось узнать экспонат. Опишите его или выберите из списка.');return;}
  if(refs.length>60){setStatus('Не удалось узнать экспонат. Опишите его или выберите из списка.');return;}
  try{
   const sig=await visualSignature(uri);
   const descriptors:{id:string;signature:number[]}[]=[];
   for(let i=0;i<refs.length&&alive();i+=4){
    const batch=await Promise.all(refs.slice(i,i+4).map(async r=>{try{return {id:r.id,signature:await visualSignature(r.uri)}}catch{return null;}}));
    for(const result of batch)if(result)descriptors.push(result);
   }
   if(!alive())return;
   const ids=visualMatches(sig,descriptors);setMatches(ids);
   setStatus(ids.length?'Выберите свой экспонат среди похожих.':descriptors.length?'Не удалось узнать экспонат. Опишите его или выберите из списка.':'Не удалось узнать экспонат. Опишите его или выберите из списка.');
  }catch{if(alive())setStatus('Не удалось сравнить изображения. Опишите предмет.');}
 };
 const choose=async(camera:boolean)=>{
  if(busy)return;setError('');
  // Expo web's file input may not resolve on cancel; do not lock the page.
  if(Platform.OS!=='web')setBusy(true);
  try{
   if(camera&&Platform.OS!=='web'){
    const p=await ImagePicker.requestCameraPermissionsAsync();
    if(!p.granted){setError('Разрешите камеру в настройках или загрузите фото из галереи.');return;}
   }
   const opts:ImagePicker.ImagePickerOptions={mediaTypes:['images'],quality:.75,allowsEditing:false,exif:false,base64:false};
   const result=await (camera?ImagePicker.launchCameraAsync(opts):ImagePicker.launchImageLibraryAsync(opts));
   if(!result.canceled&&result.assets?.[0]?.uri&&mounted.current)void usePhoto(result.assets[0].uri);
  }catch{if(mounted.current)setError('Не удалось открыть '+(camera?'камеру':'галерею')+'. Попробуйте ещё раз.');}
  finally{if(mounted.current)setBusy(false);}
 };
 React.useEffect(()=>{
  if(Platform.OS==='android')ImagePicker.getPendingResultAsync().then(r=>{if(r&&'canceled' in r&&!r.canceled&&r.assets?.[0]?.uri&&mounted.current)void usePhoto(r.assets[0].uri);}).catch(()=>{});
 },[]);
 const hasPhotos=objects.some(e=>e.photos.length>0);
 const suggestions=query.trim()?searchPhotoObjects(objects,query):matches.flatMap(id=>objects.filter(o=>o.id===id));
 return <View style={{gap:14}}>
  <T v="name">{hasPhotos?'Фото экспоната':'Поиск по описанию'}</T>
  {!hasPhotos&&<T color={c.muted}>Музей ещё не загрузил фотографии для сравнения. Найдите предмет по названию, описанию или в каталоге.</T>}
  {hasPhotos&&(!photo?<><T color={c.text2}>{variant==='thread'?'Сфотографируйте предмет, с которого хотите начать маршрут.':'Сфотографируйте экспонат или загрузите снимок.'}</T><Btn title="Сделать фото" kind="thread" icon={Camera} onPress={()=>choose(true)} loading={busy}/><Btn title="Загрузить из галереи" icon={ImagePlus} kind="dark" onPress={()=>choose(false)} disabled={busy}/></>:<>
   <Image source={{uri:photo}} style={{width:'100%',height:216,borderRadius:16,backgroundColor:c.surface}} resizeMode="contain"/>
   <T v="small" color={c.muted}>{status}</T>
   <Btn title="Другой снимок" icon={Camera} kind="dark" onPress={()=>{generation.current++;setPhoto(undefined);setQuery('');setMatches([]);setStatus('');}}/>
  </>)}
   <View style={{flexDirection:'row',alignItems:'center',gap:8,backgroundColor:c.surface2,borderRadius:12,paddingHorizontal:12}}><Search size={20} color={c.muted}/><TextInput value={query} onChangeText={setQuery} placeholder="Например, старый телевизор" placeholderTextColor={c.muted} accessibilityLabel="Описание предмета" style={{minHeight:50,flex:1,color:c.text,fontSize:16}}/></View>
   {suggestions.length>0&&<><T v="strong">{query.trim()?'Предметы по описанию':'Похожие предметы'}</T>{suggestions.map(e=><Card key={e.id} onPress={()=>onSelect(e)} style={{flexDirection:'row',alignItems:'center',gap:12}}>{e.photos.length>0&&<Thumb museumId={museumId} photo={e.photos[0]} size={68}/>}<View style={{flex:1,gap:3}}><T v="strong">{e.title}</T>{e.year&&<T v="small" color={c.muted}>{e.year}</T>}<T v="caption" color={c.gold}>Это мой предмет</T></View></Card>)}</>}
   {query.trim()&&!suggestions.length&&<T v="small" color={c.muted}>Нет подходящих предметов по описанию.</T>}
   {onTheme&&<Btn title="Не нашёл предмет" sub="Начать маршрут по интересу без распознавания" kind="dark" onPress={()=>onTheme(query)}/>}
  <Btn title={showCatalog?'Скрыть каталог':'Выбрать предмет вручную'} kind="dark" onPress={()=>setShowCatalog(!showCatalog)}/>
  {showCatalog&&objects.map(e=><Btn key={e.id} title={e.title} sub={/^\d+$/.test(e.id)?'№ '+e.id:undefined} kind="dark" onPress={()=>onSelect(e)}/>)}
  {!!error&&<T color={c.danger}>{error}</T>}
  {hasPhotos&&<T v="caption" color={c.muted}>Снимок используется только на устройстве и не отправляется на сервер.</T>}
  {variant==="thread"&&<Btn title="Вернуться к нитям" kind="dark" icon={X} onPress={onCancel}/>}
 </View>;
}
