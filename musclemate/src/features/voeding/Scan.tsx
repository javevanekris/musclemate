import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useNutrition } from '@/data';
import { nl } from '@/domain/format';
import { macrosFor } from '@/domain/nutrition';
import type { Food } from '@/domain/types';
import { artifactText, isArtifact } from '@/platform/target';
import { lookupBarcode } from '@/services/food/off';
import { colors, space } from '@/theme/tokens';
import { BigNumber, Button, Header, Screen, Tap, Txt, useOnce } from '@/ui';

import { BarcodeCamera, cameraAvailable } from './BarcodeCamera';
import { foodEntry, g1, withUnit } from './food';
import { KeyboardView } from './KeyboardView';
import { ManualFoodForm } from './ManualFoodForm';
import { PortionControl } from './PortionControl';

type Lookup =
  | { kind: 'idle' }
  | { kind: 'loading'; code: string }
  | { kind: 'found'; code: string; food: Food }
  | { kind: 'missing'; code: string }
  | { kind: 'error'; code: string; message: string }
  /** Artifact: er is geen productdatabase om in te zoeken. */
  | { kind: 'unavailable'; code: string };

/** B-Scan: barcode scannen (of intypen), het product opzoeken bij Open Food Facts en een portie toevoegen. */
export function Scan() {
  const saveFood = useNutrition((s) => s.saveFood);
  const addEntry = useNutrition((s) => s.addEntry);
  const foods = useNutrition((s) => s.foods);
  const [torch, setTorch] = useState(false);
  const [state, setState] = useState<Lookup>({ kind: 'idle' });
  const [grams, setGrams] = useState(100);
  // De camera meldt dezelfde code vele keren; tijdens een opzoeking tellen nieuwe meldingen niet.
  const busy = useRef(false);
  const once = useOnce();

  const lookup = async (code: string) => {
    if (busy.current) return;
    // Een product dat de app al kent (zelf ingevoerd of eerder gescand) hoeft niet van het netwerk te komen.
    const known = foods.find((f) => f.barcode === code);
    if (known) {
      setGrams(known.portionG);
      setState({ kind: 'found', code, food: known });
      return;
    }
    // Het artifact kan Open Food Facts niet bereiken: meteen zelf invoeren, zonder zoeken en zonder foutmelding.
    if (isArtifact()) {
      setState({ kind: 'unavailable', code });
      return;
    }
    busy.current = true;
    setState({ kind: 'loading', code });
    try {
      const food = await lookupBarcode(code);
      if (food) {
        setGrams(food.portionG);
        setState({ kind: 'found', code, food });
      } else {
        setState({ kind: 'missing', code });
      }
    } catch (e) {
      setState({ kind: 'error', code, message: e instanceof Error ? e.message : 'Geen verbinding met Open Food Facts' });
    } finally {
      busy.current = false;
    }
  };

  const rescan = () => {
    setGrams(100);
    setState({ kind: 'idle' });
  };

  const add = (food: Food) => {
    // Eén product per barcode: een bewaard product krijgt geen tweede exemplaar.
    const existing = foods.find((f) => f.id === food.id || (food.barcode !== undefined && f.barcode === food.barcode));
    once(() => {
      // Een bewaard product neemt de eenheid over die hier is gekozen.
      const target = existing ? withUnit(existing, food.unit ?? 'g') : food;
      if (target !== existing) saveFood(target);
      addEntry(foodEntry(target, grams, new Date()));
      router.dismissTo('/voeding');
    });
  };

  return (
    <KeyboardView>
      <Screen scroll>
        <Header
          close="/voeding/toevoegen"
          title="Barcode scannen"
          right={
            cameraAvailable ? (
              <Tap
                onPress={() => setTorch((t) => !t)}
                accessibilityState={{ selected: torch }}
                style={styles.lamp}
              >
                <Txt size={16} weight={torch ? 600 : 500} style={torch ? styles.lampOn : null}>
                  Lamp
                </Txt>
              </Tap>
            ) : null
          }
        />
        <View style={styles.camera}>
          <BarcodeCamera onScanned={lookup} torch={torch} active={state.kind === 'idle'} />
        </View>

        {state.kind === 'loading' ? (
          <View style={styles.result}>
            <Txt muted>{`Zoeken naar ${state.code}...`}</Txt>
          </View>
        ) : null}

        {state.kind === 'found' ? (
          <>
            <View style={styles.result}>
              <Txt muted size={15}>
                Gevonden
              </Txt>
              <Txt size={22} weight={600} style={styles.name}>
                {state.food.name}
              </Txt>
              {state.food.brand ? (
                <Txt muted size={15}>
                  {state.food.brand}
                </Txt>
              ) : null}
              <Txt muted size={15} style={styles.per100}>
                {`Per 100 ${state.food.unit ?? 'g'}: ${nl(state.food.kcal100)} kcal, ${g1(state.food.protein100)} g eiwit, ${g1(state.food.carbs100)} g koolhydraten, ${g1(state.food.fat100)} g vet`}
              </Txt>
            </View>
            <View style={styles.spacer} />
            <View style={styles.bottom}>
              <View style={styles.portion}>
                <PortionControl
                  grams={grams}
                  onChange={setGrams}
                  unit={state.food.unit ?? 'g'}
                  onUnit={(u) => setState((s) => (s.kind === 'found' ? { ...s, food: withUnit(s.food, u) } : s))}
                  info={<BigNumber value={nl(macrosFor(state.food, grams).kcal)} unit="kcal" size={48} />}
                />
              </View>
              <Button title="Toevoegen aan vandaag" onPress={() => add(state.food)} />
              <Button title="Opnieuw scannen" variant="text" align="center" onPress={rescan} />
              <Button title="Zoek op naam" variant="text" align="center" href="/voeding/toevoegen" />
            </View>
          </>
        ) : null}

        {state.kind === 'missing' || state.kind === 'error' ? (
          <View style={styles.result}>
            <Txt size={22} weight={600} style={styles.name}>
              {state.kind === 'missing' ? 'Product niet gevonden' : state.message}
            </Txt>
            <Txt muted size={15}>
              {state.kind === 'missing'
                ? `Open Food Facts kent barcode ${state.code} niet. Voer het product zelf in, dan staat het de volgende keer onder Recent.`
                : `Barcode ${state.code} is niet opgezocht. Probeer het opnieuw, of voer het product zelf in.`}
            </Txt>
            {state.kind === 'error' ? (
              <Button title="Opnieuw proberen" variant="text" align="center" onPress={() => lookup(state.code)} />
            ) : null}
            <Button title="Opnieuw scannen" variant="text" align="center" onPress={rescan} />
            <ManualFoodForm barcode={state.code} onDone={() => router.dismissTo('/voeding')} />
          </View>
        ) : null}

        {state.kind === 'unavailable' ? (
          <View style={styles.result}>
            <Txt size={22} weight={600} style={styles.name}>
              {artifactText('noFoodDatabase')}
            </Txt>
            <Button title="Opnieuw scannen" variant="text" align="center" onPress={rescan} />
            <ManualFoodForm barcode={state.code} onDone={() => router.dismissTo('/voeding')} />
          </View>
        ) : null}
      </Screen>
    </KeyboardView>
  );
}

const styles = StyleSheet.create({
  lamp: { minHeight: space.touch, paddingHorizontal: space.md, justifyContent: 'center' },
  lampOn: { color: colors.yellow },
  camera: { marginTop: space.sm },
  result: { paddingTop: 20, rowGap: 2 },
  name: { lineHeight: 28 },
  per100: { lineHeight: 21, marginTop: 2 },
  spacer: { flex: 1, minHeight: space.lg },
  bottom: { rowGap: space.xs },
  portion: { borderTopWidth: 1, borderTopColor: colors.line, paddingVertical: space.lg },
});
