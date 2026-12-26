import React, {useMemo} from 'react';
import {WebView} from 'react-native-webview';
import {mapHtml,MapPoint} from './map-html';
export type {MapPoint};
export type MapProps={points:MapPoint[];me:{lat:number;lon:number}|null;dark:boolean;accent:string;onPick:(id:string|null)=>void;onError:()=>void;onReady:()=>void};
export function MapView({points,me,dark,accent,onPick,onError,onReady}:MapProps){
 const html=useMemo(()=>mapHtml(points,me,dark,accent),[points,me,dark,accent]);
 return <WebView originWhitelist={['about:blank','https://openfreemap.org']} source={{html,baseUrl:'https://openfreemap.org'}} style={{flex:1,backgroundColor:dark?'#302e2b':'#e8ebe7'}} allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false} javaScriptCanOpenWindowsAutomatically={false} setSupportMultipleWindows={false} onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url==='https://openfreemap.org/'} onError={onError} onMessage={e=>{try{if(e.nativeEvent.data.length>2048)return;const m=JSON.parse(e.nativeEvent.data);if(m.type==='pick'&&(m.id===null||points.some(p=>p.id===m.id)))onPick(m.id);else if(m.type==='error')onError();else if(m.type==='ready')onReady();}catch{}}}/>;
}
