// Единая тема приложения. Цвета, шрифты, скругления меняются только здесь.
// Две палитры: тёмная (основная, для музея) и светлая (на улице, по выбору в профиле).

export type Palette = {
  bg: string; // фон экрана
  surface: string; // карточки
  surface2: string; // второстепенные кнопки, поля, фильтры
  text: string;
  text2: string; // второстепенный текст
  muted: string; // подписи
  line: string; // тонкие разделители
  photo: string; // заглушка фото
  photoText: string;
  accent: string; // бордовый: только главная кнопка экрана и плашка «вы в музее»
  onAccent: string;
  inverse: string; // выбранный фильтр (белый на тёмной теме)
  onInverse: string;
  overlay: string; // кнопки поверх фото
  danger: string;
};

export const dark: Palette = {
  bg: '#000000',
  surface: '#161616',
  surface2: '#222222',
  text: '#FFFFFF',
  text2: '#D6D6D6',
  muted: '#A3A3A3',
  line: '#2E2E2E',
  photo: '#1E1E1E',
  photoText: '#7A7A7A',
  accent: '#A12B38',
  onAccent: '#FFFFFF',
  inverse: '#FFFFFF',
  onInverse: '#000000',
  overlay: 'rgba(0,0,0,0.7)',
  danger: '#FF8A8A',
};

export const light: Palette = {
  bg: '#FFFFFF',
  surface: '#F3F3F3',
  surface2: '#E9E9E9',
  text: '#000000',
  text2: '#2B2B2B',
  muted: '#5C5C5C',
  line: '#DEDEDE',
  photo: '#E6E6E6',
  photoText: '#6B6B6B',
  accent: '#A12B38',
  onAccent: '#FFFFFF',
  inverse: '#000000',
  onInverse: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.6)',
  danger: '#B3261E',
};

export const fonts = {
  title: 'Unbounded_600SemiBold', // только короткие заголовки экранов
  body: 'Onest_400Regular',
  medium: 'Onest_500Medium',
  semi: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
};

export const radius = { s: 10, m: 14, l: 16, xl: 24, pill: 999 };

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 };
