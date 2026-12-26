import React from 'react';
import { Platform, Share, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { QrCode, Share2 } from 'lucide-react-native';
import { Btn, Card, T } from './ui';
import { SITE_URL } from '@/lib/content';
import { useColors } from '@/lib/store';
import type { Level } from '@/data/types';

function Code({ url }: { url: string }) {
  const { path, size } = React.useMemo(() => {
    const matrix = require('qrcode/lib/core/qrcode').create(url, { errorCorrectionLevel: 'M' }).modules;
    let path = '';
    for (let y = 0; y < matrix.size; y++)
      for (let x = 0; x < matrix.size; x++)
        if (matrix.get(y, x)) path += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z';
    return { path, size: matrix.size + 8 };
  }, [url]);
  return (
    <View
      style={{ alignSelf: 'center', backgroundColor: '#fff', width: '100%', maxWidth: 224, aspectRatio: 1 }}
    >
      <Svg width="100%" height="100%" viewBox={'0 0 ' + size + ' ' + size}>
        <Path d={path} fill="#000" />
      </Svg>
    </View>
  );
}

export function RouteShare({ ids, level = 'short' }: { ids: string[]; level?: Level }) {
  const c = useColors(),
    [open, show] = React.useState(false),
    [notice, say] = React.useState('');
  if (!ids.length || ids.length > 12 || ids.some((id) => !/^\d{1,6}$/.test(id))) return null;
  const url = SITE_URL + '/demo?route=' + ids.join(',') + '&level=' + level;
  async function send() {
    try {
      if (Platform.OS !== 'web') await Share.share({ message: url });
      else if (navigator.share) await navigator.share({ title: 'Музей телевидения', url });
      else {
        await navigator.clipboard.writeText(url);
        say('Ссылка скопирована');
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') {
        show(true);
        say('Скопируйте ссылку ниже');
      }
    }
  }
  return (
    <View style={{ gap: 8 }}>
      <Btn title="Поделиться маршрутом" kind="dark" icon={Share2} onPress={send} />
      <Btn
        title={open ? 'Скрыть QR-код' : 'Показать QR-код'}
        kind="dark"
        icon={QrCode}
        onPress={() => show(!open)}
      />
      {!!notice && (
        <T accessibilityLiveRegion="polite" color={c.muted}>
          {notice}
        </T>
      )}
      {open && (
        <Card style={{ gap: 10 }}>
          <Code url={url} />
          <T selectable v="small">
            {url}
          </T>
          <T v="small" color={c.muted}>
            Откроется демо с теми же карточками. Заметки и отметки в паспорте останутся у вас.
          </T>
        </Card>
      )}
    </View>
  );
}
