import React from 'react';
import {AccessibilityInfo,Animated,Easing,Platform,StyleProp,ViewStyle} from 'react-native';

export function Reveal({children,style,zoom=false}:{children:React.ReactNode;style?:StyleProp<ViewStyle>;zoom?:boolean}){
 const value=React.useRef(new Animated.Value(1)).current;
 React.useEffect(()=>{
  let live=true;
  const start=(reduce:boolean)=>{
   if(!live||reduce)return;
   value.setValue(0);
   Animated.timing(value,{toValue:1,duration:zoom?390:265,easing:Easing.out(Easing.cubic),useNativeDriver:Platform.OS!=='web'}).start();
  };
  if(Platform.OS==='web'&&typeof window!=='undefined')start(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  else AccessibilityInfo.isReduceMotionEnabled().then(start).catch(()=>{});
  return ()=>{live=false;value.stopAnimation()};
 },[value,zoom]);
 return <Animated.View style={[style,{opacity:value.interpolate({inputRange:[0,1],outputRange:[.35,1]}),transform:zoom?[{scale:value.interpolate({inputRange:[0,1],outputRange:[1.045,1]})}]:[{translateY:value.interpolate({inputRange:[0,1],outputRange:[10,0]})}]}]}>{children}</Animated.View>;
}
