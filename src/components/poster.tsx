import React from 'react';import {View} from 'react-native';import Svg,{G,Path,Circle} from 'react-native-svg';
export function Poster({id}:{id:string}){
 const i=['korolev-house','polytech','gim','pushkin','moscow-museum','victory'].indexOf(id);
 const [bg,ink]=[['#192953','#a6cfff'],['#174036','#8ce5b5'],['#972137','#ffb18e'],['#43316c','#e4c8ff'],['#1b436b','#7ee3fa'],['#713229','#ffcb86']][i]||['#242139','#bdaeef'];
 return <View style={{flex:1,backgroundColor:bg}}>
  <Svg width="100%" height="100%" viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice">
   <G fill="none" stroke={ink} strokeWidth={1.4}>
    {Array.from({length:18},(_,k)=>i===0?<Path key={k} d="M 0 90 A 120 33 0 1 0 240 90 A 120 33 0 1 0 0 90" transform={'rotate('+(-60+k*4)+' 120 90)'}/>:i===1?<Circle key={k} cx={110+32*Math.sin(k*.28)} cy={90+28*Math.cos(k*.28)} r={21+4*k}/>:<Path key={k} transform={'translate('+(k*8-44)+' '+(k*2-18)+')'} d={i===2?'M0 220V95L40 15L80 95V220':i===3?'M0 200V70A52 52 0 0 1 104 70V200':i===4?'M0 200V72L100 12V142L200 82V200':'M0 220L85 10L145 220'}/>)}
   </G>
   {i===0&&<Circle cx={120} cy={90} r={17} fill="#ff543d"/>}
  </Svg>
 </View>
}
