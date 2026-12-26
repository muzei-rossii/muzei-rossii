import React from 'react';
import {useLocalSearchParams} from 'expo-router';
import Camera from '../(tabs)/camera';
export default function Find(){const {museumId}=useLocalSearchParams<{museumId:string}>();return <Camera key={museumId} contextMuseum={museumId}/>;}
