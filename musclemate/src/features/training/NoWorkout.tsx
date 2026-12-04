import { router } from 'expo-router';

import { EmptyState, Header, Screen } from '@/ui';

/** Wat Set loggen, Rust en Training klaar tonen zonder lopende training. */
export function NoWorkout({ title }: { title?: string }) {
  return (
    <Screen>
      <Header close="/training" title={title} />
      <EmptyState
        title="Geen training bezig"
        hint="Start een training vanuit het overzicht. Een lopende training blijft bewaard tot je hem afrondt."
        action={{ title: 'Naar training', onPress: () => router.dismissTo('/training') }}
      />
    </Screen>
  );
}
