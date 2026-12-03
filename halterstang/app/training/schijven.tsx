import { EmptyState, Header, Screen } from '@/ui';

export default function SchijvenRoute() {
  return (
    <Screen>
      <Header close="/training" title="Schijven rekenen" />
      <EmptyState title="Schijven rekenen" hint="Nog niet gebouwd" />
    </Screen>
  );
}
