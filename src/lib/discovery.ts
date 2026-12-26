import type { Exhibit, Pack } from '../data/types';

export function chronology(pack: Pack) {
  const year = (e: Exhibit) => Number(e.year?.match(/\d{4}/)?.[0] ?? Infinity);
  return pack.exhibits.filter((e) => e.available !== false).sort((a, b) => year(a) - year(b));
}

// Digital stories can include landmarks. Physical threads use thread.ts exclusively.
export function itinerary(pack: Pack, minutes: number, theme: string) {
  const timeline = chronology(pack);
  const preferred = timeline.filter((e) => e.tags?.includes(theme));
  const ordered = [...new Set([...preferred, ...timeline])];
  return ordered.slice(0, minutes === 60 ? 12 : minutes === 30 ? 6 : 3);
}

export function readRoute(pack: Pack, value: unknown) {
  if (typeof value !== 'string' || !/^\d{1,6}(,\d{1,6}){0,11}$/.test(value)) return [];
  const ids = value.split(',');
  if (new Set(ids).size !== ids.length) return [];
  const available = chronology(pack);
  const items = ids.map((id) => available.find((e) => e.id === id)).filter((e): e is Exhibit => !!e);
  return items.length === ids.length ? items : [];
}

export function related(pack: Pack, root: Exhibit) {
  return chronology(pack).flatMap((e) => {
    const link = root.links?.find((l) => l.to === e.id) ?? e.links?.find((l) => l.to === root.id);
    return e.id !== root.id && link ? [{ item: e, link }] : [];
  });
}

export function extraStory(pack: Pack, ids: string[]) {
  if (new Set(ids).size < 3) return;
  const visited = chronology(pack).filter((e) => ids.includes(e.id));
  if (visited.length < 3) return;
  return visited
    .flatMap((e) => related(pack, e))
    .find((x) => x.item.visitKind === 'story' && !ids.includes(x.item.id));
}

export function demoCode(raw: string, site: string) {
  if (!raw.startsWith(site + '/demo?')) return;
  const path = raw.slice(site.length);
  if (/^\/demo\?route=\d{1,6}(,\d{1,6}){0,11}&level=(short|kid|long)$/.test(path)) return path;
}
