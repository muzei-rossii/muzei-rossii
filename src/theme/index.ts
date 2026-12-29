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
  gold: string;
  threadBg: string;
  threadText: string;
};

export const dark: Palette = {
  bg: '#101014',
  surface: '#1B1B20',
  surface2: '#25252C',
  text: '#FFFFFF',
  text2: '#E1E1E4',
  muted: '#BDBFCB',
  line: '#38383F',
  photo: '#28282C',
  photoText: '#BDBFCB',
  accent: '#D20A3D',
  onAccent: '#FFFFFF',
  inverse: '#FFFFFF',
  onInverse: '#000000',
  overlay: 'rgba(0,0,0,0.7)',
  danger: '#FF8A8A',
  gold: '#FFD052', threadBg: '#24242B', threadText: '#FFFFFF',
};

export const light: Palette = {
  bg: '#FAFAF9',
  surface: '#FFFFFF',
  surface2: '#EFEFF1',
  text: '#191919',
  text2: '#2B2B2B',
  muted: '#5C5C5C',
  line: '#DEDEE1',
  photo: '#E6E6E6',
  photoText: '#6B6B6B',
  accent: '#D20A3D',
  onAccent: '#FFFFFF',
  inverse: '#000000',
  onInverse: '#FFFFFF',
  overlay: 'rgba(0,0,0,0.6)',
  danger: '#B3261E',
  gold: '#775400', threadBg: '#F1F1F3', threadText: '#17181B',
};

export const fonts = {
  title: 'Onest_600SemiBold', // только короткие заголовки экранов
  body: 'Onest_400Regular',
  medium: 'Onest_500Medium',
  semi: 'Onest_600SemiBold',
  bold: 'Onest_700Bold',
};

export const radius = { s: 8, m: 12, l: 16, xl: 20, pill: 999 };

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 };
