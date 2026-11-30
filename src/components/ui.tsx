import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';
import { colors, fonts, hardShadow, radius, space } from '@/theme';

/* ---------- Текст ---------- */

type Variant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyStrong' | 'small' | 'caption' | 'label';

const variantStyle: Record<Variant, TextStyle> = {
  hero: { fontFamily: fonts.displayBlack, fontSize: 40, lineHeight: 42, letterSpacing: -1 },
  h1: { fontFamily: fonts.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.4 },
  h2: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24 },
  h3: { fontFamily: fonts.bodyBold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 12.5, lineHeight: 17 },
  label: { fontFamily: fonts.bodyBold, fontSize: 11.5, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' },
};

export function T({
  v = 'body',
  color = colors.ink,
  style,
  scalable,
  ...rest
}: TextProps & { v?: Variant; color?: string; scalable?: boolean }) {
  const { state } = useStore();
  const base = variantStyle[v];
  const k = scalable ? state.textScale : 1;
  return (
    <Text
      {...rest}
      style={[
        base,
        { color },
        k !== 1 && { fontSize: (base.fontSize ?? 16) * k, lineHeight: (base.lineHeight ?? 22) * k },
        style,
      ]}
    />
  );
}

/* ---------- Экран и шапка ---------- */

export function Screen({
  title,
  back = true,
  right,
  children,
  scroll = true,
  dark,
  padded = true,
  footer,
}: {
  title?: string;
  back?: boolean;
  right?: React.ReactNode;
  children: React.ReactNode;
  scroll?: boolean;
  dark?: boolean;
  padded?: boolean;
  footer?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const bg = dark ? colors.ink : colors.paper;
  const Body = scroll ? ScrollView : View;
  return (
    <View style={{ flex: 1, backgroundColor: bg }}>
      {(title !== undefined || back) && (
        <View style={[s.header, { paddingTop: insets.top + 6, backgroundColor: bg, borderBottomColor: dark ? '#2C2820' : colors.line }]}>
          {back ? (
            <Pressable
              accessibilityLabel="Назад"
              hitSlop={12}
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
              style={s.backBtn}>
              <Ionicons name="arrow-back" size={22} color={dark ? colors.paper : colors.ink} />
            </Pressable>
          ) : (
            <View style={s.backBtn} />
          )}
          <T v="bodyStrong" numberOfLines={1} color={dark ? colors.paper : colors.ink} style={{ flex: 1, textAlign: 'center' }}>
            {title ?? ''}
          </T>
          <View style={[s.backBtn, { alignItems: 'flex-end' }]}>{right}</View>
        </View>
      )}
      <Body
        style={{ flex: 1 }}
        {...(scroll
          ? {
              contentContainerStyle: [padded && { paddingHorizontal: space.xl }, { paddingBottom: 40 + (footer ? 0 : insets.bottom) }],
              keyboardShouldPersistTaps: 'handled' as const,
            }
          : {})}>
        {children}
      </Body>
      {footer ? (
        <View style={[s.footer, { paddingBottom: insets.bottom + 12, backgroundColor: bg, borderTopColor: dark ? '#2C2820' : colors.line }]}>{footer}</View>
      ) : null}
    </View>
  );
}

/* ---------- Кнопки ---------- */

export function Btn({
  title,
  onPress,
  kind = 'primary',
  icon,
  style,
  disabled,
  small,
}: {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'light';
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  small?: boolean;
}) {
  const palette = {
    primary: { bg: colors.onAir, fg: colors.white, border: colors.ink, shadow: true },
    secondary: { bg: colors.ink, fg: colors.paper, border: colors.ink, shadow: false },
    ghost: { bg: 'transparent', fg: colors.ink, border: colors.ink, shadow: false },
    light: { bg: colors.paper, fg: colors.ink, border: colors.paper, shadow: false },
  }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: palette.bg, borderColor: palette.border, opacity: disabled ? 0.45 : 1 },
        palette.shadow && !pressed && hardShadow(),
        pressed && { transform: [{ translateX: palette.shadow ? 2 : 0 }, { translateY: palette.shadow ? 2 : 0 }], opacity: 0.9 },
        style,
      ]}>
      {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={palette.fg} style={{ marginRight: 8 }} /> : null}
      <T v="bodyStrong" color={palette.fg} style={small ? { fontSize: 14 } : undefined}>
        {title}
      </T>
    </Pressable>
  );
}

export function Chip({
  label,
  on,
  onPress,
  style,
}: {
  label: string;
  on?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected: !!on }}
      style={[s.chip, on && { backgroundColor: colors.ink, borderColor: colors.ink }, style]}>
      <T v="small" color={on ? colors.paper : colors.ink} style={{ fontFamily: fonts.bodyMedium }}>
        {label}
      </T>
    </Pressable>
  );
}

/* ---------- Мелочи ---------- */

export function Label({ children, color = colors.onAir, style }: { children: React.ReactNode; color?: string; style?: StyleProp<TextStyle> }) {
  return (
    <T v="label" color={color} style={[{ marginTop: space.xxl, marginBottom: space.s }, style]}>
      {children}
    </T>
  );
}

export function Rule({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[{ height: 1, backgroundColor: colors.line }, style]} />;
}

export function Badge({ text, tone = 'ink' }: { text: string; tone?: 'ink' | 'red' | 'teal' | 'amber' }) {
  const bg = { ink: colors.ink, red: colors.onAir, teal: colors.teal, amber: colors.amber }[tone];
  const fg = tone === 'amber' ? colors.ink : colors.white;
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <T v="caption" color={fg} style={{ fontFamily: fonts.bodyBold }}>
        {text}
      </T>
    </View>
  );
}

// Индикатор «в эфире»
export function OnAirDot({ size = 10 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size,
        backgroundColor: colors.onAir,
        borderWidth: 2,
        borderColor: colors.onAirSoft,
      }}
    />
  );
}

export function ProgressTicks({ total, current }: { total: number; current: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 4 }}>
      {Array.from({ length: total }).map((_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 5,
            backgroundColor: i < current ? colors.onAir : i === current ? colors.ink : colors.line,
          }}
        />
      ))}
    </View>
  );
}

export const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.l,
    paddingBottom: 10,
    borderBottomWidth: 1,
  },
  backBtn: { width: 44, height: 36, justifyContent: 'center' },
  footer: { paddingHorizontal: space.xl, paddingTop: 12, borderTopWidth: 1 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 54,
    paddingHorizontal: space.xl,
    borderWidth: 2,
    borderRadius: radius.s,
  },
  btnSmall: { minHeight: 40, paddingHorizontal: space.l },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3 },
});
