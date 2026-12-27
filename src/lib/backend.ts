import { pagesBase } from './web-base';
import {useEffect,useState} from 'react';
import {Platform} from 'react-native';
export function useBackendReady(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  if(pagesBase||Platform.OS!=='web'||typeof window==='undefined')return;
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),3000);
  fetch('/api/status',{credentials:'same-origin',signal:controller.signal,cache:'no-store'}).then(async r=>{
   if(r.ok&&r.headers.get('content-type')?.includes('application/json')){const b=await r.json();if(b?.museumCabinet===true)setReady(true);}
  }).catch(()=>{}).finally(()=>clearTimeout(timer));
  return ()=>{clearTimeout(timer);controller.abort();};
 },[]);
 return ready;
}

