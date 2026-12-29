import type { Catalog, Pack } from './types';

type Obj = Record<string, unknown>;
const obj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const id = (v: unknown): v is string => str(v) && v.length <= 64 && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(v) && !['__proto__', 'constructor', 'prototype'].includes(v.toLowerCase());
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
const museum = (v: unknown): v is Obj => obj(v) && id(v.id) && str(v.name) && str(v.city) && str(v.address) && coords(v) && strings(v, ['district', 'about','region','stamp']);
const media = (v: unknown, local: boolean): boolean =>
  str(v) && (https(v) || (local && /^(file|content):\/\/[^\s]+$/i.test(v)) ||
    (!v.startsWith('/') && !v.includes('\\') && !v.includes(':') && !v.includes('%') && !v.includes('?') && !v.includes('#') && v.split('/').every((p) => p && p !== '.' && p !== '..')));
const photo = (v: unknown, local: boolean): boolean => obj(v) && media(v.src, local) && optional(v.w, (n) => integer(n, 1)) && optional(v.h, (n) => integer(n, 1)) && optional(v.caption, str);
const https = (v: unknown): boolean => {
  if (!str(v) || !/^https:\/\/[^\s\\]+$/i.test(v)) return false;
  try { const u = new URL(v); return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password; } catch { return false; }
};
const date=(v:unknown):boolean=>{if(typeof v!=='string')return false;const m=/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(v);if(!m)return false;const d=+m[1],month=+m[2],y=+m[3];return y>=1000&&month>=1&&month<=12&&d>=1&&d<=new Date(y,month,0).getDate();};
const dateOrder=(v:Obj)=>!v.from||!v.to||String(v.from).split('.').reverse().join('')<=String(v.to).split('.').reverse().join('');
const exhibition = (v: unknown, local: boolean): boolean => obj(v) && title(v) && strings(v, ['about','location','price']) && optional(v.from,date) && optional(v.to,date) && dateOrder(v) && optional(v.kind,k=>k==='permanent'||k==='temporary') && optional(v.cover, (p) => photo(p, local)) && optional(v.tourId, id) && optional(v.inTicket, bool);

export function isCatalog(v: unknown): v is Catalog {
  return obj(v) && format(v.formatVersion) && str(v.updated) && unique(v.museums) &&
    v.museums.every((m) => museum(m) && bool(m.connected) && optional(m.tours, (n) => integer(n)) &&
      strings(m,['hours','phone','price','access','accessibility','note']) && optional(m.site,https) && optional(m.ticketsUrl,https) && optional(m.cover,p=>photo(p,false)) && optional(m.hasKids, bool) && optional(m.packVersion, (n) => integer(n, 1)) && optional(m.packBytes, (n) => integer(n)) &&
      optional(m.exhibits, (a) => unique(a) && a.every(e=>title(e)&&optional(e.available,bool)&&optional(e.visitKind,k=>['object','story','external'].includes(String(k))))) &&
      optional(m.exhibitions, (a) => unique(a) && a.every((x) => exhibition(x, false))));
}

export function isPack(v: unknown, museumId: string, local = false): v is Pack {
  if (!obj(v) || !format(v.formatVersion) || !integer(v.version, 1) || !museum(v.museum) || v.museum.id !== museumId ||
      !strings(v.museum, ['hours', 'phone', 'note','price','access','accessibility']) || !optional(v.museum.site, https) || !optional(v.museum.ticketsUrl, https) || !optional(v.museum.cover, (p) => photo(p, local)) ||
      !unique(v.halls) || !v.halls.every(h=>title(h)&&optional(h.plan,p=>media(p,local))) || !unique(v.exhibits) || !unique(v.tours) || !unique(v.exhibitions)) return false;
  const halls = new Set(v.halls.map((h) => h.id));
  const exhibits = new Set(v.exhibits.map((e) => e.id));
  const tours = new Set(v.tours.map((t) => t.id));
  return v.exhibits.every((e) => title(e) && optional(e.hall, (h) => id(h) && halls.has(h)) &&
    optional(e.tags, (tags) => arr(tags, str)) && optional(e.available, bool) && optional(e.visitKind, k=>['object','story','external'].includes(String(k))) && strings(e, ['year', 'question', 'epoch', 'purpose']) &&
    ['people','inventors','technologies','events'].every(k=>optional(e[k], a=>arr(a,str))) &&
    optional(e.links, a=>arr(a,l=>obj(l)&&id(l.to)&&l.to!==e.id&&exhibits.has(l.to)&&str(l.theme)&&Array.isArray(e.tags)&&e.tags.includes(l.theme)&&['theme','chronology','technology','biography','event'].includes(String(l.kind))&&str(l.reason))) && optional(e.draft, bool) && arr(e.photos, (p) => photo(p, local)) &&
    obj(e.text) && (str(e.text.short) || str(e.text.long)) && Object.values(e.text).every(str) &&
    optional(e.audio, (a) => obj(a) && Object.values(a).every((s) => media(s, local))) &&
    optional(e.facts, (a) => arr(a, (f) => obj(f) && str(f.label) && str(f.value)))) &&
    v.tours.every((t) => title(t) && ['overview', 'theme', 'exhibition'].includes(String(t.kind)) &&
      integer(t.minutes, 1) && Array.isArray(t.stops) && t.stops.length > 0 && t.stops.every((s) => id(s) && exhibits.has(s)) &&
      optional(t.subtitle, str) && optional(t.kids, bool)) &&
    v.exhibitions.every((x) => exhibition(x, local) && optional(x.tourId, (t) => id(t) && tours.has(t))) &&
    optional(v.guide, (g) => obj(g) && strings(g, ['about', 'phone', 'email', 'hours']) && optional(g.telegram, https) && optional(g.signupUrl, https) &&
      optional(g.slots, (s) => arr(s, (x) => obj(x) && str(x.date) && str(x.time) && str(x.title) && optional(x.note, str))));
}
