import { EmptyState, Header, Screen } from '@/ui';

export default function ProgressieRoute() {
  return (
    <Screen tabBar>
      <Header title="Progressie" />
      <EmptyState title="Progressie" hint="Nog niet gebouwd" />
    </Screen>
  );
}
