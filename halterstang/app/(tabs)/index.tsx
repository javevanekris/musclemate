import { EmptyState, Header, Screen } from '@/ui';

export default function VandaagRoute() {
  return (
    <Screen tabBar>
      <Header title="Vandaag" />
      <EmptyState title="Vandaag" hint="Nog niet gebouwd" />
    </Screen>
  );
}
