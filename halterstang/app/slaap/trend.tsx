import { EmptyState, Header, Screen } from '@/ui';

export default function TrendRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Slaap', href: '/slaap' }} />
      <EmptyState title="Slaap per week" hint="Nog niet gebouwd" />
    </Screen>
  );
}
