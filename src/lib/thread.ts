import type { Exhibit, Pack, ThreadLink } from '../data/types';

export type Thread = { interest: string; visited: string[]; current?: string; skipped: string[]; updated: number; finished?: boolean; steps?: { id: string; interest: string; reason?: string }[] };
export type Recommendation = { exhibit: Exhibit; reason: string; kind: ThreadLink['kind'] | 'theme'; score: number };
export type ThreadContext = { favorites?: string[]; seen?: string[] };

export function isThreadObject(e: Exhibit): boolean { return e.visitKind === "object" && e.available !== false; }

export function interests(pack: Pack) {
  return [...new Set(pack.exhibits.filter(isThreadObject).flatMap(e => e.tags ?? []))];
}

// Only explicit editorial relationships or shared editorial tags. Never infer
// a floor plan, causal relationship or fact from similar words or dates.
export function recommendations(pack: Pack, thread: Thread, context: ThreadContext = {}): Recommendation[] {
  if (thread.finished) return [];
  const prior = pack.exhibits.find(e => e.id === thread.current);
  const excluded = new Set([...thread.visited, ...thread.skipped, ...(context.seen ?? [])]);
  const favorite = new Set(context.favorites ?? []);
  return pack.exhibits.flatMap((e): Recommendation[] => {
    if (!isThreadObject(e) || e.id===thread.current || excluded.has(e.id)) return [];
    const link = (prior?.links ?? []).find(l=>l.to===e.id && l.theme===thread.interest) ??
      (e.links ?? []).find(l=>l.to===prior?.id && l.theme===thread.interest);
    if (!link && !e.tags?.includes(thread.interest)) return [];
    const shared = prior?.tags?.includes(thread.interest) ?? false;
    const reason = link?.reason ?? (shared ? `У обоих экспонатов в музейном каталоге указана тема «${thread.interest}».` : `Экспонат относится к выбранной теме «${thread.interest}».`);
    return [{ exhibit:e, reason, kind:link?.kind ?? 'theme', score:(link?50+(link.kind==='technology'?30:link.kind==='theme'?0:20):0)+(shared?10:0)+(favorite.has(e.id)?5:0)+(prior?.hall && prior.hall===e.hall?1:0) }];
  }).sort((a,b)=>b.score-a.score || pack.exhibits.indexOf(a.exhibit)-pack.exhibits.indexOf(b.exhibit));
}
export function recommend(pack: Pack, thread: Thread): Exhibit[] { return recommendations(pack,thread).map(x=>x.exhibit); }
export function startThread(interest: string, exhibitId?: string): Thread {
  return {interest, current: exhibitId, visited: exhibitId?[exhibitId]:[], skipped:[], updated:Date.now(), steps:exhibitId?[{id:exhibitId,interest}]:[]};
}
export function changeInterest(thread: Thread, interest: string): Thread {
  return {...thread,interest,finished:false,updated:Date.now()};
}
export function visit(thread: Thread, option: Recommendation): Thread {
  const id=option.exhibit.id;
  if(thread.visited.includes(id)||thread.skipped.includes(id)||thread.finished||!isThreadObject(option.exhibit))return thread;
  return {...thread,current:id,visited:[...thread.visited,id],steps:[...(thread.steps??thread.visited.map(id=>({id,interest:thread.interest}))),{id,interest:thread.interest,reason:option.reason}],updated:Date.now()};
}
export function skip(thread: Thread, id: string): Thread {
  return {...thread,skipped:[...new Set([...thread.skipped,id])],updated:Date.now()};
}
export function finish(thread: Thread): Thread {return {...thread,finished:true,updated:Date.now()};}

export function matchInterest(input: string, themes: string[]): string | undefined {
 const norm = (v: string) => v.toLowerCase().replace(/ё/g,"е").trim();
 const q=norm(input);
 if(!q)return;
 const direct=themes.find(t=>norm(t)===q || q.includes(norm(t)));
 if(direct)return direct;
 const aliases: Record<string, RegExp> = {
   "Изобретения": /техник|устройств|изобрет|работа|работает|телевизор|камера|механизм|конструкц/,
   "За кадром": /студи|съем|режисс|пульт|оператор|снима|за кадром/,
   "Телевидение дома": /дом|семь|быт|зрител|смотрел/,
   "История телевидения": /истори|прошл|начал|первые|развитие/
 };
 return themes.find(t=>aliases[t]?.test(q));
}

export function hasActiveThread(pack: Pack, thread?: Thread): boolean {
 return !!thread && !thread.finished && (thread.current ? !!pack.exhibits.find(e=>e.id===thread.current&&isThreadObject(e)) && thread.visited.includes(thread.current) : thread.visited.length===0 && interests(pack).includes(thread.interest));
}
