import React from 'react';
import {View} from 'react-native';
import {Play,ChevronRight} from 'lucide-react-native';
import {router} from 'expo-router';
import {Card,T} from './ui';
import {usePack} from '@/lib/content';
import {tourById} from '@/lib/museum';
import {useColors,type Progress} from '@/lib/store';
export function ResumeTour({mid,progress,name}:{mid:string;progress:Progress;name?:string}){
 const c=useColors(),{pack,loading}=usePack(mid);
 const tour=pack&&tourById(pack,progress.tourId), id=tour?.stops[progress.index];
 if(!id)return null;
 return <Card style={{flexDirection:'row',alignItems:'center',gap:12}} onPress={()=>router.push(`/exhibit/${mid}/${id}?tour=${progress.tourId}&i=${progress.index}`)}>
  <Play size={22} color={c.accent}/><View style={{flex:1,gap:3}}><T v="caption" color={c.muted}>Продолжить экскурсию · {progress.index+1} из {tour!.stops.length}</T><T v="strong">{progress.title}</T>{!!name&&<T v="small" color={c.muted}>{name}</T>}</View><ChevronRight size={20} color={c.muted}/>
 </Card>
}
