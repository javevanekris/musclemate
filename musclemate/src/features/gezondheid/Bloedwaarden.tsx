import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useMedical } from '@/data';
import { dateNl, dayNl, parseDateNl, toISODate } from '@/domain/dates';
import { decimal } from '@/domain/format';
import { markerSummaries, outOfRange, outOfRangeCount, type MarkerSummary } from '@/domain/labs';
import type { LabDraw, PlannedDraw } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Cond, Field, Tap, Txt, useFreshNow } from '@/ui';

import { shared } from './styles';
import { STATE_TEXT, whenText } from './text';

const DATE_ERROR = 'Vul de datum in als dag-maand-jaar, bijvoorbeeld 3-12-2026';

/** Tabblad Bloedwaarden: geplande afnames, de laatste uitslag per waarde en de afnames zelf. */
export function Bloedwaarden() {
  const labs = useMedical((s) => s.labs);
  const planned = useMedical((s) => s.planned);
  const savePlanned = useMedical((s) => s.savePlanned);
  const removePlanned = useMedical((s) => s.removePlanned);
  const now = useFreshNow();
  const today = toISODate(now);

  const [planning, setPlanning] = useState(false);
  const [date, setDate] = useState('');
  const [label, setLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const summaries = markerSummaries(labs);
  const draws = [...labs].reverse();

  const plan = () => {
    const iso = parseDateNl(date);
    if (iso === null) return setError(DATE_ERROR);
    savePlanned({ id: newId(), date: iso, label: label.trim() || 'Bloedafname' });
    setDate('');
    setLabel('');
    setError(null);
    setPlanning(false);
  };

  return (
    <>
      <View style={shared.form}>
        <Button title="Afname toevoegen" href="/gezondheid/afname" />
      </View>

      {labs.length === 0 ? (
        <Txt muted size={15} style={styles.intro}>
          Vul je uitslag in met het bereik dat op die uitslag staat. Labs verschillen, dus de app gebruikt geen vaste normen.
        </Txt>
      ) : null}

      <View style={shared.section}>
        <View style={shared.sectionHead}>
          <Txt muted size={15} accessibilityRole="header">
            Gepland
          </Txt>
          <Tap
            onPress={() => {
              setPlanning((p) => !p);
              setError(null);
            }}
            style={shared.link}
          >
            <Txt size={15} weight={500} style={shared.underline}>
              {planning ? 'Sluiten' : 'Afname plannen'}
            </Txt>
          </Tap>
        </View>
        {planning ? (
          <View style={styles.planForm}>
            <Field
              label="Datum"
              value={date}
              onChange={(t) => {
                setDate(t);
                setError(null);
              }}
              keyboard="numbers-and-punctuation"
              placeholder={dateNl(today)}
            />
            <Field label="Waarvoor (mag leeg)" value={label} onChange={setLabel} keyboard="default" placeholder="Bijvoorbeeld Nulmeting" />
            {error ? (
              <Txt size={15} style={shared.error} accessibilityRole="alert">
                {error}
              </Txt>
            ) : null}
            <Button title="Plan afname" variant="secondary" onPress={plan} />
          </View>
        ) : null}
        {planned.map((p) => (
          <PlannedRow
            key={p.id}
            item={p}
            today={today}
            now={now}
            open={openId === p.id}
            onToggle={() => setOpenId(openId === p.id ? null : p.id)}
            onRemove={() => removePlanned(p.id)}
          />
        ))}
        {planned.length === 0 && !planning ? (
          <Txt muted size={15}>
            Niets gepland. Bij Kuur kun je de afnames rond een kuur in één keer laten plannen.
          </Txt>
        ) : null}
      </View>

      {summaries.length > 0 ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Laatste uitslag per waarde
          </Txt>
          {summaries.map((m) => (
            <MarkerRow key={m.key} marker={m} now={now} />
          ))}
        </View>
      ) : null}

      {draws.length > 0 ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Afnames
          </Txt>
          {draws.map((d) => (
            <DrawRow key={d.id} draw={d} now={now} />
          ))}
        </View>
      ) : null}
    </>
  );
}

function PlannedRow({
  item,
  today,
  now,
  open,
  onToggle,
  onRemove,
}: {
  item: PlannedDraw;
  today: string;
  now: Date;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const late = item.date < today;
  return (
    <View style={shared.entry}>
      <Tap onPress={onToggle} accessibilityState={{ expanded: open }} style={shared.entryRow}>
        <View style={shared.entryText}>
          <Txt numberOfLines={1}>{item.label}</Txt>
          <Txt muted size={14} numberOfLines={1}>
            {dayNl(item.date, now)}
          </Txt>
        </View>
        <Txt size={15} muted={!late} style={late ? shared.alert : null}>
          {late ? 'verlopen' : whenText(item.date, today)}
        </Txt>
      </Tap>
      {open ? (
        <View style={[shared.detail, shared.actions]}>
          <Button title="Uitslag invullen" variant="text" href={`/gezondheid/afname?gepland=${item.id}`} />
          <Button title="Verwijderen" variant="text" onPress={onRemove} />
        </View>
      ) : null}
    </View>
  );
}

function MarkerRow({ marker, now }: { marker: MarkerSummary; now: Date }) {
  const { latest } = marker;
  const out = outOfRange(latest.value);
  const when = dayNl(latest.date, now);
  return (
    <View style={shared.entry}>
      <Tap
        href={`/gezondheid/waarde?key=${encodeURIComponent(marker.key)}`}
        accessibilityLabel={`${marker.name}, ${decimal(latest.value.value)} ${latest.value.unit}, ${STATE_TEXT[latest.state]}`}
        style={shared.entryRow}
      >
        <View style={shared.entryText}>
          <Txt numberOfLines={1}>{marker.name}</Txt>
          <Txt muted={!out} size={14} numberOfLines={1} style={out ? shared.alert : null}>
            {out ? `${when}, ${STATE_TEXT[latest.state]}` : when}
          </Txt>
        </View>
        {out ? <View style={styles.dot} /> : null}
        <Cond size={24} weight={600}>
          {decimal(latest.value.value)}
        </Cond>
        <Txt muted size={14} style={styles.unit} numberOfLines={1}>
          {latest.value.unit}
        </Txt>
      </Tap>
    </View>
  );
}

function DrawRow({ draw, now }: { draw: LabDraw; now: Date }) {
  const out = outOfRangeCount(draw);
  const count = `${draw.values.length} ${draw.values.length === 1 ? 'waarde' : 'waarden'}`;
  return (
    <View style={shared.entry}>
      <Tap href={`/gezondheid/afname?id=${draw.id}`} style={shared.entryRow}>
        <View style={shared.entryText}>
          <Txt numberOfLines={1}>{dayNl(draw.date, now)}</Txt>
          {draw.lab ? (
            <Txt muted size={14} numberOfLines={1}>
              {draw.lab}
            </Txt>
          ) : null}
        </View>
        <Txt muted size={15}>
          {out > 0 ? `${count}, ${out} buiten bereik` : count}
        </Txt>
      </Tap>
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { paddingTop: space.md, lineHeight: 22 },
  planForm: { rowGap: space.md, paddingBottom: space.md },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.alert },
  unit: { minWidth: 56 },
});
