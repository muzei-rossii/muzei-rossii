import {Reveal} from '@/components/reveal';
import { Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold } from '@expo-google-fonts/onest';
import { Unbounded_600SemiBold } from '@expo-google-fonts/unbounded';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { LaunchScreen } from '@/components/brand';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PlayerProvider } from '@/lib/player';
import { StoreProvider, useColors, useIsDark, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { ready } = useStore();
  const c = useColors();
  const isDark = useIsDark();
  const [launch,setLaunch] = useState(true);
  const [fontTimeout, setFontTimeout] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setFontTimeout(true), 3500);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!launch && typeof document !== 'undefined') document.documentElement.dataset.museumReady = '1';
  }, [launch]);
  const [fontsLoaded,fontError] = useFonts({ Unbounded_600SemiBold, Onest_400Regular, Onest_500Medium, Onest_600SemiBold, Onest_700Bold });

  useEffect(() => {
    if ((fontsLoaded || fontError || fontTimeout) && ready) {
      SplashScreen.hideAsync().catch(() => {});
      const timer=setTimeout(()=>setLaunch(false),480);
      return ()=>clearTimeout(timer);
    }
  }, [fontsLoaded, fontError, ready, fontTimeout]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  if ((!fontsLoaded && !fontError && !fontTimeout) || !ready) return <View style={{flex:1}}><LaunchScreen/></View>;

  return (
    <View style={{flex:1}}>
      <StatusBar style={launch || isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'slide_from_right' }}>
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="exhibit/[museumId]/[id]" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
      {launch && <Reveal style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'#08090B'}} zoom><LaunchScreen/></Reveal>}
    </View>
  );
}

export default function Layout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <PlayerProvider>
          <Root />
        </PlayerProvider>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
