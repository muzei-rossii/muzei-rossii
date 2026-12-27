import type { State } from './store';

type Data = Record<string, unknown>;
const record = (x: unknown): x is Data => !!x && typeof x === 'object' && !Array.isArray(x);
const text = (x: unknown): x is string => typeof x === 'string';
const safeKey = (k: string) => !['__proto__', 'constructor', 'prototype'].includes(k);
const id = (x: unknown) => text(x) && safeKey(x) && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x);
const optional = (x: unknown, check: (v: unknown) => boolean) => x === undefined || check(x);
const ids = (x: unknown) => Array.isArray(x) && x.every(id);
const number = (x: unknown) => typeof x === 'number' && Number.isFinite(x) && x >= 0;

// Recover independent fields from older app versions. Never opt a visitor in
// to statistics or location on the strength of a truthy non-boolean value.
export function restoreState(raw: string, defaults: State): State {
  const x: unknown = JSON.parse(raw);
  if (!record(x)) throw new Error('Invalid saved profile');
  const result: Data = { ...defaults };
  for (const k of Object.keys(defaults)) {
    if (typeof defaults[k as keyof State] === 'boolean' && typeof x[k] === 'boolean') result[k] = x[k];
  }
  if (text(x.city) && x.city.trim()) result.city = x.city;
  if (id(x.lastMuseum)) result.lastMuseum = x.lastMuseum;
  if (text(x.level) && ['short','long','kid'].includes(x.level)) result.level = x.level;
  if (text(x.theme) && ['light','dark','system'].includes(x.theme)) result.theme = x.theme;
  if (typeof x.speechRate === 'number' && [0.75,1,1.25,1.5,2].includes(x.speechRate)) result.speechRate = x.speechRate;
  if (record(x.audioPlace) && text(x.audioPlace.file) && number(x.audioPlace.seconds)) result.audioPlace = x.audioPlace;
  for (const k of ['seen','stamps','plans']) if (Array.isArray(x[k])) result[k] = x[k].filter(text);
  if (Array.isArray(x.favorites)) result.favorites = x.favorites.filter(f => record(f) &&
    text(f.key) && text(f.title) && id(f.museumId) && optional(f.exhibitId,id));
  if (Array.isArray(x.journal)) result.journal = x.journal.filter(j => record(j) && id(j.mid) &&
    text(j.date) && text(j.title) && text(j.kind) && ['tour','visit','exhibition','thread'].includes(j.kind) &&
    optional(j.id,text) && optional(j.verified,v => typeof v === 'boolean'));
  function entries(value: unknown, check: (item: Data) => boolean) {
    return record(value) ? Object.fromEntries(Object.entries(value).filter(([k,v]) => safeKey(k) && record(v) && check(v))) : {};
  }
  for (const k of ['notes','seenDates']) {
    const value = x[k];
    if (record(value)) result[k] = Object.fromEntries(Object.entries(value).filter(([key,v]) => safeKey(key) && text(v)));
  }
  result.progress = entries(x.progress,p => id(p.tourId) && text(p.title) && number(p.index) &&
    Number.isInteger(p.index) && number(p.updated) && optional(p.started,number));
  result.downloads = entries(x.downloads,d => number(d.version) && number(d.bytes) && text(d.date));
  result.ratings = entries(x.ratings,r => Number.isInteger(r.rating) && Number(r.rating)>=1 && Number(r.rating)<=5 && text(r.reason));
  result.threads = entries(x.threads,t => text(t.interest) && ids(t.visited) && ids(t.skipped) &&
    optional(t.current,id) && number(t.updated) && optional(t.finished,v => typeof v === 'boolean') &&
    optional(t.steps,v => Array.isArray(v) && v.every(s => record(s) && id(s.id) && text(s.interest) && optional(s.reason,text))));
  return result as State;
}
