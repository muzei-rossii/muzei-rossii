import * as Updates from 'expo-updates';
import { RefreshCw } from 'lucide-react-native';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { List, Row, Section } from '@/components/ui';

export function AppUpdate() {
  const [busy, setBusy] = useState(false);
  const check = async () => {
    if (busy) return;
    if (!Updates.isEnabled) {
      Alert.alert('Обновление приложения', 'Автообновления пока не подключены. Новую версию можно установить из магазина или официального источника.');
      return;
    }
    setBusy(true);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        Alert.alert('Обновление приложения', 'Новых обновлений нет.');
        return;
      }
      const fetched = await Updates.fetchUpdateAsync();
      if (fetched.isNew) {
        Alert.alert('Обновление готово', 'Перезапустить приложение сейчас?', [
          { text: 'Позже', style: 'cancel' },
          { text: 'Перезапустить', onPress: () => { void Updates.reloadAsync().catch(() => Alert.alert('Не удалось перезапустить', 'Закройте и снова откройте приложение.')); } },
        ]);
      } else {
        Alert.alert('Проверьте обновление', 'Новая версия будет доступна после следующего запуска.');
      }
    } catch {
      Alert.alert('Не удалось проверить обновление', 'Проверьте подключение к интернету и попробуйте позже.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Section title="Обновление приложения" />
      <List>
        <Row icon={RefreshCw} title={busy ? 'Проверяем…' : 'Проверить обновления'} sub={Updates.isEnabled ? 'Совместимые обновления загружаются автоматически' : 'Обновление через установку новой версии'} onPress={busy ? undefined : check} last />
      </List>
    </>
  );
}
