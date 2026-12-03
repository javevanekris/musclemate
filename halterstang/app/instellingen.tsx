import { EmptyState, Header, Screen } from '@/ui';

export default function InstellingenRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Vandaag', href: '/' }} />
      <EmptyState title="Instellingen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
