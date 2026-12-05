import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useBody, useSettings } from '@/data';
import { bodyKg, decimal, nl } from '@/domain/format';
import { isArtifact } from '@/platform/target';
import { colors, radius, space } from '@/theme/tokens';
import { Button, Row, Tap, Txt } from '@/ui';

import { latestEntry } from '../lichaam/body';
import { NumberRow } from '../instellingen/NumberRow';
import {
  commitWith, GOAL_WEIGHT_ERROR, parseGoalWeight, parseTrainingsPerWeek, PER_WEEK_ERROR,
} from '../instellingen/numbers';
import { CheckIcon } from './CheckIcon';
import { enterApp } from './flow';
import { goalProposal, GOAL_LABELS } from './goal';
import { StartFrame } from './StartFrame';

/** B-Start: stap 2 van 4. Een doel kiezen met een voorstel voor kcal en eiwit, doelgewicht en trainingen per week. */
export function Doel() {
  const settings = useSettings((s) => s.settings);
  const update = useSettings((s) => s.update);
  const latest = useBody((s) => latestEntry(s.weights));
  const proposal = goalProposal(settings.goalType);

  const choose = (type: (typeof GOAL_LABELS)[number]['type']) => {
    const p = goalProposal(type);
    update({ goalType: type, goalKcal: p.kcal, goalProteinG: p.proteinG, goalCarbsG: p.carbsG, goalFatG: p.fatG });
  };

  const next = () => {
    update({
      goalKcal: proposal.kcal, goalProteinG: proposal.proteinG, goalCarbsG: proposal.carbsG, goalFatG: proposal.fatG,
    });
    // Het artifact heeft geen Apple Health en geen weegschaal: na het doel meteen naar Vandaag.
    if (isArtifact()) {
      update({ onboarded: true });
      enterApp();
      return;
    }
    router.push('/start/health');
  };

  return (
    <StartFrame
      step={2}
      title="Wat wil je bereiken?"
      titleSize={60}
      footer={<Button title="Verder" onPress={next} />}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel="Doel" style={styles.options}>
        {GOAL_LABELS.map(({ type, label }) => {
          const selected = settings.goalType === type;
          return (
            <Tap
              key={type}
              onPress={() => choose(type)}
              accessibilityRole="radio"
              accessibilityState={{ selected, checked: selected }}
              style={[styles.option, selected ? styles.optionOn : styles.optionOff]}
            >
              <Txt weight={selected ? 600 : 500}>{label}</Txt>
              {selected ? <CheckIcon /> : null}
            </Tap>
          );
        })}
      </View>

      <View style={styles.rows}>
        <Row label="Gewicht nu" value={latest ? `${bodyKg(latest.weightKg)} kg` : 'Nog niet gemeten'} muted />
        <NumberRow
          mutedLabel
          label="Doelgewicht"
          value={settings.goalWeightKg === null ? '' : decimal(settings.goalWeightKg, 1)}
          placeholder="Geen doel"
          unit="kg"
          error={GOAL_WEIGHT_ERROR}
          onCommit={commitWith(parseGoalWeight, (goalWeightKg) => update({ goalWeightKg }))}
        />
        <NumberRow
          mutedLabel
          label="Trainingen per week"
          value={String(settings.workoutsPerWeek)}
          inputMode="numeric"
          error={PER_WEEK_ERROR}
          onCommit={commitWith(parseTrainingsPerWeek, (workoutsPerWeek) => update({ workoutsPerWeek }))}
        />
      </View>

      <View style={styles.note}>
        <Txt muted size={15} style={styles.noteLine}>{`Voorstel: ${nl(proposal.kcal)} kcal en ${proposal.proteinG} g eiwit per dag.`}</Txt>
        <Txt muted size={15} style={styles.noteLine}>Dat pas je later aan in Instellingen.</Txt>
      </View>
    </StartFrame>
  );
}

const styles = StyleSheet.create({
  options: { paddingTop: 18, rowGap: 10 },
  option: {
    minHeight: 60,
    paddingLeft: space.lg,
    paddingRight: 14,
    borderWidth: 2,
    borderRadius: radius.button,
    backgroundColor: colors.raised,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
  },
  optionOn: { borderColor: colors.text },
  optionOff: { borderColor: colors.raised },
  rows: { paddingTop: 14 },
  note: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md },
  noteLine: { lineHeight: 21 },
});
