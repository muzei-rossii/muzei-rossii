import type { Exhibit, Pack } from '../data/types';
export type Thread = { interest: string; visited: string[]; current?: string; skipped: string[]; updated: number };
export function interests(pack: Pack) {
  return [...new Set(pack.exhibits.flatMap(e => e.tags ?? []))];
}
export function recommend(pack: Pack, thread: Thread): Exhibit[] {
  const prior = pack.exhibits.find(e => e.id === thread.current);
  const hall = pack.halls.findIndex(h => h.id === prior?.hall);
  return pack.exhibits.filter(e=>!thread.visited.includes(e.id)&&!thread.skipped.includes(e.id)&&e.id!==thread.current&&(e.tags??[]).includes(thread.interest))
    .sort((a,b)=>{
      const distance=(e:Exhibit)=>{const i=pack.halls.findIndex(h=>h.id===e.hall);return hall<0||i<0?999:Math.abs(i-hall);};
      return distance(a)-distance(b)||pack.exhibits.indexOf(a)-pack.exhibits.indexOf(b);
    });
}
export function startThread(interest: string, exhibitId?: string): Thread {
  return {interest, current: exhibitId, visited: exhibitId?[exhibitId]:[], skipped:[], updated:Date.now()};
}
