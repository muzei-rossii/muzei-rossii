import type { Exhibition } from '../data/types';
export type ExhibitionStatus='permanent'|'current'|'upcoming'|'past'|'unknown';
export function dateKey(value?:string):number|undefined{
 if(!value)return;
 const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
 if(!m)return;
 const d=Number(m[1]),month=Number(m[2]),year=Number(m[3]);
 if(year<1000||year>9999||month<1||month>12||d<1||d>new Date(year,month,0).getDate())return;
 return year*10000+month*100+d;
}
export function localToday(now=new Date()){return now.getFullYear()*10000+(now.getMonth()+1)*100+now.getDate();}
export function exhibitionStatus(x:Exhibition,today=localToday()):ExhibitionStatus{
 if(x.kind==='permanent')return 'permanent';
 const from=dateKey(x.from),to=dateKey(x.to);
 if(to!==undefined&&to<today)return 'past';
 if(from!==undefined&&from>today)return 'upcoming';
 if(from!==undefined&&from<=today)return 'current';
 return 'unknown';
}
export const exhibitionLabels:Record<ExhibitionStatus,string>={permanent:'Постоянная экспозиция',current:'Сейчас проходит',upcoming:'Предстоящая выставка',past:'Завершена',unknown:'Даты уточняются'};
export function exhibitionDates(x:Exhibition){
 if(x.kind==='permanent')return 'Постоянная экспозиция';
 if(x.from&&x.to)return `${x.from} - ${x.to}`;
 if(x.from)return `с ${x.from}`;
 if(x.to)return `до ${x.to}`;
 return 'Даты уточняются';
}
