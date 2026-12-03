import { EmptyState, Header, Screen } from '@/ui';

export default function SamenstellingRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Gewicht', href: '/gewicht' }} />
      <EmptyState title="Lichaamssamenstelling" hint="Nog niet gebouwd" />
    </Screen>
  );
}
