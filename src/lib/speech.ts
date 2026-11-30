import * as Speech from 'expo-speech';
import { useCallback, useEffect, useState } from 'react';

// Озвучка текста голосом телефона. Работает без интернета,
// если на телефоне установлен русский голос (на Android обычно есть).
// Позже сюда можно подставить профессиональные аудиозаписи.

export function useSpeech(rate = 1) {
  const [speaking, setSpeaking] = useState(false);

  const stop = useCallback(() => {
    Speech.stop();
    setSpeaking(false);
  }, []);

  const speak = useCallback(
    (text: string) => {
      Speech.stop();
      setSpeaking(true);
      Speech.speak(text, {
        language: 'ru-RU',
        rate,
        onDone: () => setSpeaking(false),
        onStopped: () => setSpeaking(false),
        onError: () => setSpeaking(false),
      });
    },
    [rate]
  );

  useEffect(() => () => {
    Speech.stop();
  }, []);

  return { speaking, speak, stop };
}
