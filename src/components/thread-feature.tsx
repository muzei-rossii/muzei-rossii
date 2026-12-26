import React from 'react';
import { ArrowRight, Info, X } from 'lucide-react-native';
import { Modal, Pressable, View } from 'react-native';
import { T, Btn, IconBtn } from './ui';
import { useColors } from '@/lib/store';
import { ThreadMark } from './thread-mark';

export function ThreadFeature({onPress, resume=false, exhibit=false, tile=false}:{onPress:()=>void; resume?:boolean; exhibit?:boolean;tile?:boolean}) {
 const c=useColors(),[info,setInfo]=React.useState(false);
 const title=resume?'Продолжить нить':'Нити истории';
 const sub=resume?'Вернуться к маршруту':exhibit?'Связанные предметы':'Начать свой маршрут';
 return <>
  <View style={{flex:tile?1:undefined,marginTop:tile?0:12,minHeight:tile?148:92,borderRadius:18,backgroundColor:"#191712",borderWidth:1,borderColor:"#9B7938",overflow:'hidden'}}>
   <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={resume?'Продолжить нить':'Начать нить. Нити истории'} style={({pressed})=>({flex:1,padding:14,gap:12,justifyContent:'space-between',flexDirection:tile?'column':'row',alignItems:tile?'flex-start':'center',opacity:pressed?.72:1})}>
    <View style={{backgroundColor:'#16171A',borderRadius:12,paddingHorizontal:7,paddingVertical:4,alignSelf:'flex-start'}}><ThreadMark size={48}/></View>
    <View style={{flex:tile?undefined:1,gap:3,paddingRight:tile?0:30}}><T v="h3" color="#FFD052">{title}</T><T v="small" color="#F2E3C5">{sub}</T></View>
    {!tile&&<ArrowRight color="#FFD052" size={19}/>}
   </Pressable>
   <View style={{position:'absolute',top:3,right:3}}><IconBtn size={44} icon={Info} color="#FFE6AC" label="Что такое Нити истории?" onPress={()=>setInfo(true)}/></View>
  </View>
  <Modal visible={info} transparent animationType="fade" onRequestClose={()=>setInfo(false)}>
   <View style={{flex:1,backgroundColor:'rgba(0,0,0,.65)',justifyContent:'center',padding:24}}>
    <View accessibilityViewIsModal style={{backgroundColor:c.bg,borderRadius:22,padding:20,gap:14,maxWidth:460,width:'100%',alignSelf:'center'}}>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><View style={{backgroundColor:'#16171A',padding:8,borderRadius:12}}><ThreadMark size={54}/></View><IconBtn icon={X} label="Закрыть" onPress={()=>setInfo(false)}/></View>
     <T v="name">Нити истории</T><T>Начните с экспоната, который заинтересовал. Гид предложит следующий связанный предмет в этом же музее.</T><T color={c.text2}>Можно изменить тему, пропустить остановку или завершить маршрут. Снимок сравнивается с доступными фотографиями музея. Если совпадения нет, опишите предмет или выберите интерес. Маршрут формируется локально.</T>
     <Btn kind="thread" title={resume?'Продолжить нить':'Начать нить'} onPress={()=>{setInfo(false);onPress();}}/>
    </View>
   </View>
  </Modal>
 </>;
}
