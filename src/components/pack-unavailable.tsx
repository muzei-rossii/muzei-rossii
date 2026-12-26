import React from 'react';
import { Info } from 'lucide-react-native';
import { EmptyState, Header, Loading, Screen } from '@/components/ui';

export function PackUnavailable({ loading, reload, title = 'Не удалось загрузить музей' }: { loading: boolean; reload: () => void; title?: string }) {
  if (loading) return <Screen header={<Header title="Загрузка музея"/>} scroll={false}><Loading/></Screen>;
  return (
    <Screen header={<Header />}>
      <EmptyState icon={Info} title={title} text="Проверьте интернет или вернитесь к списку музеев." action="Попробовать снова" onAction={reload} />
    </Screen>
  );
}
