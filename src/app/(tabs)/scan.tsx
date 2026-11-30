import { Ionicons } from '@expo/vector-icons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Btn, T } from '@/components/ui';
import { exhibitById } from '@/data/exhibits';
import { colors, fonts, radius, space } from '@/theme';

// Из QR берём номер экспоната: подходит и «105», и «muzei://exhibit/105»
function parseExhibitCode(data: string): string | null {
  const m = data.match(/(\d{2,5})(?!.*\d)/);
  return m ? m[1] : null;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];

export default function Scan() {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<'num' | 'qr'>('num');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [focused, setFocused] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, [])
  );

  const open = (id: string) => {
    if (exhibitById(id)) {
      setError('');
      setCode('');
      router.push(`/exhibit/${id}`);
    } else {
      setError(`Экспоната № ${id} нет в путеводителе. Проверьте номер на табличке.`);
      if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    }
  };

  const press = (k: string) => {
    setError('');
    if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
    if (k === 'C') setCode('');
    else if (k === '⌫') setCode((c) => c.slice(0, -1));
    else setCode((c) => (c.length < 4 ? c + k : c));
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper, paddingTop: insets.top + 18 }}>
      <View style={{ paddingHorizontal: space.xl }}>
        <T v="label">Экспонат</T>
        <T v="h1" style={{ marginTop: 4 }}>
          {mode === 'num' ? 'Номер с таблички' : 'QR-код у экспоната'}
        </T>
        <View style={st.switch}>
          {(['num', 'qr'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[st.switchItem, mode === m && { backgroundColor: colors.ink }]}>
              <Ionicons name={m === 'num' ? 'keypad' : 'qr-code'} size={16} color={mode === m ? colors.paper : colors.ink} />
              <T v="bodyStrong" color={mode === m ? colors.paper : colors.ink} style={{ fontSize: 14 }}>
                {m === 'num' ? 'Ввести номер' : 'Сканировать'}
              </T>
            </Pressable>
          ))}
        </View>
      </View>

      {mode === 'num' ? (
        <View style={{ flex: 1, paddingHorizontal: space.xl }}>
          <View style={st.display}>
            <T color={code ? colors.ink : colors.line} style={{ fontFamily: fonts.displayBlack, fontSize: 52, letterSpacing: 4 }}>
              {code || '000'}
            </T>
          </View>
          <T v="small" color={error ? colors.onAir : colors.muted} style={{ textAlign: 'center', minHeight: 40 }}>
            {error || 'Номера пилотного музея: 101-112'}
          </T>
          <View style={st.pad}>
            {KEYS.map((k) => (
              <Pressable key={k} onPress={() => press(k)} style={({ pressed }) => [st.key, pressed && { backgroundColor: colors.line }]}>
                <T style={{ fontFamily: fonts.display, fontSize: 24 }}>{k}</T>
              </Pressable>
            ))}
          </View>
          <Btn title="Открыть экспонат" icon="arrow-forward" disabled={code.length < 2} onPress={() => open(code)} style={{ marginTop: space.l }} />
        </View>
      ) : (
        <QrPane active={focused && mode === 'qr'} onCode={open} />
      )}
    </View>
  );
}

function QrPane({ active, onCode }: { active: boolean; onCode: (id: string) => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const lock = useRef(false);

  if (!permission) return null;
  if (!permission.granted)
    return (
      <View style={{ padding: space.xl }}>
        <T color={colors.ink2}>Чтобы считать QR-код у экспоната, разрешите доступ к камере. Фото никуда не отправляются.</T>
        <Btn title="Разрешить камеру" icon="camera" style={{ marginTop: space.l }} onPress={requestPermission} />
      </View>
    );

  return (
    <View style={{ flex: 1, margin: space.xl, borderWidth: 2, borderColor: colors.ink, overflow: 'hidden', borderRadius: radius.s }}>
      {active ? (
        <CameraView
          style={{ flex: 1 }}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => {
            if (lock.current) return;
            const id = parseExhibitCode(data);
            if (!id) return;
            lock.current = true;
            onCode(id);
            setTimeout(() => (lock.current = false), 2000);
          }}
        />
      ) : (
        <View style={{ flex: 1, backgroundColor: colors.ink }} />
      )}
      <View pointerEvents="none" style={st.frame}>
        <View style={st.frameBox} />
        <T v="small" color={colors.paper} style={{ marginTop: 14, textAlign: 'center' }}>
          Наведите на QR-код рядом с экспонатом
        </T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  switch: { flexDirection: 'row', marginTop: space.l, borderWidth: 2, borderColor: colors.ink, borderRadius: radius.s, overflow: 'hidden' },
  switchItem: { flex: 1, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingVertical: 10 },
  display: { alignItems: 'center', justifyContent: 'center', marginTop: space.l, paddingVertical: 8, borderBottomWidth: 3, borderBottomColor: colors.onAir },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  key: {
    width: '31.5%',
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderWidth: 1.5,
    borderColor: colors.ink,
    borderRadius: radius.s,
  },
  frame: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  frameBox: { width: 220, height: 220, borderWidth: 3, borderColor: colors.amber },
});
