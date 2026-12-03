import { EmptyState, Header, Screen } from '@/ui';

export default function VoedingRoute() {
  return (
    <Screen tabBar>
      <Header title="Voeding" />
      <EmptyState title="Voeding" hint="Nog niet gebouwd" />
    </Screen>
  );
}
