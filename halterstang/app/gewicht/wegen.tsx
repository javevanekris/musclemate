import { EmptyState, Header, Screen } from '@/ui';

export default function WegenRoute() {
  return (
    <Screen>
      <Header close="/gewicht" title="Wegen" />
      <EmptyState title="Wegen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
