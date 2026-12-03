import { EmptyState, Header, Screen } from '@/ui';

export default function WeekRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Voeding', href: '/voeding' }} />
      <EmptyState title="Voeding per week" hint="Nog niet gebouwd" />
    </Screen>
  );
}
