import { EmptyState, Header, Screen } from '@/ui';

export default function HistorieRoute() {
  return (
    <Screen tabBar>
      <Header back={{ label: 'Training', href: '/training' }} />
      <EmptyState title="Geschiedenis" hint="Nog niet gebouwd" />
    </Screen>
  );
}
