import { EmptyState, Header, Screen } from '@/ui';

export default function OefeningRoute() {
  return (
    <Screen>
      <Header back={{ label: 'Training', href: '/training' }} />
      <EmptyState title="Oefening" hint="Nog niet gebouwd" />
    </Screen>
  );
}
