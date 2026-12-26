import React from 'react';
import { ArrowUp } from 'lucide-react-native';
import { AccessibilityInfo, Pressable, ScrollView, type ScrollViewProps, View } from 'react-native';
import { useColors } from '@/lib/store';

// Only shown on long vertical screens; never replaces native scrolling.
export function TopScroll({style, children, onScroll, topButtonBottom=16, ...props}: ScrollViewProps & {topButtonBottom?:number}) {
  const c=useColors();
  const ref=React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [visible,setVisible]=React.useState(false);
  return <View style={[{flex:1},style]}>
    <ScrollView {...props} ref={ref} style={{flex:1}} scrollEventThrottle={32} onScroll={event=>{
      const {contentOffset,layoutMeasurement}=event.nativeEvent;
      setVisible(contentOffset.y>Math.max(320,layoutMeasurement.height*.65));
      onScroll?.(event);
    }}>{children}</ScrollView>
    {visible&&<Pressable accessibilityRole="button" accessibilityLabel="Вернуться вверх" onPress={async()=>{
      const reduced=await AccessibilityInfo.isReduceMotionEnabled().catch(()=>false);
      ref.current?.scrollTo({y:0,animated:!reduced});
    }} style={{position:'absolute',right:16,bottom:topButtonBottom,width:48,height:48,borderRadius:24,borderWidth:1,borderColor:c.line,backgroundColor:c.surface,alignItems:'center',justifyContent:'center',elevation:4,shadowColor:'#000',shadowOpacity:.14,shadowRadius:8,shadowOffset:{width:0,height:2}}}>
      <ArrowUp size={22} strokeWidth={2} color={c.text}/>
    </Pressable>}
  </View>;
}
