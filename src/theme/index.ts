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
  bg: '#141416',
  surface: '#252528',
  surface2: '#303034',
  text: '#FFFFFF',
  text2: '#E1E1E4',
  muted: '#C8C8CE',
  line: '#414147',
  photo: '#28282C',
  photoText: '#C8C8CE',
  accent: '#A12B38',
  onAccent: '#FFFFFF',
  inverse: '#FFFFFF',
  onInverse: '#000000',
  overlay: 'rgba(0,0,0,0.7)',
  danger: '#FF8A8A',
};

export const light: Palette = {
  bg: '#F5F5F5',
  surface: '#FFFFFF',
  surface2: '#E9E9E9',
  text: '#191919',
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
