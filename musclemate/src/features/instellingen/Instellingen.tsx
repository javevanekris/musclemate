import { useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { clearAllData, loadDemoData, useSettings } from '@/data';
import { decimal, nl, parseDecimal } from '@/domain/format';
import { carbsFatWeights, gramsFromProtein, gramsFromSplit, goalSplit, scaleGrams, splitText } from '@/domain/macros';
import { artifactText, isArtifact } from '@/platform/target';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Header, PlateChip, Row, Screen, Tap, Txt } from '@/ui';

import { parseClock } from '../slaap/clock';
import { clockText, hoursText } from '../slaap/stats';
import { NumberRow } from './NumberRow';
import {
  commitWith, GOAL_WEIGHT_ERROR, parseGoalWeight, parseHours, parseRest, parseTrainingsPerWeek, parseWhole, PER_WEEK_ERROR,
  restText,
} from './numbers';
import { HEALTH, PHONE } from '@/platform/names';
import { openHealthPermissions } from '@/services/health/manage';

const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

type Confirm = 'demo' | 'wipe' | null;

/** B-Instellingen: doelen, koppelingen, trainingsinstellingen en gegevens. Getallen typ je op de plek zelf. */
export function Instellingen() {
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [loaded, setLoaded] = useState(false);

  // De doelen van bij het aantikken van Calorieën of Eiwit: alles wat tijdens die invoer wordt omgerekend, gaat vanuit hier,
  // zodat terug naar de oude waarde ook precies de oude grammen geeft (afgeronde tussenstappen tellen niet mee).
  const snapshot = useRef<{ kcal: number; proteinG: number; carbsG: number; fatG: number } | null>(null);
  const takeSnapshot = () => {
    snapshot.current = { kcal: settings.goalKcal, proteinG: settings.goalProteinG, carbsG: settings.goalCarbsG, fatG: settings.goalFatG };
  };
  const base = () => snapshot.current ?? { kcal: settings.goalKcal, proteinG: settings.goalProteinG, carbsG: settings.goalCarbsG, fatG: settings.goalFatG };

  const whole = (min: number, max: number, set: (n: number) => void) => (text: string) => {
    const n = parseWhole(text);
    if (n === null || n < min || n > max) return false;
    set(n);
    return true;
  };

  const loadDemo = () => {
    loadDemoData(new Date());
    setConfirm(null);
    setLoaded(true);
  };

  const togglePlate = (kg: number) => {
    const on = settings.platesKg.includes(kg);
    // Er blijft altijd minstens één schijf over: zonder schijven valt er niets uit te rekenen.
    if (on && settings.platesKg.length === 1) return;
    update({ platesKg: on ? settings.platesKg.filter((p) => p !== kg) : [...settings.platesKg, kg].sort((a, b) => b - a) });
  };

  return (
    <Screen scroll>
      <Header back={{ label: 'Vandaag', href: '/' }} />
      <View style={styles.title}>
        <Cond size={52} accessibilityRole="header">
          Instellingen
        </Cond>
      </View>

      <Section title="Doelen">
        <NumberRow
          label="Calorieën"
          unit="kcal"
          inputMode="numeric"
          value={nl(settings.goalKcal)}
          error="Vul 500 tot 10.000 kcal in"
          onFocus={takeSnapshot}
          onCommit={whole(500, 10000, (n) => {
            // Hetzelfde doel nog eens typen verandert niets (ook niet door afronden).
            if (n === settings.goalKcal) return;
            // Alle grammen schalen exact mee met het nieuwe kcal-doel.
            const from = base();
            const g = from.kcal > 0
              ? scaleGrams({ proteinG: from.proteinG, carbsG: from.carbsG, fatG: from.fatG }, n / from.kcal)
              : gramsFromSplit(n, goalSplit(settings));
            update({ goalKcal: n, goalProteinG: g.proteinG, goalCarbsG: g.carbsG, goalFatG: g.fatG });
          })}
        />
        <NumberRow
          label="Eiwit"
          unit="g"
          inputMode="numeric"
          value={nl(settings.goalProteinG)}
          error="Vul 20 tot 500 gram in"
          onFocus={takeSnapshot}
          onCommit={whole(20, 500, (n) => {
            if (n === settings.goalProteinG) return;
            // De kcal blijven: koolhydraten en vet delen de rest in hun huidige (exacte) verhouding.
            const from = base();
            // Terug naar het eiwit van bij het aantikken geeft precies de oude grammen terug.
            const g = n === from.proteinG
              ? from
              : gramsFromProtein(settings.goalKcal, n, carbsFatWeights({ carbsG: from.carbsG, fatG: from.fatG }));
            update({ goalProteinG: n, goalCarbsG: g.carbsG, goalFatG: g.fatG });
          })}
        />
        <Row label="Macroverhouding" value={splitText(goalSplit(settings))} href="/voeding/doelen" />
        <NumberRow
          label="Gewicht"
          unit="kg"
          placeholder="Geen doel"
          value={settings.goalWeightKg === null ? '' : decimal(settings.goalWeightKg, 1)}
          error={GOAL_WEIGHT_ERROR}
          onCommit={commitWith(parseGoalWeight, (goalWeightKg) => update({ goalWeightKg }))}
        />
        <NumberRow
          label="Slaap"
          unit="uur"
          value={hoursText(settings.goalSleepMin)}
          error="Vul het aantal uren in, bijvoorbeeld 7,5"
          onCommit={(text) => {
            const minutes = parseHours(text);
            if (minutes === null) return false;
            update({ goalSleepMin: minutes });
            return true;
          }}
        />
        <NumberRow
          label="Bedtijd"
          keyboardType="numbers-and-punctuation"
          value={settings.bedtimeGoal}
          error="Vul de tijd in als uu:mm, bijvoorbeeld 23:00"
          onCommit={(text) => {
            // 2330 en 23.30 worden 23:30, zodat de rest van de app één notatie ziet.
            const minutes = parseClock(text);
            if (minutes === null) return false;
            update({ bedtimeGoal: clockText(minutes) });
            return true;
          }}
        />
        <NumberRow
          label="Trainingen per week"
          inputMode="numeric"
          value={String(settings.workoutsPerWeek)}
          error={PER_WEEK_ERROR}
          onCommit={commitWith(parseTrainingsPerWeek, (workoutsPerWeek) => update({ workoutsPerWeek }))}
        />
      </Section>

      {/* Het artifact heeft geen Apple Health en geen Bluetooth: daar is niets te koppelen. */}
      {isArtifact() ? null : (
        <Section title="Koppelingen">
          <Row label={HEALTH} value={settings.healthEnabled ? 'Aan' : 'Uit'} href="/start/health" />
          {openHealthPermissions ? (
            <Row label="Rechten in Health Connect" value="Kies wat de app mag lezen" onPress={openHealthPermissions} />
          ) : null}
          <Row
            label="Weegschaal"
            value={settings.scale ? `${settings.scale.name}, gekoppeld` : 'Niet gekoppeld'}
            href="/start/weegschaal"
          />
          <Row label="Diagnose" value={`Bluetooth en ${HEALTH} nalopen`} href="/diagnose" />
        </Section>
      )}

      <Section title="Training">
        <NumberRow
          label="Stang"
          unit="kg"
          value={decimal(settings.barKg)}
          error="Vul het gewicht van je stang in kg in"
          onCommit={(text) => {
            const kg = parseDecimal(text);
            if (kg === null || kg < 1 || kg > 50) return false;
            update({ barKg: kg });
            return true;
          }}
        />
        <View style={styles.plates}>
          <Txt>Schijven in jouw sportschool</Txt>
          <View style={styles.plateRow}>
            {ALL_PLATES.map((kg) => {
              const on = settings.platesKg.includes(kg);
              return (
                <Tap
                  key={kg}
                  onPress={() => togglePlate(kg)}
                  accessibilityLabel={`Schijf ${decimal(kg)} kg`}
                  accessibilityState={{ selected: on }}
                  style={[styles.plate, !on && styles.plateOff]}
                >
                  <PlateChip kg={kg} />
                </Tap>
              );
            })}
          </View>
          <Txt muted size={14}>
            Tik op een schijf om hem aan of uit te zetten.
          </Txt>
        </View>
        <NumberRow
          label="Rust tussen sets"
          keyboardType="numbers-and-punctuation"
          value={restText(settings.restSec)}
          error="Vul de rust in als m:ss of in seconden, bijvoorbeeld 150 of 2:30"
          onCommit={(text) => {
            const seconds = parseRest(text);
            if (seconds === null) return false;
            update({ restSec: seconds });
            return true;
          }}
        />
      </Section>

      <Section title="Gegevens">
        <Row label="Voorbeelddata laden" onPress={() => setConfirm('demo')} />
        {loaded ? (
          <Txt muted size={14} accessibilityRole="alert" style={styles.status}>
            Voorbeelddata geladen
          </Txt>
        ) : null}
        <Row label="Alles wissen" onPress={() => setConfirm('wipe')} />
        {confirm ? (
          <View style={styles.confirm}>
            <Txt>
              {confirm === 'wipe'
                ? 'Alle trainingen, maaltijden, slaap, gewicht en instellingen worden gewist. Dit kan niet ongedaan worden gemaakt. Daarna begin je weer bij het begin.'
                : 'Voorbeelddata vervangt je eigen gegevens. Dit kan niet ongedaan worden gemaakt.'}
            </Txt>
            <Button
              title={confirm === 'wipe' ? 'Ja, alles wissen' : 'Ja, laden'}
              variant="secondary"
              onPress={() => {
                if (confirm === 'wipe') {
                  setConfirm(null);
                  clearAllData();
                } else {
                  loadDemo();
                }
              }}
            />
            <Button title="Annuleren" variant="text" onPress={() => setConfirm(null)} />
          </View>
        ) : null}
        <Txt muted size={14} style={styles.status}>
          {isArtifact() ? artifactText('storedInBrowser') : `Alles blijft op je ${PHONE}.`}
        </Txt>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt muted size={15} accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  section: { paddingTop: space.lg },
  sectionTitle: { paddingBottom: 6 },
  plates: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: 10,
    paddingBottom: 12,
    rowGap: space.sm,
  },
  plateRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 5 },
  plate: { minWidth: space.touch, height: space.touch, alignItems: 'center', justifyContent: 'center' },
  plateOff: { opacity: 0.35 },
  status: { paddingVertical: space.sm },
  confirm: { rowGap: space.sm, paddingVertical: space.md, borderTopWidth: 1, borderTopColor: colors.line },
});
