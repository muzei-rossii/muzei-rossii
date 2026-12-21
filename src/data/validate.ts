import type { Catalog, Pack } from './types';

type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const id = (v: unknown): v is string => str(v) && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v);
const integer = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min;
const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const optional = (v: unknown, check: (v: unknown) => boolean) => v === undefined || check(v);
const strings = (o: Obj, fields: string[]) => fields.every((k) => optional(o[k], str));
const bool = (v: unknown) => typeof v === 'boolean';
const arr = (v: unknown, check: (v: unknown) => boolean): boolean => Array.isArray(v) && v.every(check);
const unique = (v: unknown): v is Obj[] => Array.isArray(v) && v.every((x) => obj(x) && id(x.id)) && new Set(v.map((x) => x.id)).size === v.length;
const title = (v: unknown): boolean => obj(v) && id(v.id) && str(v.title);
const format = (v: unknown) => v === 1;
const coords = (v: Obj) => num(v.lat, -90, 90) && num(v.lon, -180, 180);
const museum = (v: unknown): v is Obj => obj(v) && id(v.id) && str(v.name) && str(v.city) && str(v.address) && coords(v) && strings(v, ['district', 'about']);
const media = (v: unknown, local: boolean): boolean =>
  str(v) && (/^https?:\/\/[^\s]+$/i.test(v) || (local && /^(file|content):\/\/[^\s]+$/i.test(v)) ||
    (!v.startsWith('/') && !v.includes('\\') && !v.includes(':') && !v.includes('%') && !v.includes('?') && !v.includes('#') && v.split('/').every((p) => p && p !== '.' && p !== '..')));
const photo = (v: unknown, local: boolean): boolean => obj(v) && media(v.src, local) && optional(v.w, (n) => integer(n, 1)) && optional(v.h, (n) => integer(n, 1)) && optional(v.caption, str);
const exhibition = (v: unknown, local: boolean): boolean => obj(v) && title(v) && strings(v, ['from', 'to', 'about']) && optional(v.cover, (p) => photo(p, local)) && optional(v.tourId, id) && optional(v.inTicket, bool);

export function isCatalog(v: unknown): v is Catalog {
  return obj(v) && format(v.formatVersion) && str(v.updated) && unique(v.museums) &&
    v.museums.every((m) => museum(m) && bool(m.connected) && optional(m.tours, (n) => integer(n)) &&
      optional(m.hasKids, bool) && optional(m.packVersion, (n) => integer(n, 1)) && optional(m.packBytes, (n) => integer(n)) &&
      optional(m.exhibits, (a) => unique(a) && a.every(title)) &&
      optional(m.exhibitions, (a) => unique(a) && a.every((x) => exhibition(x, false))));
}

export function isPack(v: unknown, museumId: string, local = false): v is Pack {
  if (!obj(v) || !format(v.formatVersion) || !integer(v.version, 1) || !museum(v.museum) || v.museum.id !== museumId ||
      !strings(v.museum, ['hours', 'site', 'ticketsUrl', 'phone', 'note']) || !optional(v.museum.cover, (p) => photo(p, local)) ||
      !unique(v.halls) || !v.halls.every(title) || !unique(v.exhibits) || !unique(v.tours) || !unique(v.exhibitions)) return false;
  const halls = new Set(v.halls.map((h) => h.id));
  const exhibits = new Set(v.exhibits.map((e) => e.id));
  const tours = new Set(v.tours.map((t) => t.id));
  return v.exhibits.every((e) => title(e) && optional(e.hall, (h) => id(h) && halls.has(h)) &&
    optional(e.tags, (tags) => arr(tags, str)) && strings(e, ['year', 'question']) && optional(e.draft, bool) && arr(e.photos, (p) => photo(p, local)) &&
    obj(e.text) && (str(e.text.short) || str(e.text.long)) && Object.values(e.text).every(str) &&
    optional(e.audio, (a) => obj(a) && Object.values(a).every((s) => media(s, local))) &&
    optional(e.facts, (a) => arr(a, (f) => obj(f) && str(f.label) && str(f.value)))) &&
    v.tours.every((t) => title(t) && ['overview', 'theme', 'exhibition'].includes(String(t.kind)) &&
      integer(t.minutes, 1) && Array.isArray(t.stops) && t.stops.length > 0 && t.stops.every((s) => id(s) && exhibits.has(s)) &&
      optional(t.subtitle, str) && optional(t.kids, bool)) &&
    v.exhibitions.every((x) => exhibition(x, local) && optional(x.tourId, (t) => id(t) && tours.has(t))) &&
    optional(v.guide, (g) => obj(g) && strings(g, ['about', 'phone', 'email', 'telegram', 'signupUrl', 'hours']) &&
      optional(g.slots, (s) => arr(s, (x) => obj(x) && str(x.date) && str(x.time) && str(x.title) && optional(x.note, str))));
}
