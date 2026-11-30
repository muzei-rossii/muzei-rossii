export type Level = 'kid' | 'novice' | 'fan' | 'expert';

export const LEVELS: { id: Level; title: string; hint: string }[] = [
  { id: 'kid', title: 'Для ребёнка', hint: 'Коротко, просто и с вопросами' },
  { id: 'novice', title: 'Новичок', hint: 'Главное без терминов' },
  { id: 'fan', title: 'Любитель', hint: 'Детали, имена, контекст эпохи' },
  { id: 'expert', title: 'Знаток', hint: 'Техника, даты, источники' },
];

export type Museum = {
  id: string;
  name: string;
  short: string;
  address: string;
  lat: number;
  lon: number;
  pilot: boolean; // true = полный контент, false = «скоро»
  about: string;
  site?: string;
  tags: string[];
};

export type Exhibit = {
  id: string; // номер на табличке, его вводят на клавиатуре и кодируют в QR
  museumId: string;
  hall: string;
  title: string;
  year: number; // для «нити времени»
  yearLabel: string;
  facts: { label: string; value: string }[];
  text: Record<Level, string>;
  question?: string; // вопрос для детского уровня
  interests: string[];
  photos: number; // сколько фото ожидается после оцифровки
  draft: boolean; // текст черновой, требует сверки с фондами музея
};

export type Tour = {
  id: string;
  museumId: string;
  title: string;
  subtitle: string;
  minutes: number;
  levels: Level[];
  audience: string[];
  interests: string[];
  stops: string[]; // id экспонатов по порядку
  quizId?: string;
};

export type Quiz = {
  id: string;
  museumId: string;
  title: string;
  questions: { q: string; options: string[]; correct: number; explain: string }[];
};
