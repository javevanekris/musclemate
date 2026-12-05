import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { useSettings } from '@/data';
import { health, type HealthAccess } from '@/services/health';
import { colors, space } from '@/theme/tokens';
import { Button, Txt } from '@/ui';

import { CheckIcon } from './CheckIcon';
import { syncHealth } from './healthSync';
import { leaveToSettings, useFirstRun } from './flow';
import { StartFrame } from './StartFrame';
import { HEALTH, PHONE } from '@/platform/names';

const READ = ['Stappen', 'Actieve energie', 'Slaap, tijd in bed', 'Gewicht en vetpercentage'];
const WRITE = ['Trainingen', 'Gewicht en vetpercentage, ook met de hand ingevoerd'];

const UNAVAILABLE =
  Platform.OS === 'android'
    ? 'Health Connect staat niet op deze telefoon of moet bijgewerkt worden. Installeer of update Health Connect in de Play Store, of voer alles handmatig in.'
    : 'Apple Health is op dit toestel niet beschikbaar. Je kunt alles handmatig invoeren.';
const INTRO =
  Platform.OS === 'android'
    ? 'De app leest via Health Connect wat je telefoon, je horloge en apps als Samsung Health of Google Fit meten, en schrijft je trainingen terug.'
    : 'De app leest wat je iPhone al meet en schrijft je trainingen terug.';

const REFUSED: Record<Exclude<HealthAccess, 'granted'>, string> = {
  unavailable: UNAVAILABLE,
  denied: 'Geen toegang gekregen. Je kunt alles handmatig invoeren, of later toegang geven in Instellingen.',
};

/** B-Health: stap 3 van 4. Laat zien wat de app leest en schrijft en vraagt toegang. */
export function Health() {
  const firstRun = useFirstRun();
  const enabled = useSettings((s) => s.settings.healthEnabled);
  const update = useSettings((s) => s.update);
  const [refused, setRefused] = useState<Exclude<HealthAccess, 'granted'> | null>(null);
  const [busy, setBusy] = useState(false);

  const next = () => (firstRun ? router.push('/start/weegschaal') : leaveToSettings());

  const ask = async () => {
    setBusy(true);
    let access: HealthAccess;
    try {
      access = await health.requestAccess();
    } catch {
      access = 'unavailable';
    }
    setBusy(false);
    if (access === 'granted') {
      update({ healthEnabled: true });
      syncHealth().catch(() => undefined);
      setRefused(null);
      next();
    } else {
      setRefused(access);
    }
  };

  return (
    <StartFrame
      step={3}
      title={`Koppel ${HEALTH}`}
      back={{ label: 'Terug', firstRunHref: '/start/doel' }}
      footer={
        <>
          {refused ? <Button title="Verder" onPress={next} /> : <Button title="Toegang geven" disabled={busy} onPress={ask} />}
          <View style={styles.center}>
            <Button title="Nu overslaan" variant="text" onPress={next} />
          </View>
          {enabled && !firstRun ? (
            <View style={styles.center}>
              <Button title="Uitzetten" variant="text" onPress={() => update({ healthEnabled: false })} />
            </View>
          ) : null}
        </>
      }
    >
      <Txt style={styles.intro}>{INTRO}</Txt>
      {enabled ? (
        <Txt muted size={15} style={styles.status}>
          {HEALTH} staat aan.
        </Txt>
      ) : null}
      <Section title="Lezen" items={READ} />
      <Section title="Schrijven" items={WRITE} />
      <Txt muted size={14} style={styles.privacy}>
        Je gegevens blijven op je {PHONE}.
      </Txt>
      {refused ? (
        <Txt accessibilityRole="alert" style={styles.refused}>
          {REFUSED[refused]}
        </Txt>
      ) : null}
    </StartFrame>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  return (
    <View style={styles.section}>
      <Txt muted size={15} weight={500} accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Txt>
      {items.map((item) => (
        <View key={item} style={styles.item}>
          <CheckIcon />
          <Txt>{item}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { paddingTop: 10, lineHeight: 24 },
  status: { paddingTop: space.sm },
  section: { paddingTop: space.lg },
  sectionTitle: { height: 26 },
  item: {
    height: space.touch,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: space.md,
  },
  privacy: { paddingTop: space.md, lineHeight: 20 },
  refused: { paddingTop: space.md, color: colors.yellow, lineHeight: 22 },
  center: { flexDirection: 'row', justifyContent: 'center' },
});
