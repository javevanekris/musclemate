import { StyleSheet, View } from 'react-native';

import { useBody } from '@/data';
import { validFat } from '@/domain/bodycomp';
import { decimal, nl } from '@/domain/format';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, EmptyState, Header, Row, Screen, Txt } from '@/ui';

import { BodyFigure } from './BodyFigure';
import { latestEntry, measuredText } from './body';

/** B-Lichaam: alleen de waarden die de laatste meting echt heeft, met het lichaamsdeel-figuur als er segmenten zijn. */
export function Samenstelling() {
  const weights = useBody((s) => s.weights);
  const latest = latestEntry(weights);

  const header = (
    <Header
      back={{ label: 'Gewicht', href: '/gewicht' }}
      right={
        latest ? (
          <Txt muted size={15} style={styles.measured}>
            {measuredText(latest, new Date())}
          </Txt>
        ) : null
      }
    />
  );

  if (!latest) {
    return (
      <Screen scroll>
        {header}
        <EmptyState
          title="Nog geen meting"
          hint="Weeg je met de weegschaal om je lichaamssamenstelling te zien."
          action={{ title: 'Nu wegen', href: '/gewicht/wegen' }}
        />
      </Screen>
    );
  }

  const cells: { value: string; label: string }[] = [{ value: `${decimal(latest.weightKg, 1)} kg`, label: 'Gewicht' }];
  if (validFat(latest.fatPct)) cells.push({ value: `${nl(latest.fatPct, 1)}%`, label: 'Vet' });
  if (latest.muscleKg !== undefined) cells.push({ value: `${decimal(latest.muscleKg, 1)} kg`, label: 'Spiermassa' });
  if (latest.waterPct !== undefined) cells.push({ value: `${nl(latest.waterPct, 1)}%`, label: 'Lichaamswater' });
  if (latest.bmrKcal !== undefined) cells.push({ value: nl(latest.bmrKcal), label: 'kcal rustverbruik' });
  const hasComposition = cells.length > 1 || latest.boneKg !== undefined || !!latest.segments;

  return (
    <Screen scroll>
      {header}
      <Cond size={40} accessibilityRole="header" style={styles.title}>
        Lichaamssamenstelling
      </Cond>
      <View style={styles.grid}>
        {cells.map((c) => (
          <View key={c.label} style={styles.cell}>
            <Cond size={36}>{c.value}</Cond>
            <Txt muted size={14}>
              {c.label}
            </Txt>
          </View>
        ))}
      </View>

      {latest.segments ? (
        <View style={styles.figure}>
          <BodyFigure segments={latest.segments} />
        </View>
      ) : null}

      <Txt muted size={14} style={styles.note}>
        {hasComposition
          ? 'Schattingen op basis van bio-impedantie. Het verloop over weken zegt meer dan één meting.'
          : 'Deze meting heeft alleen een gewicht. Weeg je met de weegschaal en vul je lengte, geboortejaar en geslacht in bij Instellingen om ook vet en water te zien.'}
      </Txt>
      {latest.boneKg !== undefined ? <Row label="Botmassa" value={`${decimal(latest.boneKg, 1)} kg`} muted /> : null}

      <View style={styles.spacer} />
      <Button title="Bekijk het verloop" variant="secondary" href="/progressie/gewicht" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  measured: { paddingHorizontal: space.md },
  title: { paddingTop: 6 },
  grid: { paddingTop: 14, flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.md },
  cell: { width: '30%', flexGrow: 1, minWidth: 96 },
  figure: { marginTop: 14, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 10 },
  note: { paddingTop: 10, paddingBottom: space.md, lineHeight: 20 },
  spacer: { flex: 1, minHeight: space.lg },
});
