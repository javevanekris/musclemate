import { EmptyState, Header, Screen } from '@/ui';

export default function ToevoegenRoute() {
  return (
    <Screen>
      <Header close="/voeding" title="Eten toevoegen" />
      <EmptyState title="Eten toevoegen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
