import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { clearAllData, loadDemoData, useBody, useNutrition, useSettings, useSleep, useTraining } from '@/data';
import { decimal, nl, parseDecimal } from '@/domain/format';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Header, PlateChip, Row, Screen, Tap, Txt } from '@/ui';

import { parseWeight } from '../lichaam/body';
import { parseClock } from '../slaap/clock';
import { hoursText } from '../slaap/stats';
import { NumberRow } from './NumberRow';
import { parseHours, parseRest, parseWhole, restText } from './numbers';

const ALL_PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];

type Confirm = 'demo' | 'wipe' | null;

/** B-Instellingen: doelen, koppelingen, trainingsinstellingen en gegevens. Getallen typ je op de plek zelf. */
export function Instellingen() {
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const hasData = useHasData();
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [loaded, setLoaded] = useState(false);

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
          error="Vul een heel getal in"
          onCommit={whole(500, 10000, (n) => update({ goalKcal: n }))}
        />
        <NumberRow
          label="Eiwit"
          unit="g"
          inputMode="numeric"
          value={nl(settings.goalProteinG)}
          error="Vul een heel getal in"
          onCommit={whole(20, 500, (n) => update({ goalProteinG: n }))}
        />
        <NumberRow
          label="Gewicht"
          unit="kg"
          placeholder="Geen doel"
          value={settings.goalWeightKg === null ? '' : decimal(settings.goalWeightKg, 1)}
          error="Vul een gewicht in kg in"
          onCommit={(text) => {
            if (text.trim() === '') {
              update({ goalWeightKg: null });
              return true;
            }
            const kg = parseWeight(text);
            if (kg === null) return false;
            update({ goalWeightKg: kg });
            return true;
          }}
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
          inputMode="numeric"
          value={settings.bedtimeGoal}
          error="Vul de tijd in als uu:mm, bijvoorbeeld 23:00"
          onCommit={(text) => {
            if (parseClock(text) === null) return false;
            update({ bedtimeGoal: text.trim() });
            return true;
          }}
        />
        <NumberRow
          label="Trainingen per week"
          inputMode="numeric"
          value={String(settings.workoutsPerWeek)}
          error="Vul een getal van 1 tot 14 in"
          onCommit={whole(1, 14, (n) => update({ workoutsPerWeek: n }))}
        />
      </Section>

      <Section title="Koppelingen">
        <Row label="Apple Health" value={settings.healthEnabled ? 'Aan' : 'Uit'} href="/start/health" />
        <Row
          label="Weegschaal"
          value={settings.scale ? `${settings.scale.name}, gekoppeld` : 'Niet gekoppeld'}
          href="/start/weegschaal"
        />
        <Row label="Diagnose" value="Bluetooth en Apple Health nalopen" href="/diagnose" />
      </Section>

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
          value={restText(settings.restSec)}
          error="Vul de rust in als m:ss of in seconden, bijvoorbeeld 2:00"
          onCommit={(text) => {
            const seconds = parseRest(text);
            if (seconds === null) return false;
            update({ restSec: seconds });
            return true;
          }}
        />
      </Section>

      <Section title="Gegevens">
        <Row label="Voorbeelddata laden" onPress={() => (hasData ? setConfirm('demo') : loadDemo())} />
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
          Alles blijft op je iPhone.
        </Txt>
      </Section>
    </Screen>
  );
}

function useHasData(): boolean {
  const workouts = useTraining((s) => s.workouts.length > 0 || s.active !== null);
  const meals = useNutrition((s) => s.entries.length > 0);
  const weights = useBody((s) => s.weights.length > 0);
  const nights = useSleep((s) => s.nights.length > 0);
  return workouts || meals || weights || nights;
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
