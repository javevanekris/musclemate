import { Redirect } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors, space } from '@/theme/tokens';
import {
  BarChart,
  Barbell,
  BigNumber,
  Button,
  Chip,
  Cond,
  EmptyState,
  Header,
  LineChart,
  PlateChip,
  ProgressBar,
  Row,
  Screen,
  Segments,
  Stepper,
  TabIcon,
  Txt,
  type TabName,
} from '@/ui';

const tabNames: TabName[] = ['vandaag', 'training', 'voeding', 'slaap', 'gewicht', 'progressie'];
const plates = [25, 20, 15, 10, 5, 2.5, 1.25];
const chartWidth = 366;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt muted size={15}>
        {title}
      </Txt>
      {children}
    </View>
  );
}

/** Galerij van alle bouwstenen, alleen in ontwikkeling. */
export default function UiGalleryRoute() {
  const [kg, setKg] = useState(70);
  const [period, setPeriod] = useState('12 weken');

  if (!__DEV__) return <Redirect href="/" />;

  return (
    <Screen scroll>
      <Header back={{ label: 'Vandaag', href: '/' }} title="Bouwstenen" />

      <Section title="Txt en Cond">
        <Txt>Lopende tekst, 17 pt</Txt>
        <Txt muted size={15}>
          Gedempte tekst, 15 pt
        </Txt>
        <Cond size={64}>Progressie</Cond>
      </Section>

      <Section title="BigNumber">
        <BigNumber value="760" unit="kcal over" size={120} />
      </Section>

      <Section title="ProgressBar">
        <ProgressBar value={0.68} />
        <ProgressBar value={0.9} color={colors.sleep} />
      </Section>

      <Section title="Row">
        <View>
          <Row label="Stang" value="20 kg" />
          <Row label="Tempo" value="0,3 kg per week" muted />
          <Row label="Instellingen" value="Openen" href="/instellingen" />
        </View>
      </Section>

      <Section title="Button">
        <Button title="Start training" onPress={() => undefined} />
        <Button title="Overslaan" variant="secondary" onPress={() => undefined} />
        <Button title="Training nu afronden" variant="text" onPress={() => undefined} />
        <Button title="Niet beschikbaar" disabled />
      </Section>

      <Section title="Chip">
        <View style={styles.wrap}>
          {['4 weken', '12 weken', 'Jaar'].map((label) => (
            <Chip key={label} label={label} selected={period === label} onPress={() => setPeriod(label)} />
          ))}
        </View>
      </Section>

      <Section title="Stepper">
        <Stepper
          label="Gewicht"
          value={`${String(kg).replace('.', ',')} kg`}
          minusLabel="−2,5"
          plusLabel="+2,5"
          onMinus={() => setKg((v) => Math.max(0, v - 2.5))}
          onPlus={() => setKg((v) => v + 2.5)}
        />
      </Section>

      <Section title="Segments">
        <Segments total={4} done={1} />
      </Section>

      <Section title="Barbell">
        <Barbell perSide={[25]} width={chartWidth} height={110} />
        <Barbell perSide={[25, 15, 1.25]} width={chartWidth} height={140} />
      </Section>

      <Section title="PlateChip">
        <View style={styles.wrap}>
          {plates.map((p) => (
            <PlateChip key={p} kg={p} />
          ))}
        </View>
      </Section>

      <Section title="LineChart">
        <LineChart
          values={[86.1, 85.8, 85.5, 85.2, 84.9, 84.6, 84.3, 84, 83.6, 83.2, 82.9, 82.4]}
          width={chartWidth}
          height={80}
        />
        <LineChart
          values={[86.1, 85.6, 85.1, 84.6, 84.1, 83.6, 83.1, 82.4]}
          width={chartWidth}
          height={170}
          goal={80}
          forecastTo={80}
        />
      </Section>

      <Section title="BarChart">
        <BarChart
          bars={[
            { label: 'ma', value: 2310 },
            { label: 'di', value: 2480 },
            { label: 'wo', value: 2250 },
            { label: 'do', value: 1640, highlight: true },
            { label: 'vr', value: null },
            { label: 'za', value: null },
            { label: 'zo', value: null },
          ]}
          width={chartWidth}
          height={150}
          goal={2400}
        />
        <BarChart
          bars={[
            { label: 'week 46', value: 425 },
            { label: 'week 47', value: 438 },
            { label: 'week 48', value: 460 },
            { label: 'week 49', value: 453, highlight: true },
          ]}
          width={chartWidth}
          height={150}
          goal={480}
          highlightColor={colors.sleep}
        />
      </Section>

      <Section title="TabIcon">
        <View style={styles.wrap}>
          {tabNames.map((name) => (
            <TabIcon key={name} name={name} color={colors.text} />
          ))}
        </View>
      </Section>

      <Section title="EmptyState">
        <EmptyState
          title="Nog geen metingen"
          hint="Weeg je met de weegschaal of voer je gewicht zelf in."
          action={{ title: 'Handmatig invoeren', onPress: () => undefined }}
        />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { paddingTop: space.xl, rowGap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
