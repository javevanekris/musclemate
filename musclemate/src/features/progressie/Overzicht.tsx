import { StyleSheet, View } from 'react-native';

import { useBody, useTraining } from '@/data';
import { decimal, kg, nl, signed } from '@/domain/format';
import { colors, space } from '@/theme/tokens';
import { Cond, EmptyState, LineChart, Screen, Tap, Txt, useContentWidth, useFreshNow } from '@/ui';

import { change, fatValues, strengthProgress, windowEntries } from './progress';

const WEEKS = 12;
const MAX_ROWS = 5;
const BENCH = 'bankdrukken';

const delta = (value: number | null, decimals = 1) => (value === null ? '-' : signed(value, decimals));
const kgDelta = (value: number) => signed(value, Number.isInteger(value) ? 0 : 1);

/** B-Progressie: gewicht, vetpercentage en zwaarste sets over de laatste 12 weken. */
export function Overzicht() {
  const weights = useBody((s) => s.weights);
  const workouts = useTraining((s) => s.workouts);
  const exercises = useTraining((s) => s.exercises);
  const width = useContentWidth();

  const now = useFreshNow();
  const entries = windowEntries(weights, now, WEEKS);
  const kgs = entries.map((w) => w.weightKg);
  const fats = fatValues(entries);
  const { rows, fromWeek, toWeek } = strengthProgress(workouts, exercises, now, WEEKS);
  const headline = rows.find((r) => r.exerciseId === BENCH) ?? rows[0];
  const empty = entries.length === 0 && rows.length === 0;

  return (
    <Screen tabBar scroll>
      <View style={styles.title}>
        <Txt muted size={16}>{`Laatste ${WEEKS} weken`}</Txt>
        <Cond size={64} accessibilityRole="header">
          Progressie
        </Cond>
      </View>

      {empty ? (
        <EmptyState
          title="Nog geen voortgang"
          hint="Hier zie je hoe je gewicht, vetpercentage en zwaarste sets veranderen zodra je een paar weken gegevens hebt. Weeg je en log een training om te beginnen."
        />
      ) : (
        <>
          <View style={styles.stats}>
            <Stat value={delta(change(kgs))} label="kg gewicht" />
            <Stat value={delta(change(fats))} label="procentpunt vet" />
            <Stat value={headline ? kgDelta(headline.deltaKg) : '-'} label={headline ? `kg ${headline.name.toLowerCase()}` : 'kg zwaarste set'} />
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <Tap href="/progressie/gewicht" style={styles.link}>
                <Txt style={styles.underline}>Gewicht, bekijk verloop</Txt>
              </Tap>
              {kgs.length >= 2 ? <Txt>{`${decimal(kgs[0], 1)} naar ${decimal(kgs[kgs.length - 1], 1)} kg`}</Txt> : null}
            </View>
            {kgs.length >= 2 ? (
              <LineChart
                width={width}
                height={80}
                values={kgs}
                label={`Gewicht ging in ${WEEKS} weken van ${decimal(kgs[0], 1)} naar ${decimal(kgs[kgs.length - 1], 1)} kg`}
              />
            ) : (
              <Txt muted size={14} style={styles.hint}>
                Nog te weinig metingen voor een verloop.
              </Txt>
            )}
          </View>

          <View style={styles.section}>
            <View style={[styles.sectionHead, styles.padded]}>
              <Txt muted>Vetpercentage</Txt>
              {fats.length >= 2 ? <Txt>{`${nl(fats[0], 1)} naar ${nl(fats[fats.length - 1], 1)}%`}</Txt> : null}
            </View>
            {fats.length >= 2 ? (
              <LineChart
                width={width}
                height={80}
                values={fats}
                label={`Vetpercentage ging in ${WEEKS} weken van ${nl(fats[0], 1)} naar ${nl(fats[fats.length - 1], 1)} procent`}
              />
            ) : (
              <Txt muted size={14} style={styles.hint}>
                Het vetpercentage komt uit de weegschaal. Het verloop verschijnt na twee metingen met de handgreep.
              </Txt>
            )}
          </View>

          <View style={styles.section}>
            <Txt muted style={styles.strengthTitle}>
              {fromWeek !== null && toWeek !== null ? `Zwaarste set, week ${fromWeek} naar week ${toWeek}` : 'Zwaarste set'}
            </Txt>
            {rows.length === 0 ? (
              <Txt muted size={14} style={styles.hint}>
                Nog te weinig trainingen om een verschil te laten zien.
              </Txt>
            ) : (
              rows.slice(0, MAX_ROWS).map((r, i) => (
                <View key={r.exerciseId} style={[styles.strength, i > 0 && styles.strengthLine]}>
                  <Txt numberOfLines={1} style={styles.name}>
                    {r.name}
                  </Txt>
                  <Txt muted>{`${kg(r.fromKg).replace(' kg', '')} naar ${kg(r.toKg)}`}</Txt>
                  <Cond size={26} weight={600} style={styles.delta}>
                    {kgDelta(r.deltaKg)}
                  </Cond>
                </View>
              ))
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Cond size={48}>{value}</Cond>
      <Txt muted size={14}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.lg, rowGap: 2 },
  stats: { paddingTop: 14, flexDirection: 'row', columnGap: space.md },
  stat: { flex: 1, minWidth: 0 },
  section: { paddingTop: 10 },
  sectionHead: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  padded: { paddingVertical: 10 },
  link: { height: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  hint: { paddingBottom: space.sm, lineHeight: 20 },
  strengthTitle: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10, paddingBottom: 6 },
  strength: { minHeight: space.touch, flexDirection: 'row', alignItems: 'center', columnGap: space.md, justifyContent: 'space-between' },
  strengthLine: { borderTopWidth: 1, borderTopColor: colors.line },
  name: { flex: 1, minWidth: 0 },
  delta: { width: 64, textAlign: 'right' },
});
