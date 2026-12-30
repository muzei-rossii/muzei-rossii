import { SITE_URL } from './content';
import {useEffect,useState} from 'react';
import {AppState} from 'react-native';
export function useBackendReady(){
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let active=true,controller:AbortController|undefined;
  const refresh=()=>{
   controller?.abort();
   const request=new AbortController();controller=request;
   const timer=setTimeout(()=>request.abort(),4000);
   fetch(SITE_URL+'/api/status',{credentials:'omit',signal:request.signal,cache:'no-store'}).then(async r=>{
     const ok=r.ok&&r.headers.get('content-type')?.includes('application/json')&&(await r.json())?.museumCabinet===true;
     if(active&&controller===request)setReady(!!ok);
   }).catch(()=>{if(active&&controller===request)setReady(false);}).finally(()=>clearTimeout(timer));
  };
  refresh();
  const subscription=AppState.addEventListener('change',state=>{if(state==='active')refresh();});
  return ()=>{active=false;controller?.abort();subscription.remove();};
 },[]);
 return ready;
}
