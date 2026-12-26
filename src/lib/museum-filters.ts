import type {CatalogMuseum} from '../data/types';
export const museumFilters = [{id:'all',title:'Все'},{id:'guide',title:'С гидом'},{id:'history',title:'История'},{id:'art',title:'Искусство'},{id:'tech',title:'Наука и техника'},{id:'kids',title:'Для детей'},{id:'saved',title:'Скачанные'}] as const;
export type MuseumFilter = typeof museumFilters[number]['id'];
export function matchesMuseum(m:CatalogMuseum,f:MuseumFilter,saved=false){
 if(f==='all')return true;if(f==='guide')return m.connected;if(f==='kids')return !!m.hasKids;if(f==='saved')return saved;
 const t=(m.name+' '+(m.about??'')).toLowerCase();
 return f==='art'?/искусств|галере|театр|живопис/.test(t):f==='tech'?/техник|телевиден|космос|космонавт|наук|конструктор|политех/.test(t):/истори|усадьб|мемориал|побед|дом-музей/.test(t);
}
