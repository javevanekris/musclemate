import { EmptyState, Header, Screen } from '@/ui';

export default function SchemaBewerkenRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Training', href: '/training' }} />
      <EmptyState title="Schema bewerken" hint="Nog niet gebouwd" />
    </Screen>
  );
}
