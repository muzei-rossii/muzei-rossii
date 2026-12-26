import {Poster} from './poster';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Building2, Camera, Landmark, Rocket, Tv } from 'lucide-react-native';
import React, { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { T } from './ui';
import { Photo } from '@/data/types';
import { photoUri } from '@/lib/content';

export const covers: Record<string, { uri: string; author: string; license: string; page: string; label?: string }> = {
  tv: { uri: 'https://upload.wikimedia.org/wikipedia/commons/b/b9/Ostankino_tower.jpg', author: '[Tycho]', license: 'CC BY-SA 2.5', page: 'https://commons.wikimedia.org/wiki/File:Ostankino_tower.jpg', label: 'Останкинская телебашня' },
  'ostankino-estate': { uri: 'https://upload.wikimedia.org/wikipedia/commons/0/0b/Palace_Ostankino_Moscow-041008.jpg', author: 'Vladimir OKC', license: 'Public domain', page: 'https://commons.wikimedia.org/wiki/File:Palace_Ostankino_Moscow-041008.jpg' },
  cosmo: { uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/bb/Luna_16.jpg/960px-Luna_16.jpg', author: 'Bembmv', license: 'CC BY-SA 3.0', page: 'https://commons.wikimedia.org/wiki/File:Luna_16.jpg' },
  tretyakov: { uri: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d2/State_Tretyakov_Gallery_Moscow.jpg/960px-State_Tretyakov_Gallery_Moscow.jpg', author: 'Bernt Rostad', license: 'CC BY 2.0', page: 'https://commons.wikimedia.org/wiki/File:State_Tretyakov_Gallery_Moscow.jpg' },
};

export function MuseumCover({ id, photo, height = 190, large = false, compactCredit = false, onPress }: { id: string; photo?: Photo; height?: number; large?: boolean; compactCredit?: boolean; onPress?: () => void }) {
  const cover = covers[id];
  const official = photoUri(id, photo);
  const uri = official || cover?.uri;
  const local: Record<string, number> = { tv: require('../../assets/covers/tv.jpg'), 'ostankino-estate': require('../../assets/covers/ostankino-estate.jpg'), cosmo: require('../../assets/covers/cosmo.jpg'), tretyakov: require('../../assets/covers/tretyakov.jpg') };
  const imageSource = !official && local[id] ? local[id] : uri ? {uri} : undefined;
  const [failed, setFailed] = useState<string>();
  const Icon = id === 'tv' ? Tv : id === 'cosmo' ? Rocket : id === 'polytech' ? Camera : id === 'gim' || id === 'ostankino-estate' ? Landmark : Building2;
  const available = !!imageSource && (failed===undefined || failed !== uri);
  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: '#202126' }}>
      <LinearGradient colors={['#35363C', '#222329', '#101114']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Icon size={large ? 96 : 45} strokeWidth={0.9} color="#9D9EA4" />
      </LinearGradient>
      {!available&&<Poster id={id}/>}
      {available && <Image source={imageSource} style={{ width:'100%', height:'100%' }} contentFit="cover" transition={250} onError={() => setFailed(uri)} />}
      {large&&<LinearGradient pointerEvents="none" colors={['#00000000','#00000022','#000000DB']} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>}
      {onPress && <Pressable accessibilityRole="button" accessibilityLabel="Открыть музей" onPress={onPress} style={{position:'absolute',top:0,bottom:0,left:0,right:0}}/>}
      {available && !official && cover && !compactCredit && <Pressable accessibilityLabel={`Источник фотографии: ${cover.author}, ${cover.license}`} onPress={() => Linking.openURL(cover.page).catch(() => {})} style={{ position:'absolute', zIndex:3, bottom: 6, right: 8, maxWidth: '90%', backgroundColor: '#000B', borderRadius: 5, paddingHorizontal: 6, paddingVertical: 3 }}>
        <T color="#FFF" v="caption" style={{ fontSize: 10, lineHeight: 14 }}>{[cover.label, cover.author, cover.license].filter(Boolean).join(' · ')}</T>
      </Pressable>}
    </View>
  );
}
