import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { onStorageError, useHydrated, useSettings } from '@/data';
import { artifactText, isArtifact } from '@/platform/target';
import { colors, space } from '@/theme/tokens';
import { Tap, Txt } from '@/ui';

import { useRideKeeper } from '../rit/useRideKeeper';
import { useHealthSync } from './healthSync';
import { PHONE } from '@/platform/names';

/** Of er een opslagfout is gemeld die de gebruiker nog niet heeft weggeklikt. */
export const useStorageFailure = create<{ failed: boolean }>(() => ({ failed: false }));

// Vanaf het laden van deze module luisteren: ook een fout tijdens het herstellen bij het opstarten telt.
onStorageError(() => useStorageFailure.setState({ failed: true }));

export const STORAGE_FAILED_TEXT = `Opslaan is mislukt. Je laatste wijzigingen staan mogelijk niet op je ${PHONE}.`;

/**
 * De poort van de app. Tot de stores hersteld zijn staat er alleen de donkere achtergrond: er wordt niets gelezen of
 * weggeschreven en er is geen redirect op basis van standaardwaarden. Daarna stuurt de poort elke route buiten
 * start/* naar start/doel zolang `onboarded` onwaar is. Een opslagfout komt als sluitbare melding boven in beeld.
 */
export function Gate() {
  const hydrated = useHydrated();
  return hydrated ? <Open /> : <View style={styles.fill} />;
}

function Open() {
  const onboarded = useSettings((s) => s.settings.onboarded);
  const router = useRouter();
  const segments = useSegments();
  const navigationKey = useRootNavigationState()?.key;
  const blocked = !onboarded && segments[0] !== 'start';
  useHealthSync();
  useRideKeeper();

  useEffect(() => {
    if (blocked && navigationKey) router.replace('/start/doel');
  }, [blocked, navigationKey, router]);

  return (
    <View style={styles.fill}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      {blocked ? <View style={[StyleSheet.absoluteFill, styles.cover]} /> : null}
      <StorageBanner />
    </View>
  );
}

function StorageBanner() {
  const failed = useStorageFailure((s) => s.failed);
  const insets = useSafeAreaInsets();
  if (!failed) return null;
  return (
    <View accessibilityRole="alert" style={[styles.banner, { top: insets.top + space.sm }]}>
      <Txt size={15} style={styles.bannerText}>
        {isArtifact() ? artifactText('storageFailed') : STORAGE_FAILED_TEXT}
      </Txt>
      <Tap
        accessibilityLabel="Melding sluiten"
        onPress={() => useStorageFailure.setState({ failed: false })}
        style={styles.close}
      >
        <Txt weight={600} style={styles.underline}>
          Sluiten
        </Txt>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  cover: { backgroundColor: colors.bg },
  banner: {
    position: 'absolute',
    left: space.md,
    right: space.md,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.yellow,
    backgroundColor: colors.raised,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space.sm,
  },
  bannerText: { flex: 1, paddingVertical: space.md },
  close: { minWidth: space.touch, height: space.touch, paddingHorizontal: space.sm, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
