import { Redirect, useLocalSearchParams } from 'expo-router';

// Ссылка из QR-кода на табличке: .../e/<музей>/<номер>
export default function ExhibitLink() {
  const { museumId, id } = useLocalSearchParams<{ museumId: string; id: string }>();
  return <Redirect href={`/exhibit/${museumId}/${id}`} />;
}
