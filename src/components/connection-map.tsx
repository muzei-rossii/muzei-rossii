import React from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { T } from './ui';
import { Reveal } from './reveal';
import type { Exhibit } from '@/data/types';

// A thematic diagram, independent of coordinates and physical navigation.
export function ConnectionMap({
  root,
  items,
  choose,
}: {
  root: Exhibit;
  items: Exhibit[];
  choose: (id: string) => void;
}) {
  const points = items.map((_, i) => {
    const t = (Math.PI * 2 * i) / items.length - Math.PI / 2;
    return { x: 50 + 37 * Math.cos(t), y: 50 + 38 * Math.sin(t) };
  });
  return (
    <Reveal key={root.id}>
      <View style={{ backgroundColor: '#101624', borderRadius: 22, height: 254, overflow: 'hidden' }}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">
          {points.map(({ x, y }, i) => (
            <Path
              key={i}
              d={'M50 50 Q' + (x > 50 ? 52 : 48) + ' ' + y + ' ' + x + ' ' + y}
              stroke="#ffd052"
              opacity={0.78}
              fill="none"
              strokeWidth={0.65}
            />
          ))}
        </Svg>
        {[...items, root].map((e, i) => {
          const main = i === items.length,
            { x, y } = points[i] ?? { x: 50, y: 50 };
          return (
            <Pressable
              key={e.id}
              accessibilityRole="button"
              accessibilityLabel={e.title}
              disabled={main}
              onPress={() => choose(e.id)}
              style={{
                position: 'absolute',
                top: (y + '%') as `${number}%`,
                left: (x + '%') as `${number}%`,
                width: 50,
                height: 50,
                marginTop: -25,
                marginLeft: -25,
                borderRadius: 25,
                borderWidth: 1,
                borderColor: '#ffd052',
                backgroundColor: main ? '#ffd052' : '#18253b',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              <T
                color={main ? '#101624' : '#fff'}
                v="strong"
                style={{ fontSize: 14 }}
                allowFontScaling={false}
              >
                {e.id}
              </T>
            </Pressable>
          );
        })}
      </View>
    </Reveal>
  );
}
