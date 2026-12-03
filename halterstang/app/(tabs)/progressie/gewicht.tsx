import { EmptyState, Header, Screen } from '@/ui';

export default function GewichtVerloopRoute() {
  return (
    <Screen tabBar>
      <Header back={{ label: 'Progressie', href: '/progressie' }} />
      <EmptyState title="Gewichtsverloop" hint="Nog niet gebouwd" />
    </Screen>
  );
}
