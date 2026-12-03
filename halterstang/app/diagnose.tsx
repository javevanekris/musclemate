import { EmptyState, Header, Screen } from '@/ui';

export default function DiagnoseRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Instellingen', href: '/instellingen' }} />
      <EmptyState title="Diagnose" hint="Nog niet gebouwd" />
    </Screen>
  );
}
