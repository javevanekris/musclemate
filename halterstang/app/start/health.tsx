import { EmptyState, Header, Screen } from '@/ui';

export default function HealthRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Terug', href: '/start/doel' }} />
      <EmptyState title="Apple Health koppelen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
