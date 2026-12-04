import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { newId, useNutrition } from '@/data';
import type { Supplement, SupplementMoment } from '@/domain/types';
import { colors, space } from '@/theme/tokens';
import { Button, Chip, Cond, EmptyState, Field, Header, Screen, Tap, Txt } from '@/ui';

import { KeyboardView } from './KeyboardView';
import { MOMENTS, sortSupplements, supplementDetail } from './supplements';

type Open = { supplement: Supplement; isNew: boolean } | null;

/**
 * B-Supplementen: je eigen lijst met supplementen. Een tik opent er een om aan te passen op de plek zelf;
 * Supplement toevoegen opent een lege. Er staat er steeds hooguit één open.
 */
export function Supplementen() {
  const supplements = useNutrition((s) => s.supplements);
  const [open, setOpen] = useState<Open>(null);
  const list = sortSupplements(supplements);
  const close = () => setOpen(null);

  const editor = (o: NonNullable<Open>) => (
    <Editor key={o.supplement.id} initial={o.supplement} isNew={o.isNew} onClose={close} />
  );

  return (
    <KeyboardView>
      <Screen scroll>
        <Header back={{ label: 'Voeding', href: '/voeding' }} />
        <View style={styles.title}>
          <Cond size={40} accessibilityRole="header">
            Supplementen
          </Cond>
        </View>

        {list.length === 0 && !open ? (
          <EmptyState
            title="Nog geen supplementen"
            hint="Voeg toe wat je neemt, zoals creatine of vitamine D. Op Voeding vink je ze per dag af. Ze tellen niet mee in je calorieën."
          />
        ) : null}

        <View style={styles.list}>
          {list.map((s) =>
            open && !open.isNew && open.supplement.id === s.id ? (
              editor(open)
            ) : (
              <Tap
                key={s.id}
                onPress={() => setOpen({ supplement: s, isNew: false })}
                accessibilityLabel={`${s.name}, ${supplementDetail(s)}`}
                accessibilityState={{ expanded: false }}
                style={styles.item}
              >
                <Txt numberOfLines={1}>{s.name}</Txt>
                <Txt muted size={14} numberOfLines={1}>
                  {supplementDetail(s)}
                </Txt>
              </Tap>
            ),
          )}
          {open && open.isNew ? editor(open) : null}
        </View>

        <View style={styles.spacer} />
        {open ? null : (
          <Button
            title="Supplement toevoegen"
            onPress={() => setOpen({ supplement: { id: newId(), name: '', dose: '', moment: 'ochtend' }, isNew: true })}
          />
        )}
      </Screen>
    </KeyboardView>
  );
}

function Editor({ initial, isNew, onClose }: { initial: Supplement; isNew: boolean; onClose: () => void }) {
  const saveSupplement = useNutrition((s) => s.saveSupplement);
  const deleteSupplement = useNutrition((s) => s.deleteSupplement);
  const [name, setName] = useState(initial.name);
  const [dose, setDose] = useState(initial.dose);
  const [moment, setMoment] = useState<SupplementMoment>(initial.moment);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    if (name.trim() === '') return setError('Vul een naam in');
    // Het id ligt vast vanaf het openen: een tweede tik op Opslaan past hetzelfde supplement aan.
    saveSupplement({ id: initial.id, name: name.trim(), dose: dose.trim(), moment });
    onClose();
  };

  return (
    <View style={styles.editor}>
      <Field
        label="Naam"
        value={name}
        onChange={(v) => {
          setError(null);
          setName(v);
        }}
        keyboard="default"
      />
      <Field label="Dosis" value={dose} onChange={setDose} keyboard="default" placeholder="Bijvoorbeeld 5 g" />
      <View style={styles.moment}>
        <Txt muted size={14}>
          Moment
        </Txt>
        <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Moment">
          {MOMENTS.map((m) => (
            <Chip key={m.moment} label={m.label} selected={moment === m.moment} onPress={() => setMoment(m.moment)} />
          ))}
        </View>
      </View>
      {error ? (
        <Txt style={styles.error} accessibilityRole="alert">
          {error}
        </Txt>
      ) : null}
      <Button title="Opslaan" onPress={save} />
      <View style={styles.actions}>
        <Button title="Annuleren" variant="text" onPress={onClose} />
        {isNew ? null : (
          <Tap
            onPress={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
              onClose();
              deleteSupplement(initial.id);
            }}
            style={styles.delete}
          >
            <Txt muted={!confirmDelete} size={15} style={styles.underline}>
              {confirmDelete ? 'Tik nogmaals om te verwijderen' : 'Verwijderen'}
            </Txt>
          </Tap>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingTop: space.xs },
  list: { paddingTop: space.md },
  item: { minHeight: 58, borderTopWidth: 1, borderTopColor: colors.line, justifyContent: 'center' },
  editor: { borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md, paddingBottom: space.sm, rowGap: space.md },
  moment: { rowGap: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  error: { color: colors.yellow },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  delete: { minHeight: space.touch, paddingHorizontal: space.md, justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
  spacer: { flex: 1, minHeight: space.lg },
});
