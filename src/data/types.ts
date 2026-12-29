// Формат данных платформы. Описание: content/README.md
// Приложение ничего не знает о конкретных музеях: всё приходит из каталога и папок музеев.

export type Level = 'short' | 'long' | 'kid';

export const LEVELS: { id: Level; title: string }[] = [
  { id: 'short', title: 'Коротко' },
  { id: 'long', title: 'Подробно' },
  { id: 'kid', title: 'Детский' },
];

// Строка каталога: всё, что нужно для списка и карты, без экспонатов
export type CatalogMuseum = {
  id: string;
  name: string;
  city: string;
  district?: string;
  region?: string;
  stamp?:string;
  address: string;
  lat: number;
  lon: number;
  connected: boolean; // есть ли у музея гид в приложении
  about?: string;
  cover?: Photo;
  hours?: string;
  phone?: string;
  site?: string;
  ticketsUrl?: string;
  price?: string;
  access?: string;
  accessibility?: string;
  note?: string;
  tours?: number;
  hasKids?: boolean;
  packVersion?: number;
  packBytes?: number; // размер для скачивания целиком
  exhibitions?: Exhibition[]; // для главной и общего списка
  exhibits?: { id: string; title: string; available?: boolean; visitKind?: Exhibit["visitKind"] }[]; // для поиска «Музей или экспонат», собирается скриптом
};

export type Catalog = {
  formatVersion: number;
  updated: string;
  museums: CatalogMuseum[];
};

export type Photo = { src: string; w?: number; h?: number; caption?: string };

export type ThreadLink = { to: string; theme: string; kind: "theme" | "chronology" | "technology" | "biography" | "event"; reason: string };

export type Exhibit = {
  id: string; // номер на табличке, его вводят на клавиатуре и кодируют в QR
  hall?: string; // id зала или ориентира
  title: string;
  year?: string;
  visitKind?: 'object' | 'story' | 'external'; // only object is eligible for a physical thread
  available?: boolean; // false only when explicitly unavailable
  epoch?: string;
  purpose?: string;
  people?: string[];
  inventors?: string[];
  technologies?: string[];
  events?: string[];
  links?: ThreadLink[];
  tags?: string[]; // редакционные темы для персонального маршрута
  facts?: { label: string; value: string }[];
  photos: Photo[];
  text: Partial<Record<Level, string>>;
  audio?: Partial<Record<Level, string>>; // записи диктора, когда появятся
  question?: string;
  draft?: boolean; // текст черновой, ждёт сверки с музеем
};

export type Tour = {
  id: string;
  kind: 'overview' | 'theme' | 'exhibition';
  title: string;
  subtitle?: string;
  minutes: number;
  stops: string[]; // номера экспонатов по порядку
  kids?: boolean;
};

export type Exhibition = {
  id: string;
  title: string;
  kind?: 'permanent' | 'temporary';
  location?: string; // зал или корпус
  price?: string; // стоимость, устанавливает музей
  from?: string; // даты цифрами: 01.12.2026
  to?: string;
  about?: string;
  cover?: Photo;
  tourId?: string;
  inTicket?: boolean;
};

export type Guide = {
  about?: string;
  phone?: string;
  email?: string;
  telegram?: string;
  signupUrl?: string;
  hours?: string;
  slots?: { date: string; time: string; title: string; note?: string }[];
};

export type PackMuseum = {
  id: string;
  name: string;
  city: string;
  district?: string;
  region?: string;
  stamp?:string;
  address: string;
  lat: number;
  lon: number;
  about?: string;
  hours?: string;
  site?: string;
  ticketsUrl?: string;
  phone?: string;
  cover?: Photo;
  note?: string;
  price?: string;
  access?: string;
  accessibility?: string;
};

export type Pack = {
  formatVersion: number;
  version: number;
  museum: PackMuseum;
  guide?: Guide;
  halls: { id: string; title: string; plan?:string }[];
  exhibits: Exhibit[];
  tours: Tour[];
  exhibitions: Exhibition[];
  quiz?: unknown;
};

export const SUPPORTED_FORMAT = 1;
