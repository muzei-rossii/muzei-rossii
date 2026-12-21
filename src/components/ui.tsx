import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronLeft, ChevronRight, Image as ImageIcon, LucideIcon, Search } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Photo } from '@/data/types';
import { photoUri } from '@/lib/content';
import { useColors, useStore } from '@/lib/store';
import { fonts, radius, space } from '@/theme';

/* ---------- Текст ---------- */

type Variant = 'title' | 'name' | 'h3' | 'body' | 'reading' | 'strong' | 'small' | 'caption' | 'label';

const V: Record<Variant, TextStyle> = {
  title: { fontFamily: fonts.title, fontSize: 26, lineHeight: 32 }, // только короткие заголовки экранов
  name: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 29 }, // названия музеев, экспонатов, выставок
  h3: { fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23 },
  reading: { fontFamily: fonts.body, fontSize: 18, lineHeight: 28 }, // текст рассказа
  strong: { fontFamily: fonts.semi, fontSize: 16, lineHeight: 21 },
  small: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19 },
  caption: { fontFamily: fonts.semi, fontSize: 13, lineHeight: 17 },
  label: { fontFamily: fonts.semi, fontSize: 13, lineHeight: 16, letterSpacing: 1.2, textTransform: 'uppercase' },
};

export function T({ v = 'body', color, style, ...rest }: TextProps & { v?: Variant; color?: string }) {
  const c = useColors();
  const { state } = useStore();
  const base = V[v];
  const k = state.largeText && v !== 'title' ? 1.2 : 1;
  return (
    <Text
      {...rest}
      style={[
        base,
        { color: color ?? c.text },
        k !== 1 && { fontSize: (base.fontSize ?? 16) * k, lineHeight: (base.lineHeight ?? 22) * k },
        style,
      ]}
    />
  );
}

/* ---------- Экран ---------- */

// Высота нижнего меню и мини-плеера: экранам нужен отступ снизу
export const TAB_H = 72;
export const MINI_H = 68;

export function Screen({
  children,
  header,
  scroll = true,
  bottom = 0,
  padded = true,
  footer,
}: {
  children: React.ReactNode;
  header?: React.ReactNode;
  scroll?: boolean;
  bottom?: number;
  padded?: boolean;
  footer?: React.ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const pad = padded ? space.xl : 0;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {header ?? <View style={{ height: insets.top + 12 }} />}
      {scroll ? (
        <ScrollView
          contentContainerStyle={{ paddingHorizontal: pad, paddingBottom: bottom + insets.bottom + 32, width: '100%', maxWidth: 900, alignSelf: 'center' }}
          showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: pad, width: '100%', maxWidth: 900, alignSelf: 'center' }}>{children}</View>
      )}
      {footer}
    </View>
  );
}

export function Header({ title, right, onBack }: { title?: string; right?: React.ReactNode; onBack?: () => void }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 8, paddingBottom: 4, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <IconBtn icon={ChevronLeft} label="Назад" onPress={onBack ?? goBack} />
      <T v="strong" color={c.text2} style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>
        {title}
      </T>
      {right}
    </View>
  );
}

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function IconBtn({
  icon: Icon,
  label,
  onPress,
  overlay,
  size = 48,
  color,
}: {
  icon: LucideIcon;
  label: string;
  onPress?: () => void;
  overlay?: boolean;
  size?: number;
  color?: string;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: overlay ? c.overlay : 'transparent',
        opacity: pressed ? 0.6 : 1,
      })}>
      <Icon size={22} color={color ?? (overlay ? '#FFFFFF' : c.text)} strokeWidth={1.75} />
    </Pressable>
  );
}

/* ---------- Кнопки ---------- */

export function Btn({
  title,
  sub,
  onPress,
  kind = 'accent',
  icon: Icon,
  disabled,
  loading,
  style,
}: {
  title: string;
  sub?: string;
  onPress?: () => void;
  kind?: 'accent' | 'dark' | 'inverse';
  icon?: LucideIcon;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const bg = kind === 'accent' ? c.accent : kind === 'inverse' ? c.inverse : c.surface2;
  const fg = kind === 'accent' ? c.onAccent : kind === 'inverse' ? c.onInverse : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={sub ? `${title}. ${sub}` : title}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: 54, borderRadius: radius.m, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {Icon && <Icon size={20} color={fg} strokeWidth={1.75} />}
            <T v="h3" color={fg} style={{ fontSize: 16 }}>
              {title}
            </T>
          </View>
          {sub ? (
            <T v="caption" color={fg} style={{ opacity: 0.8, marginTop: 2, fontFamily: fonts.medium }}>
              {sub}
            </T>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

/* ---------- Строки списков ---------- */

export function Row({
  title,
  sub,
  icon: Icon,
  thumb,
  right,
  onPress,
  bold,
  last,
}: {
  title: string;
  sub?: string;
  icon?: LucideIcon;
  thumb?: React.ReactNode;
  right?: React.ReactNode | null;
  onPress?: () => void;
  bold?: boolean;
  last?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        minHeight: 64,
        paddingVertical: 10,
        borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        borderBottomColor: c.line,
        opacity: pressed ? 0.6 : 1,
      })}>
      {thumb}
      {Icon && <Icon size={24} color={c.text2} strokeWidth={1.75} />}
      <View style={{ flex: 1, minWidth: 0 }}>
        <T v="strong" style={bold ? { fontFamily: fonts.bold } : undefined}>
          {title}
        </T>
        {sub ? (
          <T v="small" color={c.muted} style={{ marginTop: 3 }}>
            {sub}
          </T>
        ) : null}
      </View>
      {right === undefined ? onPress ? <ChevronRight size={18} color={c.muted} /> : null : right}
    </Pressable>
  );
}

export function List({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[{ borderTopWidth: StyleSheet.hairlineWidth * 2, borderTopColor: c.line }, style]}>{children}</View>;
}

export function Section({ title, onAll, style }: { title: string; onAll?: () => void; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  return (
    <View style={[{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 24, marginBottom: 12 }, style]}>
      <T v="h3">
        {title}
      </T>
      {onAll && (
        <Pressable onPress={onAll} hitSlop={10}>
          <T v="caption" style={{ fontSize: 14 }}>
            Все
          </T>
        </Pressable>
      )}
    </View>
  );
}

/* ---------- Карточки, фильтры, поиск ---------- */

export function Card({ children, onPress, style, accent }: { children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; accent?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        { borderRadius: radius.xl, borderWidth: 1, borderColor: accent ? c.accent : c.line, backgroundColor: accent ? c.accent : c.surface, padding: 16, opacity: pressed && onPress ? 0.8 : 1 },
        style,
      ]}>
      {children}
    </Pressable>
  );
}

export function Chips<K extends string>({ items, value, onChange }: { items: { id: K; title: string }[]; value: K; onChange: (k: K) => void }) {
  const c = useColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.id)}
            style={{ height: 36, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: on ? c.inverse : c.surface2, justifyContent: 'center' }}>
            <T v="caption" color={on ? c.onInverse : c.text} style={{ fontSize: 14 }}>
              {it.title}
            </T>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Segmented<K extends string>({ items, value, onChange }: { items: { id: K; title: string }[]; value: K; onChange: (k: K) => void }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', backgroundColor: c.surface2, borderRadius: radius.pill, padding: 3 }}>
      {items.map((it) => {
        const on = it.id === value;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(it.id)}
            style={{ flex: 1, minHeight: 42, paddingHorizontal: 3, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: on ? c.inverse : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            <T v="caption" color={on ? c.onInverse : c.text} style={{ fontSize: 13, textAlign: 'center', fontFamily: fonts.bold }}>
              {it.title}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SearchField({ value, onChange, placeholder, autoFocus }: { value: string; onChange: (s: string) => void; placeholder: string; autoFocus?: boolean }) {
  const c = useColors();
  return (
    <View style={{ height: 50, borderRadius: radius.m, backgroundColor: c.surface2, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 }}>
      <Search size={20} color={c.muted} strokeWidth={1.75} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.muted}
        accessibilityLabel={placeholder}
        returnKeyType="search"
        autoFocus={autoFocus}
        style={{ flex: 1, height: 50, color: c.text, fontFamily: fonts.body, fontSize: 16, outlineStyle: 'none' } as unknown as TextStyle}
      />
    </View>
  );
}

export function Toggle({ title, value, onChange }: { title: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth * 2, borderBottomColor: c.line }}>
      <T v="strong" style={{flex:1,paddingRight:12}}>{title}</T>
      <View style={{ width: 50, height: 30, borderRadius: 15, backgroundColor: value ? c.accent : c.surface2, padding: 3, alignItems: value ? 'flex-end' : 'flex-start' }}>
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: '#FFFFFF' }} />
      </View>
    </Pressable>
  );
}

/* ---------- Фото ---------- */

export function Thumb({ museumId, photo, size = 56, w, h, label, r = 12 }: { museumId: string; photo?: Photo; size?: number; w?: number | `${number}%`; h?: number; label?: string; r?: number }) {
  const c = useColors();
  const uri = photoUri(museumId, photo);
  const style = { width: w ?? size, height: h ?? size, borderRadius: r, backgroundColor: c.photo, overflow: 'hidden' as const };
  if (uri) return <Image source={{ uri }} style={style} contentFit="cover" transition={150} placeholder={{ blurhash: 'L03+~pfQfQfQfQfQfQfQfQfQfQfQ' }} />;
  return (
    <View style={[style, { alignItems: 'center', justifyContent: 'center' }]}>
      <ImageIcon size={Math.min(36, (h ?? size) / 3)} color={c.photoText} strokeWidth={1.3} />
      {label ? (
        <T v="caption" color={c.photoText} style={{ fontSize: 11, marginTop: 5, textAlign: 'center' }}>
          {label}
        </T>
      ) : null}
    </View>
  );
}

/* ---------- Пустые и плохие случаи ---------- */

export function EmptyState({
  icon: Icon,
  title,
  text,
  action,
  onAction,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  action?: string;
  onAction?: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 14, padding: 16, marginTop: 10, borderRadius: radius.l, backgroundColor: c.surface }}>
      <Icon size={26} color={c.text2} strokeWidth={1.75} />
      <View style={{ flex: 1 }}>
        <T v="h3" style={{ fontSize: 16 }}>
          {title}
        </T>
        <T v="small" color={c.muted} style={{ marginTop: 4 }}>
          {text}
        </T>
        {action && (
          <Pressable
            onPress={onAction}
            style={{ alignSelf: 'flex-start', marginTop: 10, paddingHorizontal: 16, height: 38, justifyContent: 'center', borderRadius: radius.pill, backgroundColor: c.surface2 }}>
            <T v="caption" style={{ fontSize: 13, textAlign: 'center', fontFamily: fonts.bold }}>
              {action}
            </T>
          </Pressable>
        )}
      </View>
    </View>
  );
}

export function Loading() {
  const c = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
      <ActivityIndicator color={c.text} />
    </View>
  );
}
