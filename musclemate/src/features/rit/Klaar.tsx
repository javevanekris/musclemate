import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useRide } from '@/data';
import type { ActiveRide } from '@/data';
import { monthNl, timeHM, weekdayLongNl } from '@/domain/dates';
import { summarize } from '@/domain/ride';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Header, Screen, Tap, Txt } from '@/ui';

import { capitalize } from '../training/text';
import { discardRide, rideSpan, rideWeight, saveRide } from './actions';
import { KcalKader, RitWaarden } from './RitWaarden';
import { RouteMap } from './RouteMap';
import { rideTitle } from './text';
import { Tussentijden } from './Tussentijden';

/** Terug naar Training en dan Cardio, zodat onder Cardio geen rit-scherm blijft liggen. */
function toCardio() {
  router.dismissTo('/training');
  router.push('/training/cardio');
}

/** Rit klaar: samenvatting van de lopende rit. Opslaan bewaart hem als cardiosessie, weggooien vraagt eerst. */
export function Klaar() {
  const live = useRide((s) => s.ride);
  // Bij Opslaan en Weggooien leegt de store de rit meteen; het scherm tekent dan verder vanuit deze kopie.
  const [snapshot, setSnapshot] = useState<ActiveRide | null>(null);
  const ride = snapshot ?? live;
  const [counts, setCounts] = useState(true);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [problem, setProblem] = useState(false);
  // Een ref: twee tikken in hetzelfde moment mogen niet allebei langs de controle komen.
  const busy = useRef(false);
  const [now] = useState(() => new Date());

  const kind = ride?.kind ?? 'wandelen';
  const points = ride?.points;
  const summary = useMemo(() => (points ? summarize(kind, points, rideWeight().kg) : null), [kind, points]);

  if (!ride || !summary) {
    return (
      <Screen>
        <View style={styles.empty}>
          <Cond size={42} accessibilityRole="header">
            Er loopt geen rit
          </Cond>
          <Button title="Naar Training" onPress={() => router.dismissTo('/training')} />
        </View>
      </Screen>
    );
  }

  const span = rideSpan(ride, now);
  const weight = rideWeight();

  const save = async () => {
    if (busy.current) return;
    busy.current = true;
    setProblem(false);
    setSnapshot(ride);
    try {
      const id = await saveRide(counts);
      if (id === null) {
        setSnapshot(null);
        setProblem(true);
      } else toCardio();
    } catch {
      if (useRide.getState().ride) {
        // Er is niets bewaard en de rit staat er nog: opnieuw proberen kan.
        setSnapshot(null);
        setProblem(true);
      } else {
        // De sessie staat er al; alleen de route of het stoppen van de metingen mislukte.
        toCardio();
      }
    } finally {
      busy.current = false;
    }
  };

  const discard = async () => {
    if (busy.current) return;
    busy.current = true;
    setSnapshot(ride);
    try {
      await discardRide();
    } catch {
      // De rit is al weg; alleen het stoppen van de metingen mislukte.
    } finally {
      router.dismissTo('/training');
      busy.current = false;
    }
  };

  return (
    <Screen scroll>
      <Header back={{ label: 'Terug naar de rit', href: '/rit/bezig' }} title={`${rideTitle[ride.kind]} klaar`} />
      <View style={styles.head}>
        <Txt muted size={15}>
          {capitalize(weekdayLongNl(span.start))} {span.start.getDate()} {monthNl(span.start)}, {timeHM(span.start)} tot{' '}
          {timeHM(span.end)}
        </Txt>
        <Cond size={64} accessibilityRole="header">
          {rideTitle[ride.kind]}
        </Cond>
      </View>

      <RouteMap points={ride.points} live={false} style={styles.map} />

      <View style={styles.block}>
        <RitWaarden
          distanceKm={summary.distanceKm}
          movingSec={summary.movingSec}
          stoppedSec={summary.stoppedSec}
          avgKmh={summary.avgKmh}
          maxKmh={summary.maxKmh}
        />
        <KcalKader kcal={summary.kcal} weight={weight} />
        <Tussentijden splits={summary.splits} avgKmh={summary.avgKmh} />
      </View>

      <View style={styles.block}>
        <Txt muted size={15} accessibilityRole="header">
          Meetellen
        </Txt>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Meetellen">
          <Radio label="Telt mee voor weekdoel" checked={counts} onPress={() => setCounts(true)} />
          <Radio label="Korte rit" checked={!counts} onPress={() => setCounts(false)} />
        </View>
      </View>

      <View style={styles.fill} />
      <View style={styles.footer}>
        {problem ? (
          <Txt size={15} accessibilityRole="alert" style={styles.yellow}>
            Het lukt nu niet. Je rit is nog niet weg, probeer het opnieuw.
          </Txt>
        ) : null}
        {confirmDiscard ? (
          <View style={styles.confirm} accessibilityRole="alert">
            <Txt size={16} style={styles.lh}>
              Rit weggooien? Je route en tijden gaan verloren.
            </Txt>
            <Button title="Weggooien" variant="secondary" onPress={() => void discard()} />
            <View style={styles.center}>
              <Button title="Annuleren" variant="text" onPress={() => setConfirmDiscard(false)} />
            </View>
          </View>
        ) : (
          <>
            <Button title="Opslaan" onPress={() => void save()} />
            <View style={styles.center}>
              <Button title="Weggooien" variant="text" onPress={() => setConfirmDiscard(true)} />
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

function Radio({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return (
    <Tap
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[styles.radio, checked ? styles.checked : styles.idle]}
    >
      <Txt size={16} weight={checked ? 600 : 500} style={checked ? styles.checkedLabel : null}>
        {label}
      </Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, justifyContent: 'center', rowGap: space.xl },
  head: { paddingTop: 6, rowGap: space.xs },
  map: { height: 200, marginTop: space.lg, borderRadius: 10 },
  block: { paddingTop: space.lg, rowGap: space.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  radio: {
    height: space.touch,
    paddingHorizontal: space.lg,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  idle: { backgroundColor: colors.raised },
  checked: { backgroundColor: colors.text },
  checkedLabel: { color: colors.dark },
  fill: { flex: 1, minHeight: space.xl },
  footer: { paddingBottom: space.lg, rowGap: space.sm },
  center: { alignItems: 'center' },
  yellow: { color: colors.yellow },
  lh: { lineHeight: 22 },
  confirm: {
    paddingVertical: space.md,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: colors.yellow,
    borderRadius: 10,
    rowGap: space.sm,
  },
});
