import { Redirect, useLocalSearchParams } from 'expo-router';

// Ссылка из QR-кода на входе в музей: .../m/<музей>, открывает режим «я внутри»
export default function MuseumLink() {
  const { museumId } = useLocalSearchParams<{ museumId: string }>();
  return <Redirect href={`/museum/${museumId}?here=1`} />;
}
