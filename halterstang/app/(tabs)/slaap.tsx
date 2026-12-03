import { EmptyState, Header, Screen } from '@/ui';

export default function SlaapRoute() {
  return (
    <Screen tabBar>
      <Header title="Slaap" />
      <EmptyState title="Slaap" hint="Nog niet gebouwd" />
    </Screen>
  );
}
