import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useMedical } from '@/data';
import { currentCycle, drawPlan, isActive, lastIntake, nextSite, phaseLabel, SITES } from '@/domain/cycle';
import { dayNl, sinceNl, toISODate } from '@/domain/dates';
import type { Compound, Intake } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Chip, Tap, Txt, useFreshNow } from '@/ui';

import { PHASE_COLOR } from './overlay';
import { shared } from './styles';

const RECENT = 20;

const periodText = (c: Compound, now: Date) =>
  c.end ? `${dayNl(c.start, now)} tot ${dayNl(c.end, now)}` : `vanaf ${dayNl(c.start, now)}`;

/**
 * Tabblad Kuur: de middelen die nu lopen met een knop om een inname te loggen, de rest van je middelen en het logboek.
 * Bij een injectie stelt de app de plek voor die het langst niet is gebruikt.
 */
export function Kuur() {
  const compounds = useMedical((s) => s.compounds);
  const intakes = useMedical((s) => s.intakes);
  const planned = useMedical((s) => s.planned);
  const addIntake = useMedical((s) => s.addIntake);
  const removeIntake = useMedical((s) => s.removeIntake);
  const savePlanned = useMedical((s) => s.savePlanned);
  const now = useFreshNow();
  const today = toISODate(now);

  // Het middel waarvoor je een plek kiest, met de gekozen plek.
  const [logging, setLogging] = useState<{ id: string; site: string } | null>(null);
  const [done, setDone] = useState<{ id: string; text: string } | null>(null);
  const [plannedNote, setPlannedNote] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const active = compounds.filter((c) => isActive(c, today));
  const other = compounds.filter((c) => !isActive(c, today)).sort((a, b) => b.start.localeCompare(a.start));
  const cycle = currentCycle(compounds);
  const log = [...intakes].reverse().slice(0, RECENT);
  const nameOf = (id: string) => compounds.find((c) => c.id === id)?.name ?? 'Verwijderd middel';

  const logIntake = (c: Compound, site?: string) => {
    const id = newId();
    addIntake({ id, at: new Date().toISOString(), compoundId: c.id, ...(site ? { site } : {}) });
    setLogging(null);
    setDone({ id, text: site ? `${c.name} gelogd, ${site.toLowerCase()}` : `${c.name} gelogd` });
  };

  const planDraws = () => {
    if (!cycle) return;
    const fresh = drawPlan(cycle).filter((p) => !planned.some((x) => x.date === p.date && x.label === p.label));
    fresh.forEach((p) => savePlanned({ id: newId(), ...p }));
    setPlannedNote(
      fresh.length === 0
        ? 'Deze afnames stonden al gepland.'
        : `${fresh.length} ${fresh.length === 1 ? 'afname' : 'afnames'} gepland. Je vindt ze bij Bloedwaarden en kunt de datums daar aanpassen.`,
    );
  };

  return (
    <>
      <View style={shared.form}>
        <Button title="Middel toevoegen" href="/gezondheid/middel" />
      </View>

      {compounds.length === 0 ? (
        <Txt muted size={15} style={styles.intro}>
          Zet hier je middelen met dosis, frequentie en fase. De app houdt bij wat je invult en geeft geen advies over doseringen.
        </Txt>
      ) : null}

      {active.length > 0 ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Loopt nu
          </Txt>
          {active.map((c) => {
            const last = lastIntake(intakes, c.id);
            const choosing = logging?.id === c.id;
            return (
              <View key={c.id} style={shared.entry}>
                <View style={shared.entryRow}>
                  <Tap href={`/gezondheid/middel?id=${c.id}`} accessibilityLabel={`${c.name} aanpassen`} style={[shared.entryText, styles.compound]}>
                    <View style={styles.nameRow}>
                      <View style={[styles.phase, { backgroundColor: PHASE_COLOR[c.phase] }]} />
                      <Txt numberOfLines={1} style={styles.shrink}>
                        {c.name}
                      </Txt>
                    </View>
                    <Txt muted size={14} numberOfLines={1}>
                      {[phaseLabel(c.phase), c.dose, c.frequency].filter(Boolean).join(', ')}
                    </Txt>
                    <Txt muted size={14} numberOfLines={1}>
                      {last ? `Laatst ${sinceNl(new Date(last.at), now)}${last.site ? `, ${last.site.toLowerCase()}` : ''}` : 'Nog niet gelogd'}
                    </Txt>
                  </Tap>
                  <Button
                    title={choosing ? 'Sluiten' : 'Log'}
                    variant="secondary"
                    onPress={() => {
                      setDone(null);
                      if (choosing) return setLogging(null);
                      if (c.injectable) return setLogging({ id: c.id, site: nextSite(intakes) });
                      logIntake(c);
                    }}
                  />
                </View>
                {choosing && logging ? (
                  <View style={styles.sites}>
                    <Txt muted size={14}>
                      {`Voorstel: ${nextSite(intakes).toLowerCase()}, die plek is het langst niet gebruikt.`}
                    </Txt>
                    <View style={shared.chips} accessibilityRole="radiogroup" accessibilityLabel="Injectieplek">
                      {SITES.map((site) => (
                        <Chip key={site} label={site} selected={logging.site === site} onPress={() => setLogging({ id: c.id, site })} />
                      ))}
                    </View>
                    <Button title="Log injectie" onPress={() => logIntake(c, logging.site)} />
                  </View>
                ) : null}
              </View>
            );
          })}
          {done ? (
            <View style={styles.done} accessibilityRole="alert">
              <Txt size={15} style={styles.shrink}>
                {done.text}
              </Txt>
              <Button
                title="Ongedaan maken"
                variant="text"
                onPress={() => {
                  removeIntake(done.id);
                  setDone(null);
                }}
              />
            </View>
          ) : null}
        </View>
      ) : null}

      {cycle ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Bloedafnames rond je kuur
          </Txt>
          <Txt size={15} style={shared.note}>
            {cycle.to
              ? 'Een nulmeting een week voor de start, een meting halverwege en één een week na afloop.'
              : 'Een nulmeting een week voor de start. Met een einddatum komen er een meting halverwege en één na afloop bij.'}
          </Txt>
          <View style={styles.planAction}>
            <Button title="Plan deze afnames" variant="secondary" onPress={planDraws} />
          </View>
          {plannedNote ? (
            <Txt muted size={15} style={shared.note} accessibilityRole="alert">
              {plannedNote}
            </Txt>
          ) : null}
        </View>
      ) : null}

      {other.length > 0 ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Eerder en later
          </Txt>
          {other.map((c) => (
            <View key={c.id} style={shared.entry}>
              <Tap href={`/gezondheid/middel?id=${c.id}`} accessibilityLabel={`${c.name} aanpassen`} style={shared.entryRow}>
                <View style={shared.entryText}>
                  <Txt numberOfLines={1}>{c.name}</Txt>
                  <Txt muted size={14} numberOfLines={1}>
                    {periodText(c, now)}
                  </Txt>
                </View>
                <Txt muted size={15}>
                  {phaseLabel(c.phase)}
                </Txt>
              </Tap>
            </View>
          ))}
        </View>
      ) : null}

      {log.length > 0 ? (
        <View style={shared.section}>
          <Txt muted size={15} accessibilityRole="header" style={shared.sectionTitle}>
            Logboek
          </Txt>
          {log.map((i) => (
            <IntakeRow
              key={i.id}
              intake={i}
              name={nameOf(i.compoundId)}
              now={now}
              open={openId === i.id}
              onToggle={() => setOpenId(openId === i.id ? null : i.id)}
              onRemove={() => {
                removeIntake(i.id);
                if (done?.id === i.id) setDone(null);
              }}
            />
          ))}
        </View>
      ) : null}
    </>
  );
}

function IntakeRow({
  intake,
  name,
  now,
  open,
  onToggle,
  onRemove,
}: {
  intake: Intake;
  name: string;
  now: Date;
  open: boolean;
  onToggle: () => void;
  onRemove: () => void;
}) {
  const when = sinceNl(new Date(intake.at), now);
  return (
    <View style={shared.entry}>
      <Tap
        onPress={onToggle}
        accessibilityLabel={`${name}, ${when}${intake.site ? `, ${intake.site.toLowerCase()}` : ''}`}
        accessibilityState={{ expanded: open }}
        style={shared.entryRow}
      >
        <View style={shared.entryText}>
          <Txt numberOfLines={1}>{name}</Txt>
          <Txt muted size={14} numberOfLines={1}>
            {when}
          </Txt>
        </View>
        {intake.site ? (
          <Txt muted size={15}>
            {intake.site}
          </Txt>
        ) : null}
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
  intro: { paddingTop: space.md, lineHeight: 22 },
  compound: { paddingVertical: space.md, rowGap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', columnGap: space.sm },
  phase: { width: 10, height: 10, borderRadius: 2 },
  shrink: { flexShrink: 1 },
  sites: { rowGap: space.md, paddingBottom: space.lg },
  done: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  planAction: { paddingTop: space.md, paddingBottom: space.sm, alignSelf: 'flex-start' },
});
