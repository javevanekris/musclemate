import { EmptyState, Header, Screen } from '@/ui';

export default function DoelRoute() {
  return (
    <Screen>
      <Header />
      <EmptyState title="Doel kiezen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
