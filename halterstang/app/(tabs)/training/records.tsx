import { EmptyState, Header, Screen } from '@/ui';

export default function RecordsRoute() {
  return (
    <Screen tabBar>
      <Header back={{ label: 'Training', href: '/training' }} />
      <EmptyState title="Records" hint="Nog niet gebouwd" />
    </Screen>
  );
}
