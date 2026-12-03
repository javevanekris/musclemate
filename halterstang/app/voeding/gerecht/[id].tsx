import { EmptyState, Header, Screen } from '@/ui';

export default function GerechtRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Eten toevoegen', href: '/voeding/toevoegen' }} />
      <EmptyState title="Gerecht" hint="Nog niet gebouwd" />
    </Screen>
  );
}
