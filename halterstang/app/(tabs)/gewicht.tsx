import { EmptyState, Header, Screen } from '@/ui';

export default function GewichtRoute() {
  return (
    <Screen tabBar>
      <Header title="Gewicht" />
      <EmptyState title="Gewicht" hint="Nog niet gebouwd" />
    </Screen>
  );
}
