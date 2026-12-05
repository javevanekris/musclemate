import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useSettings, useSleep } from '@/data';
import { addDays, timeHM, weekdayLongNl } from '@/domain/dates';
import { hm } from '@/domain/format';
import { averageMinutes } from '@/domain/sleep';
import { artifactText, isArtifact } from '@/platform/target';
import { colors, space } from '@/theme/tokens';
import { BarChart, BigNumber, Button, EmptyState, Row, Screen, Tap, Txt, useContentWidth, useFreshNow } from '@/ui';

import { syncHealth } from '../start/healthSync';
import { NightTimeline } from './NightTimeline';
import { SleepForm } from './SleepForm';
import { bedLabel, dayBars, dayOf, hoursText, nightsIn } from './stats';
import { HEALTH, PHONE } from '@/platform/names';

/** B-Slaap: de laatste nacht, de tijd in bed op een tijdlijn en de laatste zeven nachten. */
export function Nacht() {
  const nights = useSleep((s) => s.nights);
  const settings = useSettings((s) => s.settings);
  const width = useContentWidth();
  const [adding, setAdding] = useState(false);
  const healthOn = settings.healthEnabled;

  // Bij het openen van Slaap de nachten van Apple Health bijwerken (de poort doet dat ook bij het opstarten).
  useEffect(() => {
    if (healthOn) syncHealth().catch(() => undefined);
  }, [healthOn]);

  const now = useFreshNow();
  const last = nights.length ? nights[nights.length - 1] : null;
  const form = adding ? <SleepForm onDone={() => setAdding(false)} /> : null;

  if (!last) {
    return (
      <Screen tabBar scroll>
        <View style={styles.top} />
        {form ?? (
          <EmptyState
            title="Nog geen slaap"
            hint={
              isArtifact()
                ? artifactText('sleepHint')
                : `Zet ${HEALTH} aan in Instellingen, of voer een nacht met de hand in. Zonder horloge meet de ${PHONE} alleen je tijd in bed.`
            }
            action={{ title: 'Handmatig invoeren', onPress: () => setAdding(true) }}
          />
        )}
      </Screen>
    );
  }

  const wakeDay = dayOf(last.date);
  const bedDay = addDays(wakeDay, -1);
  const bedText = timeHM(new Date(last.bedAt));
  const wakeText = timeHM(new Date(last.wakeAt));
  const week = dayBars(nights, now);
  const weekNights = nightsIn(nights, now, 7);
  const weekAverage = weekNights.length ? averageMinutes(weekNights) : null;
  const goalText = hoursText(settings.goalSleepMin);

  return (
    <Screen tabBar scroll>
      <View style={styles.top}>
        <Txt muted size={16} weight={500}>
          {`Nacht van ${weekdayLongNl(bedDay)} op ${weekdayLongNl(wakeDay)}`}
        </Txt>
        <Tap href="/slaap/trend" style={styles.link}>
          <Txt size={16} weight={500} style={styles.underline}>
            4 weken
          </Txt>
        </Tap>
      </View>

      <View style={styles.hero}>
        <BigNumber value={hm(last.minutes)} unit="uur geslapen" size={120} />
        <Txt muted size={16}>
          {`In bed van ${bedText} tot ${wakeText}, doel ${goalText} uur`}
        </Txt>
      </View>

      <View style={styles.timeline}>
        <NightTimeline bedAt={last.bedAt} wakeAt={last.wakeAt} bedText={bedText} wakeText={wakeText} width={width} />
      </View>

      <View style={styles.week}>
        <View style={styles.weekHead}>
          <Txt muted size={16}>
            Laatste 7 nachten
          </Txt>
          {weekAverage !== null ? <Txt size={16}>{`Gemiddeld ${hm(weekAverage)}`}</Txt> : null}
        </View>
        <BarChart
          width={width}
          height={120}
          goal={settings.goalSleepMin > 0 ? settings.goalSleepMin : undefined}
          highlightColor={colors.sleep}
          label={`Slaap per nacht van de laatste zeven dagen. Doel ${goalText} uur.`}
          bars={week}
        />
      </View>

      <View style={styles.rows}>
        <Row label="Bedtijd, doel" value={settings.bedtimeGoal} muted />
        <Row label={bedLabel(last.bedAt, now)} value={bedText} muted />
        <Row label="Bron" value={last.source === 'health' ? (HEALTH === 'Apple Health' ? 'Apple Health, tijd in bed' : HEALTH) : 'Handmatig ingevoerd'} muted />
        {last.source === 'health' ? (
          <Txt muted size={14} style={styles.note}>
            Zonder horloge meet de {PHONE} alleen je tijd in bed, geen slaapfases.
          </Txt>
        ) : null}
      </View>

      {form ?? (
        <View style={styles.action}>
          <Button title="Handmatig invoeren" variant="secondary" onPress={() => setAdding(true)} />
        </View>
      )}
    </Screen>
  );
}

function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.sm, minHeight: space.touch },
  link: { height: space.touch, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  hero: { paddingTop: 6, rowGap: 4 },
  timeline: { paddingTop: space.lg },
  week: { paddingTop: 14, rowGap: 6 },
  weekHead: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    paddingTop: space.md,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  rows: { paddingTop: 10 },
  note: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md, lineHeight: 20 },
  action: { paddingTop: space.lg },
});
