import { StyleSheet } from 'react-native';

import type { Workout } from '@/domain/types';
import { space } from '@/theme/tokens';
import { Cond, Header } from '@/ui';

import { useNow } from './hooks';
import { stopwatch } from './text';

/** Kop tijdens een training: sluiten (de training blijft lopen), de naam en de verstreken tijd sinds de start. */
export function WorkoutHeader({ workout }: { workout: Workout }) {
  const now = useNow();
  const elapsed = stopwatch(now - Date.parse(workout.startedAt));
  return (
    <Header
      close="/training"
      title={workout.name}
      right={
        <Cond size={22} weight={600} accessibilityLabel={`Trainingstijd ${elapsed}`} style={styles.time}>
          {elapsed}
        </Cond>
      }
    />
  );
}

const styles = StyleSheet.create({
  time: { paddingRight: space.md },
});
