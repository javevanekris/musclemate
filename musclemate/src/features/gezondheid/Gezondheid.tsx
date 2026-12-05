import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useMedical } from '@/data';
import { colors, space } from '@/theme/tokens';
import { Chip, Cond, Screen, Tap, Txt, useFreshNow } from '@/ui';

import { KeyboardView } from '../voeding/KeyboardView';
import { Bloeddruk } from './Bloeddruk';
import { Bloedwaarden } from './Bloedwaarden';
import { Kuur } from './Kuur';
import { useLock } from './lock';
import { shared } from './styles';
import { isTab, TABS, type Tab } from './text';
import { warnings } from './warnings';
import { HEALTH, PHONE } from '@/platform/names';

const UNLOCKED_NOTE =
  Platform.OS === 'web'
    ? 'In de browser zit dit onderdeel niet op slot.'
    : `Niet vergrendeld. Stel een toegangscode in op je ${PHONE}, dan gaat dit onderdeel op slot.`;

/**
 * Gezondheid: bloedwaarden, bloeddruk en kuur als drie tabbladen, met bovenaan wat nu je aandacht vraagt. Alles blijft
 * op het toestel. De app houdt bij wat je invult en geeft geen doseeradvies.
 */
export function Gezondheid() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const labs = useMedical((s) => s.labs);
  const planned = useMedical((s) => s.planned);
  const pressures = useMedical((s) => s.pressures);
  const unprotected = useLock((s) => s.status === 'unprotected');
  const now = useFreshNow();
  // Een eigen keuze geldt tot een link een ander tabblad opent.
  const [picked, setPicked] = useState<{ param: string | undefined; tab: Tab } | null>(null);
  const tab: Tab = picked && picked.param === params.tab ? picked.tab : isTab(params.tab) ? params.tab : 'bloedwaarden';
  const choose = (next: Tab) => setPicked({ param: params.tab, tab: next });
  const list = warnings({ labs, planned, pressures }, now);

  return (
    <KeyboardView>
      <Screen tabBar scroll>
        <View style={styles.title}>
          <Cond size={40} accessibilityRole="header">
            Gezondheid
          </Cond>
        </View>

        {list.map((w) => (
          <Tap key={w.key} onPress={() => choose(w.tab)} accessibilityRole="alert" style={styles.warning}>
            <Txt weight={600} style={shared.alert}>
              {w.title}
            </Txt>
            <Txt size={15} style={shared.note}>
              {w.text}
            </Txt>
          </Tap>
        ))}

        <View style={[shared.chips, styles.tabs]} accessibilityRole="radiogroup" accessibilityLabel="Onderdeel">
          {TABS.map((t) => (
            <Chip key={t.tab} label={t.label} selected={t.tab === tab} onPress={() => choose(t.tab)} />
          ))}
        </View>

        {tab === 'bloedwaarden' ? <Bloedwaarden /> : null}
        {tab === 'bloeddruk' ? <Bloeddruk /> : null}
        {tab === 'kuur' ? <Kuur /> : null}

        <Txt muted size={14} style={styles.privacy}>
          {`Alles blijft op dit toestel en er gaat niets naar ${HEALTH}.${unprotected ? ` ${UNLOCKED_NOTE}` : ''}`}
        </Txt>
      </Screen>
    </KeyboardView>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  warning: {
    marginTop: space.md,
    paddingVertical: space.md,
    paddingLeft: space.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.alert,
    rowGap: 2,
  },
  tabs: { paddingTop: space.lg },
  privacy: { paddingTop: space.xl, paddingBottom: space.lg, lineHeight: 20 },
});
