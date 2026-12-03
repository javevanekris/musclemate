import { EmptyState, Header, Screen } from '@/ui';

export default function WeegschaalRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Terug', href: '/start/health' }} />
      <EmptyState title="Weegschaal koppelen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
