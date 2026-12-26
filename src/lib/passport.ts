export type JournalEntry={mid:string,date:string,kind:'tour'|'thread'|'visit'|'exhibition',title:string,verified?:boolean,id?:string};
export type Period='month'|'year'|'all';
export function dateParts(s:string){const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s);return m?{day:+m[1],month:+m[2],year:+m[3]}:null}
export function inPeriod(s:string,p:Period,now=new Date()){if(p==='all')return true;const d=dateParts(s);return !!d&&d.year===now.getFullYear()&&(p==='year'||d.month===now.getMonth()+1)}
export function passportStats(journal:JournalEntry[],seen:string[],seenDates:Record<string,string>,catalog:{id:string,city:string,region?:string}[],period:Period='all',now=new Date()){
 const j=journal.filter(x=>inPeriod(x.date,period,now));
 // One visit per institution and calendar date. Digital activity does not prove presence.
 const visits=[...new Map(j.filter(x=>x.kind==='visit').map(x=>[x.mid+'|'+x.date,x])).values()];
 const verified=new Set(j.filter(x=>x.kind==='visit'&&x.verified).map(x=>x.mid+'|'+x.date)).size;
 const mids=[...new Set(visits.map(x=>x.mid))];
 const cities=new Set(catalog.filter(x=>mids.includes(x.id)).map(x=>x.city).filter(Boolean));
 const regions=new Set(catalog.filter(x=>mids.includes(x.id)).map(x=>x.region).filter(Boolean));
 const count=(kind:JournalEntry['kind'])=>j.filter(x=>x.kind===kind).length;
 return {visits:visits.length,verified,museums:mids.length,cities:cities.size,regions:regions.size,exhibits:seen.filter(x=>period==='all'||inPeriod(seenDates[x]||'',period,now)).length,tours:count('tour'),threads:count('thread'),exhibitions:count('exhibition'),mids};
}
export function achievements(s:ReturnType<typeof passportStats>){
 return [
  ['Первое посещение','Отметить первое посещение',s.museums,1],
  ['Музейная коллекция','Посетить 5 разных музеев',s.museums,5],
  ['Коллекционер впечатлений','Посетить 10 разных музеев',s.museums,10],
  ['Любитель музеев','Отметить 20 посещений',s.visits,20],
  ['Подтверждённое посещение','Получить первый подтверждённый штамп',s.verified,1],
  ['Путешественник','Посетить музеи в 3 городах',s.cities,3],
  ['Новые горизонты','Посетить музеи в 5 городах',s.cities,5],
  ['Малая коллекция','Изучить 10 экспонатов',s.exhibits,10],
  ['Внимательный посетитель','Изучить 50 экспонатов',s.exhibits,50],
  ['Сто открытий','Изучить 100 экспонатов',s.exhibits,100],
  ['Первый маршрут','Завершить экскурсию',s.tours,1],
  ['Знаток маршрутов','Завершить 5 экскурсий',s.tours,5],
  ['Связующая нить','Завершить первую нить',s.threads,1],
  ['По следам истории','Завершить 10 нитей',s.threads,10],
  ['Выставочный сезон','Отметить 5 выставок',s.exhibitions,5],
 ].map(([title,description,value,target])=>({title:String(title),description:String(description),value:Number(value),target:Number(target)}));
}
