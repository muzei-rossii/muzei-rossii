import React from 'react';
import Svg, {Path, Circle} from 'react-native-svg';
export function ThreadMark({size=54,color='#FFD052'}:{size?:number;color?:string}){
 return <Svg width={size} height={size*0.68} viewBox="0 0 100 68" accessibilityLabel="Нить с тремя точками">
  <Path d="M7 51 C25 51 31 11 50 32 S77 53 93 13" stroke={color} strokeWidth={2.8} fill="none" strokeLinecap="round"/>
  <Circle cx={7} cy={51} r={4.5} fill={color}/><Circle cx={50} cy={32} r={4.5} fill={color}/><Circle cx={93} cy={13} r={4.5} fill={color}/>
 </Svg>;
}
