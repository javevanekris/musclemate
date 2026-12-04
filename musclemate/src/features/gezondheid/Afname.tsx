import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useMedical } from '@/data';
import { dateNl, parseDateNl, toISODate } from '@/domain/dates';
import { decimal, parseDecimal } from '@/domain/format';
import { customKey, markerSeries, MARKERS } from '@/domain/labs';
import type { LabDraw, LabValue } from '@/domain/types';
import { space } from '@/theme/tokens';
import { Button, Cond, Field, Header, Screen, Tap, Txt, useOnce } from '@/ui';

import { KeyboardView } from '../voeding/KeyboardView';
import { shared } from './styles';
import { rangeText } from './text';

type Draft = { name: string; value: string; unit: string; low: string; high: string };

const text = (n: number | undefined) => (n === undefined ? '' : decimal(n));
const fromValue = (v: LabValue): Draft => ({ name: v.name, value: decimal(v.value), unit: v.unit, low: text(v.low), high: text(v.high) });

/** Leest één ingevulde waarde; een tekst als uitkomst is de foutmelding. */
function readValue(key: string, d: Draft): LabValue | string {
  const value = parseDecimal(d.value);
  if (value === null || value < 0) return `${d.name}: vul de waarde in als getal`;
  const low = d.low.trim() === '' ? undefined : parseDecimal(d.low);
  const high = d.high.trim() === '' ? undefined : parseDecimal(d.high);
  if (low === null || high === null) return `${d.name}: vul het bereik in als getallen, of laat het leeg`;
  if (low !== undefined && high !== undefined && low >= high) return `${d.name}: het bereik loopt van laag naar hoog`;
  return {
    key,
    name: d.name,
    value,
    unit: d.unit.trim(),
    ...(low !== undefined ? { low } : {}),
    ...(high !== undefined ? { high } : {}),
  };
}

/**
 * Een bloedafname invullen of aanpassen: datum, lab en per waarde het getal, de eenheid en het bereik van je eigen
 * uitslag. Eenheid en bereik staan al klaar zoals je ze de vorige keer invulde.
 */
export function Afname() {
  const { id, gepland } = useLocalSearchParams<{ id?: string; gepland?: string }>();
  const labs = useMedical((s) => s.labs);
  const saveLab = useMedical((s) => s.saveLab);
  const removeLab = useMedical((s) => s.removeLab);
  const removePlanned = useMedical((s) => s.removePlanned);
  const once = useOnce();
  const existing = labs.find((d) => d.id === id);
  const others = labs.filter((d) => d.id !== id);

  const [date, setDate] = useState(() => dateNl(existing?.date ?? toISODate(new Date())));
  const [lab, setLab] = useState(() => existing?.lab ?? others[others.length - 1]?.lab ?? '');
  const [drafts, setDrafts] = useState<Record<string, Draft>>(() =>
    Object.fromEntries((existing?.values ?? []).map((v) => [v.key, fromValue(v)])),
  );
  const [openKey, setOpenKey] = useState<string | null>(existing ? null : MARKERS[0].key);
  const [custom, setCustom] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  // De vaste lijst, gevolgd door wat je zelf toevoegde.
  const rows = [
    ...MARKERS.map((m) => ({ key: m.key, name: m.name, unit: m.unit })),
    ...Object.entries(drafts)
      .filter(([key]) => !MARKERS.some((m) => m.key === key))
      .map(([key, d]) => ({ key, name: d.name, unit: d.unit })),
  ];

  // Wat er in een rij staat: de invoer van nu, of anders eenheid en bereik van de vorige uitslag.
  const draftFor = (key: string, name: string, unit: string): Draft => {
    if (drafts[key]) return drafts[key];
    const series = markerSeries(others, key);
    const previous = series[series.length - 1]?.value;
    return { name, value: '', unit: previous?.unit ?? unit, low: text(previous?.low), high: text(previous?.high) };
  };

  const change = (key: string, draft: Draft, patch: Partial<Draft>) => {
    setError(null);
    setDrafts((all) => ({ ...all, [key]: { ...draft, ...patch } }));
  };

  const addCustom = () => {
    const name = custom.trim();
    if (!name) return;
    const key = customKey(name);
    if (rows.some((r) => r.key === key)) return setError(`${name} staat al in de lijst`);
    setDrafts((all) => ({ ...all, [key]: { name, value: '', unit: '', low: '', high: '' } }));
    setOpenKey(key);
    setCustom('');
    setError(null);
  };

  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/gezondheid');
  };

  const save = () => {
    const iso = parseDateNl(date);
    if (iso === null) return setError('Vul de datum in als dag-maand-jaar, bijvoorbeeld 3-12-2026');
    if (iso > toISODate(new Date())) return setError('Die datum ligt in de toekomst');
    const values: LabValue[] = [];
    for (const row of rows) {
      const draft = drafts[row.key];
      if (!draft || draft.value.trim() === '') continue;
      const result = readValue(row.key, draft);
      if (typeof result === 'string') {
        setOpenKey(row.key);
        return setError(result);
      }
      values.push(result);
    }
    if (values.length === 0) return setError('Vul minstens één waarde in');
    once(() => {
      const draw: LabDraw = { id: existing?.id ?? newId(), date: iso, ...(lab.trim() ? { lab: lab.trim() } : {}), values };
      saveLab(draw);
      if (gepland) removePlanned(gepland);
      leave();
    });
  };

  return (
    <KeyboardView>
      <Screen tabBar scroll>
        <Header back={{ label: 'Gezondheid', href: '/gezondheid' }} />
        <View style={styles.title}>
          <Cond size={40} accessibilityRole="header">
            {existing ? 'Afname aanpassen' : 'Afname toevoegen'}
          </Cond>
        </View>

        <View style={shared.form}>
          <Field
            label="Datum"
            value={date}
            onChange={(t) => {
              setDate(t);
              setError(null);
            }}
            keyboard="numbers-and-punctuation"
          />
          <Field label="Lab (mag leeg)" value={lab} onChange={setLab} keyboard="default" />
        </View>

        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Waarden
          </Txt>
          {rows.map((row) => {
            const draft = draftFor(row.key, row.name, row.unit);
            const open = openKey === row.key;
            const filled = draft.value.trim() !== '';
            const low = parseDecimal(draft.low) ?? undefined;
            const high = parseDecimal(draft.high) ?? undefined;
            const range = rangeText({ low, high });
            return (
              <View key={row.key} style={shared.entry}>
                <Tap
                  onPress={() => setOpenKey(open ? null : row.key)}
                  accessibilityLabel={filled ? `${row.name}, ${draft.value} ${draft.unit}` : `${row.name}, niet ingevuld`}
                  accessibilityState={{ expanded: open }}
                  style={shared.entryRow}
                >
                  <View style={shared.entryText}>
                    <Txt numberOfLines={1}>{row.name}</Txt>
                    {filled && range ? (
                      <Txt muted size={14} numberOfLines={1}>
                        {`bereik ${range}`}
                      </Txt>
                    ) : null}
                  </View>
                  {filled ? (
                    <Cond size={24} weight={600}>
                      {draft.value}
                    </Cond>
                  ) : null}
                  <Txt muted size={14} style={styles.unit} numberOfLines={1}>
                    {draft.unit}
                  </Txt>
                </Tap>
                {open ? (
                  <View style={styles.fields}>
                    <View style={shared.pair}>
                      <View style={shared.half}>
                        <Field label="Waarde" value={draft.value} onChange={(t) => change(row.key, draft, { value: t })} />
                      </View>
                      <View style={shared.half}>
                        <Field label="Eenheid" value={draft.unit} onChange={(t) => change(row.key, draft, { unit: t })} keyboard="default" code />
                      </View>
                    </View>
                    <View style={shared.pair}>
                      <View style={shared.half}>
                        <Field label="Bereik van" value={draft.low} onChange={(t) => change(row.key, draft, { low: t })} placeholder="mag leeg" />
                      </View>
                      <View style={shared.half}>
                        <Field label="Bereik tot" value={draft.high} onChange={(t) => change(row.key, draft, { high: t })} placeholder="mag leeg" />
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={shared.form}>
          <Field label="Eigen waarde toevoegen" value={custom} onChange={setCustom} keyboard="default" placeholder="Bijvoorbeeld Vitamine D" />
          {custom.trim() ? <Button title="Voeg toe aan de lijst" variant="secondary" onPress={addCustom} /> : null}
          {error ? (
            <Txt size={15} style={shared.error} accessibilityRole="alert">
              {error}
            </Txt>
          ) : null}
          <Button title="Afname opslaan" onPress={save} />
          {existing ? (
            confirming ? (
              <View style={shared.actions}>
                <Button
                  title="Ja, verwijder deze afname"
                  variant="text"
                  onPress={() =>
                    once(() => {
                      removeLab(existing.id);
                      leave();
                    })
                  }
                />
                <Button title="Annuleren" variant="text" onPress={() => setConfirming(false)} />
              </View>
            ) : (
              <Button title="Afname verwijderen" variant="text" align="center" onPress={() => setConfirming(true)} />
            )
          ) : null}
        </View>
      </Screen>
    </KeyboardView>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  unit: { minWidth: 56 },
  fields: { rowGap: space.md, paddingBottom: space.lg },
});
