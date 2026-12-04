import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useMedical } from '@/data';
import { addDays, shortDateNl, sinceNl, timeHM } from '@/domain/dates';
import { HIGH_DIASTOLIC, HIGH_SYSTOLIC, isHigh, plausiblePressure, plausiblePulse, recentAverage, weeklyPressure } from '@/domain/pressure';
import type { Arm, Pressure } from '@/domain/types';
import { space } from '@/theme/tokens';
import { BigNumber, Button, Chip, Cond, Field, LineChart, Tap, Txt, useContentWidth, useFreshNow } from '@/ui';

import { parseWhole } from '../instellingen/numbers';
import { Legend } from './Legend';
import { overlayFor } from './overlay';
import { shared } from './styles';
import { parseTime, pressureText } from './text';

const DAYS = ['Vandaag', 'Gisteren'];
const ARMS: { arm: Arm; label: string }[] = [
  { arm: 'links', label: 'Links' },
  { arm: 'rechts', label: 'Rechts' },
];
const RECENT = 20;
const WEEK_MS = 7 * 86400000;

/** Tabblad Bloeddruk: het gemiddelde van de laatste week, het verloop per week, een meting invoeren en het logboek. */
export function Bloeddruk() {
  const pressures = useMedical((s) => s.pressures);
  const compounds = useMedical((s) => s.compounds);
  const labs = useMedical((s) => s.labs);
  const addPressure = useMedical((s) => s.addPressure);
  const removePressure = useMedical((s) => s.removePressure);
  const width = useContentWidth();
  const now = useFreshNow();

  const [systolic, setSystolic] = useState('');
  const [diastolic, setDiastolic] = useState('');
  const [pulse, setPulse] = useState('');
  const [arm, setArm] = useState<Arm | null>(() => pressures[pressures.length - 1]?.arm ?? null);
  const [daysAgo, setDaysAgo] = useState(0);
  // Leeg: het tijdstip van opslaan.
  const [time, setTime] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const recent = recentAverage(pressures, now);
  const weeks = weeklyPressure(pressures);
  const times = weeks.map((w) => w.weekStart.getTime());
  // Het laatste punt staat voor een hele week, dus het venster loopt tot het eind van die week.
  const overlay = weeks.length > 1 ? overlayFor(compounds, labs, times[0], times[times.length - 1] + WEEK_MS) : null;
  const log = [...pressures].reverse().slice(0, RECENT);

  const edit = (set: (v: string) => void) => (v: string) => {
    setError(null);
    set(v);
  };

  const save = () => {
    const sys = parseWhole(systolic);
    const dia = parseWhole(diastolic);
    if (sys === null || dia === null || !plausiblePressure(sys, dia)) {
      return setError('Vul de bovendruk en de onderdruk in, bijvoorbeeld 128 en 82');
    }
    const beat = pulse.trim() === '' ? undefined : parseWhole(pulse);
    if (beat === null || (beat !== undefined && !plausiblePulse(beat))) return setError('Vul de hartslag in als heel getal, of laat het veld leeg');
    const typed = time.trim() === '' ? undefined : parseTime(time);
    if (typed === null) return setError('Vul de tijd in als uu:mm, bijvoorbeeld 08:15');
    const base = daysAgo === 0 ? new Date() : addDays(new Date(), -daysAgo);
    const at = new Date();
    at.setFullYear(base.getFullYear(), base.getMonth(), base.getDate());
    if (typed) at.setHours(typed.hours, typed.minutes, 0, 0);
    if (at.getTime() > Date.now()) return setError('Dat tijdstip ligt in de toekomst');
    addPressure({
      at: at.toISOString(),
      systolic: sys,
      diastolic: dia,
      ...(beat !== undefined ? { pulse: beat } : {}),
      ...(arm ? { arm } : {}),
    });
    setSystolic('');
    setDiastolic('');
    setPulse('');
    setTime('');
    setDaysAgo(0);
    setError(null);
  };

  return (
    <>
      {recent ? (
        <View style={styles.summary}>
          <BigNumber value={pressureText(recent)} unit="mmHg" size={80} />
          <Txt size={16} style={isHigh(recent) ? shared.alert : null}>
            {`Gemiddeld over 7 dagen, ${recent.count} ${recent.count === 1 ? 'meting' : 'metingen'}${recent.pulse !== null ? `, hartslag ${recent.pulse}` : ''}`}
          </Txt>
        </View>
      ) : (
        <Txt muted size={15} style={styles.intro}>
          {pressures.length === 0
            ? 'Meet op een vast moment en vul hier in wat je meter aangeeft.'
            : 'Geen meting in de laatste 7 dagen.'}
        </Txt>
      )}

      {weeks.length > 1 ? (
        <View style={shared.chart}>
          <LineChart
            width={width}
            height={130}
            values={weeks.map((w) => w.systolic)}
            second={weeks.map((w) => w.diastolic)}
            alerts={weeks.map((w) => isHigh(w))}
            times={times}
            bands={overlay?.bands}
            marks={overlay?.marks}
            label={`Weekgemiddelde van de bloeddruk, van ${pressureText(weeks[0])} naar ${pressureText(weeks[weeks.length - 1])}`}
          />
          <View style={shared.axis}>
            <Txt muted size={12}>{`week van ${shortDateNl(weeks[0].weekStart)}`}</Txt>
            <Txt muted size={12}>{`week van ${shortDateNl(weeks[weeks.length - 1].weekStart)}`}</Txt>
          </View>
          {overlay ? <Legend overlay={overlay} /> : null}
          <Txt muted size={14} style={styles.chartNote}>
            {`Weekgemiddelde: bovendruk licht, onderdruk grijs. Een rode stip is een week op of boven ${HIGH_SYSTOLIC}/${HIGH_DIASTOLIC}.`}
          </Txt>
        </View>
      ) : null}

      <View style={shared.form}>
        <View style={shared.pair}>
          <View style={shared.half}>
            <Field label="Bovendruk" value={systolic} onChange={edit(setSystolic)} keyboard="number-pad" />
          </View>
          <View style={shared.half}>
            <Field label="Onderdruk" value={diastolic} onChange={edit(setDiastolic)} keyboard="number-pad" />
          </View>
        </View>
        <View style={shared.pair}>
          <View style={shared.half}>
            <Field label="Hartslag (mag leeg)" value={pulse} onChange={edit(setPulse)} keyboard="number-pad" />
          </View>
          <View style={shared.half}>
            <Field label="Tijd" value={time} onChange={edit(setTime)} keyboard="numbers-and-punctuation" placeholder={`nu, ${timeHM(now)}`} />
          </View>
        </View>
        <View style={shared.chips} accessibilityRole="radiogroup" accessibilityLabel="Dag">
          {DAYS.map((label, i) => (
            <Chip key={label} label={label} selected={daysAgo === i} onPress={() => setDaysAgo(i)} />
          ))}
        </View>
        <View style={shared.chips} accessibilityRole="radiogroup" accessibilityLabel="Arm">
          {ARMS.map((a) => (
            <Chip key={a.arm} label={`Arm ${a.label.toLowerCase()}`} selected={arm === a.arm} onPress={() => setArm(arm === a.arm ? null : a.arm)} />
          ))}
        </View>
        {error ? (
          <Txt size={15} style={shared.error} accessibilityRole="alert">
            {error}
          </Txt>
        ) : null}
        <Button title="Meting opslaan" onPress={save} />
      </View>

      {log.length > 0 ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Logboek
          </Txt>
          {log.map((p) => (
            <Entry
              key={p.id}
              pressure={p}
              now={now}
              open={openId === p.id}
              onToggle={() => setOpenId(openId === p.id ? null : p.id)}
              onRemove={() => removePressure(p.id)}
            />
          ))}
        </View>
      ) : null}
    </>
  );
}

function Entry({
  pressure,
  now,
  open,
  onToggle,
  onRemove,
}: {
  pressure: Pressure;
  now: Date;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const high = isHigh(pressure);
  const detail = [
    ...(pressure.pulse !== undefined ? [`hartslag ${pressure.pulse}`] : []),
    ...(pressure.arm ? [`arm ${pressure.arm}`] : []),
  ].join(', ');
  return (
    <View style={shared.entry}>
      <Tap
        onPress={onToggle}
        accessibilityLabel={`${pressure.systolic} over ${pressure.diastolic}, ${sinceNl(new Date(pressure.at), now)}`}
        accessibilityState={{ expanded: open }}
        style={shared.entryRow}
      >
        <View style={shared.entryText}>
          <Txt numberOfLines={1}>{sinceNl(new Date(pressure.at), now)}</Txt>
          {detail ? (
            <Txt muted size={14} numberOfLines={1}>
              {detail}
            </Txt>
          ) : null}
        </View>
        <Cond size={24} weight={600} style={high ? shared.alert : null}>
          {pressureText(pressure)}
        </Cond>
      </Tap>
      {open ? (
        <View style={shared.detail}>
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { paddingTop: space.lg, rowGap: space.xs },
  intro: { paddingTop: space.lg, lineHeight: 22 },
  chartNote: { paddingTop: space.sm, lineHeight: 20 },
});
