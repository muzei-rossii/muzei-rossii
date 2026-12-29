import type { Exhibit, Level, Pack, Tour } from '@/data/types';

// Текст нужного уровня. Если музей его не сделал, берём ближайший.
export function exhibitText(e: Exhibit, level: Level) {
  return e.text[level] ?? e.text.long ?? e.text.short ?? e.text.kid ?? '';
}

export function hasKids(pack: Pack) {
  return pack.exhibits.some((e) => !!e.text.kid);
}

// Зал или ориентир («второй этаж»). Если залов нет, строки просто не будет.
export function hallTitle(pack: Pack, hallId?: string) {
  if (!hallId) return undefined;
  const h = pack.halls.find((x) => x.id === hallId);
  if (!h) return undefined;
  return h.title.replace(/^Зал\s+(\d+)\..*$/, 'Зал $1');
}

export function exhibitMeta(pack: Pack, e: Exhibit) {
  return [e.visitKind==='story'?'Историческая справка':e.visitKind==='external'?'Объект вне экспозиции':/^e-[0-9a-f]{8}-[0-9a-f]{3}$/i.test(e.id)?'Экспонат':'№ '+e.id, e.available===false?'Временно недоступен':undefined, hallTitle(pack, e.hall), e.year].filter(Boolean).join(' · ');
}

export function exhibitById(pack: Pack, id: string) {
  return pack.exhibits.find((e) => e.id === id);
}

export function tourById(pack: Pack, id?: string) {
  if(id?.startsWith('time-')){
    const [,minutes,level,speed]=id.split('-');
    if(['15','30','60'].includes(minutes)&&['long','kid','short'].includes(level)&&[.75,1,1.25,1.5,2].includes(+speed))
      return timed(pack,+minutes,level as Level,+speed);
  }
  const tour=id ? pack.tours.find(t=>t.id===id) : undefined;
  if(!tour)return;
  const stops=tour.stops.filter(s=>pack.exhibits.some(e=>e.id===s&&e.available!==false));
  return stops.length?{...tour,stops}:undefined;
}

export function tourMinutesLeft(t: Tour, index: number) {
  return Math.max(5, Math.round((t.minutes * (t.stops.length - index)) / t.stops.length / 5) * 5);
}

export function plural(n: number, one: string, few: string, many: string) {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export const audioguides = (n: number) => `${n} ${plural(n, 'аудиогид', 'аудиогида', 'аудиогидов')}`;
export const exhibitsWord = (n: number) => `${n} ${plural(n, 'экспонат', 'экспоната', 'экспонатов')}`;
export const museumsWord = (n: number) => `${n} ${plural(n, 'музей', 'музея', 'музеев')}`;

export function today() {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`;
}

// Для поиска: без регистра и без разницы между е и ё
export const norm = (s: string) => s.toLowerCase().replace(/ё/g, 'е').trim();

// Keep the museum's order. Pick landmarks first, then fill gaps within the budget.
export function timed(pack:Pack,minutes:number,level:Level,speed:number):Tour|undefined {
 const base=pack.tours.find(t=>t.kind==='overview')||pack.tours[0];
 if(!base)return;
 const items=base.stops.map(id=>exhibitById(pack,id)).filter((e):e is Exhibit=>!!e&&e.available!==false);
 const selected=new Set<number>();
 let used=0;
 const order=items.map((_,i)=>i);
 while(order.length){
  const distance=(i:number)=>Math.min(...Array.from(selected,j=>Math.abs(i-j)));
  if(selected.size)order.sort((a,b)=>distance(b)-distance(a));
  const i=order.shift()!,e=items[i];
  const cost=4+exhibitText(e,level).split(/\s+/).length/(120*speed);
  const next=Array.from(selected).concat(i).sort((a,b)=>a-b);
  const walk=next.reduce((n,k,j)=>n+(j?0.5+Math.abs(k-next[j-1])*.35+(items[k].hall!==items[next[j-1]].hall?1:0):0),0);
  if(used+cost+walk<=minutes){selected.add(i);used+=cost}
 }
 const stops=items.filter((_,i)=>selected.has(i)).map(e=>e.id);
 if(!stops.length)return;
 return {id:'time-'+minutes+'-'+level+'-'+speed,title:'До '+minutes+' минут',kind:'theme',minutes,stops,subtitle:exhibitsWord(stops.length)+' · '+new Set(items.filter(e=>stops.includes(e.id)).map(e=>e.hall)).size+' '+plural(new Set(items.filter(e=>stops.includes(e.id)).map(e=>e.hall)).size,'зал','зала','залов')};
}
