import { EmptyState, Header, Screen } from '@/ui';

export default function TrainingRoute() {
  return (
    <Screen tabBar>
      <Header title="Training" />
      <EmptyState title="Training" hint="Nog niet gebouwd" />
    </Screen>
  );
}
