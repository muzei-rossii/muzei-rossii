import { Exhibit, Level, Pack, Tour } from '@/data/types';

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
  return [`№ ${e.id}`, hallTitle(pack, e.hall), e.year].filter(Boolean).join(' · ');
}

export function exhibitById(pack: Pack, id: string) {
  return pack.exhibits.find((e) => e.id === id);
}

export function tourById(pack: Pack, id?: string) {
  return id ? pack.tours.find((t) => t.id === id) : undefined;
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
