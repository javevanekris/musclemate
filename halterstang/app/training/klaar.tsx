import { EmptyState, Header, Screen } from '@/ui';

export default function KlaarRoute() {
  return (
    <Screen>
      <Header close="/" title="Training klaar" />
      <EmptyState title="Training klaar" hint="Nog niet gebouwd" />
    </Screen>
  );
}
