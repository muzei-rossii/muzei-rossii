// Единая тема приложения. Все цвета, шрифты и отступы меняются здесь.

export const colors = {
  paper: '#F3EFE6', // фон, тёплая бумага
  card: '#FBF9F4',
  ink: '#17140F', // основной текст
  ink2: '#4A443A',
  muted: '#857D70',
  line: '#D9D2C3',
  onAir: '#D63A24', // красный «в эфире», главный акцент
  onAirSoft: '#F6D9D2',
  teal: '#11485A', // второй акцент
  tealSoft: '#D5E5E8',
  amber: '#E3A32B',
  ok: '#2F7A4E',
  white: '#FFFFFF',
};

export const fonts = {
  display: 'Unbounded_700Bold',
  displayBlack: 'Unbounded_800ExtraBold',
  displayMedium: 'Unbounded_500Medium',
  body: 'Onest_400Regular',
  bodyMedium: 'Onest_500Medium',
  bodySemi: 'Onest_600SemiBold',
  bodyBold: 'Onest_700Bold',
};

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 20, xxl: 28 };

export const radius = { s: 4, m: 8, l: 14, pill: 999 };

// Жёсткая «печатная» тень вместо размытой
export const hardShadow = (color = colors.ink) => ({
  shadowColor: color,
  shadowOffset: { width: 3, height: 3 },
  shadowOpacity: 1,
  shadowRadius: 0,
  elevation: 0,
});
