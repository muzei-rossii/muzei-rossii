import { Image } from 'expo-image';
import { Platform } from 'react-native';
import { fromBlurhash, fromPixels } from './photo-match';

async function computeSignature(uri:string):Promise<number[]>{
 if(Platform.OS!=='web'){
  const hash=await Image.generateBlurhashAsync(uri,[4,3]);
  if(!hash)throw Error('Не удалось прочитать изображение');
  return fromBlurhash(hash);
 }
 const img=new globalThis.Image();
 if(/^https?:/.test(uri))img.crossOrigin='anonymous';
 const loaded=new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error('Не удалось прочитать изображение'));});
 img.src=uri;
 await loaded;
 const canvas=document.createElement('canvas');
 canvas.width=32;canvas.height=32;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)throw Error('Изображение недоступно');
 ctx.drawImage(img,0,0,32,32);
 return fromPixels(ctx.getImageData(0,0,32,32).data,32,32);
}

export async function visualSignature(uri:string):Promise<number[]>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{return await Promise.race([computeSignature(uri),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Error('Изображение не загрузилось')),4500);})]);}
 finally{if(timer)clearTimeout(timer);}
}
