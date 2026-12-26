import type { Exhibit } from '../data/types';
import { isThreadObject } from './thread.ts';

const DIGITS='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~';
function decode(s:string){let n=0;for(const c of s){const i=DIGITS.indexOf(c);if(i<0)throw Error('Неверный хэш');n=n*83+i;}return n;}
const linear=(v:number)=>{const a=v/255;return a<=.04045?a/12.92:((a+.055)/1.055)**2.4;};
const signedSquare=(v:number)=>Math.sign(v)*v*v;

// A low-frequency colour signature; not semantic/AI recognition.
// Blurhash is generated locally by expo-image on native; browser uses canvas.
export function fromBlurhash(hash:string):number[]{
 const size=decode(hash[0]);
 if(size!==21||hash.length!==28)throw Error('Ожидался хэш 4×3');
 const max=(decode(hash[1])+1)/166,dc=decode(hash.slice(2,6));
 const out=[linear(dc>>16),linear((dc>>8)&255),linear(dc&255)];
 for(let i=1;i<12;i++){
  const ac=decode(hash.slice(4+2*i,6+2*i));
  out.push(signedSquare((Math.floor(ac/361)-9)/9)*max,signedSquare((Math.floor(ac/19)%19-9)/9)*max,signedSquare((ac%19-9)/9)*max);
 }
 return out;
}
export function fromPixels(rgba:ArrayLike<number>,width:number,height:number):number[]{
 const result:number[]=[];
 for(let y=0;y<3;y++)for(let x=0;x<4;x++){
  const sum=[0,0,0],factor=x===0&&y===0?1:2;
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const basis=factor*Math.cos(Math.PI*x*i/width)*Math.cos(Math.PI*y*j/height),off=(j*width+i)*4;
   for(let c=0;c<3;c++)sum[c]+=basis*linear(rgba[off+c]);
  }
  result.push(...sum.map(v=>v/(width*height)));
 }
 return result;
}
export function visualDistance(a:number[],b:number[]){
 if(a.length!==36||b.length!==36||[...a,...b].some(v=>!Number.isFinite(v)))return Infinity;
 return Math.sqrt(a.reduce((sum,v,i)=>sum+(v-b[i])**2*(i<3?2:1),0)/36);
}
export function visualMatches(query:number[],refs:{id:string;signature:number[]}[],limit=4){
 const scores=new Map<string,number>();
 for(const ref of refs){const d=visualDistance(query,ref.signature);if(d<=.085&&d<(scores.get(ref.id)??Infinity))scores.set(ref.id,d);}
 return [...scores].sort((a,b)=>a[1]-b[1]).slice(0,limit).map(([id])=>id);
}
const words=(s:string)=>s.toLowerCase().replace(/ё/g,'е').match(/[а-яa-z0-9]+/g)??[];
const stop=new Set(['это','как','что','был','предмет','экспонат','фото','на','видно','похож','похожа','стоит','старый','старое','старая']);
export function searchPhotoObjects(objects:Exhibit[],description:string,limit=4):Exhibit[]{
 const tokens=words(description).filter(w=>w.length>=3&&!stop.has(w)).map(w=>w.length>=5?w.slice(0,-2):w);
 if(!tokens.length)return [];
 return objects.filter(isThreadObject).map(e=>{
  const name=words(e.title),metadata=words([e.year,e.purpose,e.epoch,...(e.tags??[]),...(e.technologies??[]),...(e.people??[])].filter(Boolean).join(' '));
  const score=tokens.reduce((s,t)=>s+(name.some(w=>w.startsWith(t))?4:metadata.some(w=>w.startsWith(t))?1:0),0);
  return {e,score};
 }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,limit).map(x=>x.e);
}
