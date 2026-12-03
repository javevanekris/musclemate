import { EmptyState, Header, Screen } from '@/ui';

export default function SetLoggenRoute() {
  return (
    <Screen>
      <Header close="/training" title="Set loggen" />
      <EmptyState title="Set loggen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
