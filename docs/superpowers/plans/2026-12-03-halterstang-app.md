# Halterstang-app Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the Halterstang iPhone app (training, kcal, sleep, weight, progress, Bluetooth scale) as designed in the 27 screens under `design/`.

**Architecture:** Expo app with expo-router. Pure domain logic in `src/domain`, persisted zustand stores in `src/data`, platform integrations behind interfaces in `src/services` with non-native fallbacks, screens in `src/features`, thin route files in `app/`. Exact types, signatures and the route table are in `ARCHITECTURE.md`; every task implements against that file.

**Tech Stack:** Expo (latest SDK), React Native, TypeScript strict, expo-router, zustand + AsyncStorage, react-native-svg, expo-camera, react-native-ble-plx, @kingstinct/react-native-healthkit, jest-expo + @testing-library/react-native, GitHub Actions (macOS runner).

**Spec:** `docs/superpowers/specs/2026-12-03-halterstang-design.md`, `ARCHITECTURE.md`, and the artboards `design/B-*.dc.html`.

## Global Constraints

- The Expo project lives in `halterstang/`. Run all commands there.
- App language is Dutch, sentence case. Numbers in Dutch notation: `1.640 kcal`, `82,4 kg`, `7:12`. Minus sign is `−` (U+2212).
- Colors, sizes and copy come from the matching `design/B-*.dc.html` file and `src/theme/tokens.ts`. No new colors or fonts.
- No fake status bar. Use safe-area insets. Touch targets at least 44 pt. Designed for 414 × 896 pt (iPhone 11); content taller than the screen scrolls.
- Native modules are imported only in `*.ios.ts(x)` files. Every screen must render in `expo start --web` and in jest.
- The design numbers are sample data. Screens read from the stores and show an empty state with a hint when there is no data.
- Every measurement can be entered by hand. Apple Health, the scale and Open Food Facts are optional.
- Commit locally on branch `bouw/app-v1` when a task is done (Dutch commit subject, prefix `feat:`, `test:` or `chore:`). Never push. Do not add dependencies outside Task 1 without reporting it.
- `plateColor(kg)` and `plateHeight(kg)` live in `src/theme/tokens.ts` (Task 1), not in `src/domain`.
- Each task ends with `npx tsc --noEmit` and `npx jest` passing.
- `@testing-library/react-native` 14 renders asynchronously: `await render(...)`. Never create `src/app` (expo-router would treat it as the routes folder).
- Screens that show the tab bar in the design live inside `app/(tabs)` in the nested stacks listed in the route table of `ARCHITECTURE.md`; follow that table for every route path.

## Review Focus

1. Fresh install with empty stores: every screen renders and shows an empty state instead of crashing or showing `NaN`.
2. Decimal input with a comma (`82,4`) or a dot (`82.4`) is accepted everywhere a number is typed.
3. A target weight that the available plates cannot make (71 kg) shows the nearest lower load and says so.
4. The app is killed mid-workout: the active workout and its logged sets are back after restart.
5. Open Food Facts is unreachable or returns a product without nutrition values: the user gets a clear message and can enter the food by hand.

---

### Task 1: Foundation

**Files:**
- Create: `halterstang/` via `npx create-expo-app@latest halterstang --template default`, then `npm run reset-project` (delete the moved example folder)
- Create: `src/theme/tokens.ts`, `src/ui/*.tsx` (`Screen`, `Header`, `Txt`, `Cond`, `BigNumber`, `Row`, `Button`, `ProgressBar`, `Chip`, `Stepper`, `Segments`, `Barbell`, `LineChart`, `BarChart`, `PlateChip`, `EmptyState`, `TabIcon`, `index.ts`)
- Create: `app/_layout.tsx`, `app/(tabs)/_layout.tsx`, one placeholder route file per row of the route table in `ARCHITECTURE.md`, `app/dev/ui.tsx`
- Create: `jest.config.js` (preset `jest-expo`), `src/ui/__tests__/ui.test.tsx`

**Interfaces:**
- Produces: `tokens` (`colors`, `fonts`, `space`), and the UI components with these props:
  `Screen({ children, scroll?: boolean, tabBar?: boolean })`, `Header({ back?: { label: string; href: string }, close?: string, title?: string, right?: ReactNode })`, `Txt({ muted?, size?, weight?, style?, children })`, `Cond({ size, weight?: 600 | 700, style?, children })`, `BigNumber({ value: string, unit?: string, size?: number })`, `Row({ label: string, value?: string, href?: string, onPress?, muted?: boolean })`, `Button({ title: string, href?: string, onPress?, variant?: 'primary' | 'secondary' | 'text', disabled? })`, `ProgressBar({ value: number /* 0..1 */, color?: string, height?: number })`, `Chip({ label, selected?, onPress?, href? })`, `Stepper({ label: string, value: string, onMinus, onPlus, minusLabel, plusLabel })`, `Segments({ total: number, done: number })`, `Barbell({ perSide: number[], width?: number, height?: number })`, `LineChart({ values: number[], width, height, goal?: number, forecastTo?: number })`, `BarChart({ bars: { label: string; value: number | null; highlight?: boolean }[], width, height, goal?: number, color?, highlightColor? })`, `PlateChip({ kg: number })`, `EmptyState({ title: string, hint?: string, action?: { title: string; href?: string; onPress? } })`.

- [ ] **Step 1:** Scaffold, reset, and install everything in the Tech Stack line plus `@expo-google-fonts/barlow`, `@expo-google-fonts/barlow-condensed`, `expo-font`, `expo-haptics`, `expo-keep-awake` with `npx expo install`. Set `"strict": true` in `tsconfig.json`.
- [ ] **Step 2:** Write `tokens.ts` with the values from the "Stijl" section of `ARCHITECTURE.md`.
- [ ] **Step 3:** Write the failing test `ui.test.tsx`: renders `Barbell` with `perSide={[25, 15, 1.25]}` and finds 6 plate elements by `testID="plate"`; renders `Row label="Stang" value="20 kg"` and finds both texts; renders `EmptyState title="Nog geen metingen"` and finds the title.
- [ ] **Step 4:** Implement the UI components to match the designs (`design/B-Voeding.dc.html` for rows and bars, `design/B-Rust.dc.html` for the barbell, `design/B-Progressie.dc.html` for charts). `Barbell` draws plates outward from the collar using `plateColor(kg)` and `plateHeight(kg)` exported from `tokens.ts` (heights: 25 → 1, 20 → 0.92, 15 → 0.8, 10 → 0.66, 5 → 0.5, 2.5 → 0.42, 1.25 → 0.36 of the available height).
- [ ] **Step 5:** Root layout loads the fonts and sets the dark background; tabs layout shows the six tabs with the icons from `design/B-Vandaag.dc.html` and Dutch labels. Every other route file renders `<Screen><Header …/><EmptyState title="<schermnaam>" hint="Nog niet gebouwd"/></Screen>`.
- [ ] **Step 6:** `app/dev/ui.tsx` shows every UI component once.
- [ ] **Step 7:** Run `npx tsc --noEmit` (no errors), `npx jest` (PASS), `npx expo export --platform web` (exits 0).

### Task 2: Domain logic

**Files:**
- Create: `src/domain/types.ts`, `format.ts`, `dates.ts`, `plates.ts`, `strength.ts`, `nutrition.ts`, `sleep.ts`, `weight.ts`, `bodycomp.ts`
- Test: `src/domain/__tests__/*.test.ts` (one per file)

**Interfaces:**
- Produces: everything in the "Types" and "Rekenlogica" sections of `ARCHITECTURE.md`, with exactly those names.

- [ ] **Step 1: Write the failing tests** with these assertions:

```ts
// format
expect(nl(1640)).toBe('1.640'); expect(nl(82.4, 1)).toBe('82,4');
expect(kg(102.5)).toBe('102,5 kg'); expect(kg(70)).toBe('70 kg'); expect(kg(1.25)).toBe('1,25 kg');
expect(hm(432)).toBe('7:12'); expect(hm(65)).toBe('1:05');
expect(signed(-3.7, 1)).toBe('−3,7'); expect(signed(10)).toBe('+10'); expect(signed(0)).toBe('0');
expect(parseDecimal('82,4')).toBe(82.4); expect(parseDecimal('82.4')).toBe(82.4);
expect(parseDecimal(' 70 ')).toBe(70); expect(parseDecimal('abc')).toBeNull(); expect(parseDecimal('')).toBeNull();
// dates (2026-12-03 is a Thursday in ISO week 49)
const d = new Date(2026, 11, 3, 12);
expect(toISODate(d)).toBe('2026-12-03'); expect(isoWeek(d)).toBe(49); expect(weekdayNl(d)).toBe('do');
expect(toISODate(startOfWeek(d))).toBe('2026-11-30');
// plates
const all = [25, 20, 15, 10, 5, 2.5, 1.25];
expect(platesPerSide(102.5, 20, all)).toEqual({ perSide: [25, 15, 1.25], totalKg: 102.5, exact: true });
expect(platesPerSide(70, 20, all)).toEqual({ perSide: [25], totalKg: 70, exact: true });
expect(platesPerSide(71, 20, all)).toEqual({ perSide: [25], totalKg: 70, exact: false });
expect(platesPerSide(15, 20, all)).toEqual({ perSide: [], totalKg: 20, exact: false });
expect(platesPerSide(40, 20, [20, 10])).toEqual({ perSide: [10], totalKg: 40, exact: true });
// strength
expect(epley1RM(70, 8)).toBeCloseTo(88.67, 2); expect(epley1RM(100, 1)).toBe(100);
const s = (w: number, r: number) => ({ exerciseId: 'bank', weightKg: w, reps: r, doneAt: '2026-12-03T18:00:00.000Z' });
expect(volumeKg([s(70, 8), s(70, 8), s(70, 7), s(70, 8)])).toBe(2170);
expect(bestSet([s(65, 10), s(70, 7), s(70, 8)])).toEqual(s(70, 8)); expect(bestSet([])).toBeNull();
const item = { exerciseId: 'bank', sets: 4, reps: 8, weightKg: 70 };
expect(advice(item, [s(70, 8), s(70, 8), s(70, 7), s(70, 8)], 2.5)).toEqual({ action: 'blijf', nextKg: 70 });
expect(advice(item, [s(70, 8), s(70, 8), s(70, 8), s(70, 8)], 2.5)).toEqual({ action: 'omhoog', nextKg: 72.5 });
// nutrition
const kwark = { id: 'k', name: 'Magere kwark', kcal100: 59, protein100: 10.4, carbs100: 3.6, fat100: 0.3, portionG: 250, source: 'eigen' as const };
expect(macrosFor(kwark, 250)).toEqual({ kcal: 148, protein: 26, carbs: 9, fat: 0.8 });
expect(sumMacros([])).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
// sleep
expect(sleepMinutes('2026-12-02T22:38:00.000Z', '2026-12-03T05:50:00.000Z')).toBe(432);
expect(averageMinutes([])).toBe(0);
// weight
expect(forecast(82.4, 80, -0.34, new Date(2026, 11, 3))).toEqual(new Date(2026, 11, 3 + Math.round((2.4 / 0.34) * 7)));
expect(forecast(82.4, 80, 0.2, new Date(2026, 11, 3))).toBeNull(); expect(forecast(82.4, 80, 0, new Date(2026, 11, 3))).toBeNull();
expect(ratePerWeek([], new Date(2026, 11, 3), 12)).toBeNull();
// bodycomp
expect(estimateComposition({ weightKg: 82.4, impedanceOhm: 50, heightCm: 180, age: 30, sex: 'm' })).toBeNull();
const c = estimateComposition({ weightKg: 82.4, impedanceOhm: 480, heightCm: 180, age: 30, sex: 'm' })!;
expect(c.fatPct).toBeGreaterThan(5); expect(c.fatPct).toBeLessThan(40); expect(c.ffmKg + (c.fatPct / 100) * 82.4).toBeCloseTo(82.4, 1);
```

- [ ] **Step 2:** Run `npx jest src/domain`; expected: FAIL (modules not found).
- [ ] **Step 3:** Implement. `epley1RM` returns the weight itself for 1 rep or fewer. `forecast` adds `Math.round((|goal − current| / |rate|) × 7)` days and returns `null` when the rate is zero or points away from the goal. `plates.ts` exports only `platesPerSide`. `macrosFor` rounds kcal to an integer and macros to 1 decimal. `advice` returns `omhoog` only when at least `item.sets` sets were done at `item.weightKg` or more and each reached `item.reps`. `platesPerSide` is greedy largest-first on `(target − bar) / 2`, using each plate size as often as needed. `estimateComposition` uses the Sun et al. (2003) fat-free-mass equations and Katch-McArdle for BMR, returns `null` outside 200 to 1200 Ω; look up the coefficients in openScale's `StandardImpedanceLib` and cite the source in a comment.
- [ ] **Step 4:** Run `npx jest src/domain` (PASS) and `npx tsc --noEmit`.

### Task 3: Data layer

**Files:**
- Create: `src/data/storage.ts`, `stores.ts`, `seed.ts`, `demo.ts`, `index.ts`
- Test: `src/data/__tests__/stores.test.ts`

**Interfaces:**
- Consumes: types and functions from Task 2.
- Produces: the hooks and functions in the "Data" section of `ARCHITECTURE.md`. `setStorage(s: KeyValueStorage)` swaps the backing storage for tests. Persist keys: `hs.settings`, `hs.training`, `hs.nutrition`, `hs.body`, `hs.sleep`.

- [ ] **Step 1: Failing tests:** (a) `startWorkout('push-a')` sets `active` with `name: 'Push A'` and no sets; (b) `logSet({ exerciseId: 'bankdrukken', weightKg: 70, reps: 8 })` appends a set with a `doneAt`; (c) after `logSet`, a new store instance created on the same `memoryStorage()` rehydrates with the same `active.sets.length` (Review Focus 4); (d) `finishWorkout()` moves `active` into `workouts` with `finishedAt` set and clears `active`; (e) `seedRoutines` contains Push A with items bankdrukken 4 × 8 at 70, schouderdrukken 3 × 10 at 40, incline-dumbbell-press 3 × 10 at 24, triceps-pushdown 3 × 12 at 25; (f) `defaultSettings` equals goalKcal 2400, goalProteinG 160, goalCarbsG 260, goalFatG 75, goalSleepMin 480, bedtimeGoal '23:00', workoutsPerWeek 4, barKg 20, platesKg [25, 20, 15, 10, 5, 2.5, 1.25], restSec 120, onboarded false; (g) after `loadDemoData(new Date(2026, 11, 3, 17))`, today's meal entries sum to 1640 kcal, the latest weight is 82.4 and last night is 432 minutes; (h) `clearAllData()` leaves empty lists and `defaultSettings`.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement. `seedExercises` has at least 30 common exercises with Dutch names across all muscle groups, including the ids used above plus `squat`, `deadlift`, `barbell-row`, `pull-up`. `seedRoutines`: Push A (weekday 4), Push B (1), Pull A (2), Legs A (3). `loadDemoData` reproduces the design data: 12 weeks of weights from 86.1 to 82.4, weekly top sets (bank 60 to 70, squat 85 to 100, deadlift 110 to 130), 28 nights of sleep, this week's meals.
- [ ] **Step 4:** Run `npx jest src/data` (PASS) and `npx tsc --noEmit`.

### Task 4: Training screens

**Files:**
- Create: `src/features/training/{Overzicht,SchemaBewerken,OefeningKiezen,SetLoggen,Rust,Klaar,Oefening,Historie,Records,Schijven}.tsx`
- Modify: the matching route files in `app/` to render them
- Test: `src/features/training/__tests__/training.test.tsx`

**Interfaces:**
- Consumes: `useTraining`, `useSettings`, `useBody`, domain `plates`, `strength`, `format`, `dates`, UI components.

- [ ] **Step 1: Failing tests:** each screen renders with empty stores without throwing and shows its empty-state title (Review Focus 1); with demo data `Overzicht` shows "Push A" and "Start training"; `Schijven` with target 71 shows "70 kg" and the text "Dichtstbijzijnde lagere belading" (Review Focus 3); in `SetLoggen`, pressing "Set klaar" adds one set to `useTraining.getState().active`.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Build each screen to its design file (names in the route table). Flow: Overzicht "Start training" calls `startWorkout` and opens `training/sessie`; "Set klaar" logs the set and opens `training/rust` (countdown from `settings.restSec`, −15 s, +15 s, Overslaan, keeps the screen awake, haptic at zero); after the last planned set `training/klaar` shows duration, volume, sets, records and the `advice` per exercise; "Opslaan" calls `finishWorkout`. Reps and weight steppers start at the planned values and at the previous session's values when available.
- [ ] **Step 4:** Run `npx jest src/features/training` (PASS), `npx tsc --noEmit`.

### Task 5: Voeding screens and food lookup

**Files:**
- Create: `src/services/food/off.ts`, `src/features/voeding/{Dag,Toevoegen,Scan,Gerecht,Week}.tsx`
- Modify: the matching route files
- Test: `src/services/food/__tests__/off.test.ts`, `src/features/voeding/__tests__/voeding.test.tsx`

**Interfaces:**
- Consumes: `useNutrition`, `useSettings`, domain `nutrition`, `format`, `dates`.
- Produces: `parseOffProduct`, `lookupBarcode`, `searchFoods` as in `ARCHITECTURE.md`; `src/services/kitchenScale/types.ts` (`KitchenScaleService`, `KitchenScaleDevice`) and the fallback `src/services/kitchenScale/index.ts` exporting `kitchenScale` whose `scan` never reports a device and whose `watch` never calls back.

- [ ] **Step 1: Failing tests:** `parseOffProduct({ product: { product_name: 'Magere kwark', nutriments: { 'energy-kcal_100g': 59, proteins_100g: 10.4, carbohydrates_100g: 3.6, fat_100g: 0.3 }, code: '8710398500434' }, status: 1 })` returns a `Food` with `kcal100: 59`, `source: 'openfoodfacts'`, `barcode: '8710398500434'`; a product without `energy-kcal_100g` returns `null`; `{ status: 0 }` returns `null`; `lookupBarcode` with a rejecting `fetch` mock rejects with an `Error` whose message is "Geen verbinding met Open Food Facts" (Review Focus 5); `Dag` with empty stores shows "Nog niets gegeten vandaag"; `Toevoegen` shows a "Handmatig invoeren" action; typing `82,5` in the grams field of the manual form stores 82.5 (Review Focus 2).
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Build to the designs. `Scan` uses `expo-camera` barcode scanning on iOS and shows a "Barcode intypen" field elsewhere and when camera permission is denied. Lookup failures show the error text plus the manual form. Search is debounced by 400 ms and only runs for 3 or more characters. The portion step in `Toevoegen`, `Scan` and `Gerecht` has a "Weeg met keukenweegschaal" action: it scans with `kitchenScale`, shows the live grams, has "Tarra" (remember the current reading as zero) and "Gebruik dit gewicht"; after 15 s without a device it shows "Geen keukenweegschaal gevonden" and the grams stay editable by hand. Add a test: with a fake `kitchenScale` that reports 250 g stable, pressing "Gebruik dit gewicht" sets the portion to 250 g.
- [ ] **Step 4:** Run the two test files (PASS), `npx tsc --noEmit`.

### Task 6: Slaap, lichaam and progressie screens

**Files:**
- Create: `src/features/slaap/{Nacht,Trend}.tsx`, `src/features/lichaam/{Gewicht,Wegen,Samenstelling}.tsx`, `src/features/progressie/{Overzicht,GewichtVerloop}.tsx`
- Modify: the matching route files
- Test: `src/features/__tests__/slaap-lichaam-progressie.test.tsx`

**Interfaces:**
- Consumes: `useSleep`, `useBody`, `useTraining`, `useSettings`, domain `sleep`, `weight`, `strength`, `bodycomp`, `format`.
- Produces: `src/services/scale/types.ts` (`ScaleFrame`, `ScaleDevice`, `ScaleService` as in `ARCHITECTURE.md`) and the fallback `src/services/scale/index.ts` exporting `scale: ScaleService` whose `scan` never reports a device and whose `measure` rejects with `Error('Geen weegschaal gevonden')`. Task 8 adds the protocol and the iOS implementation.

- [ ] **Step 1: Failing tests:** all seven screens render with empty stores and show an empty state; with demo data `Gewicht` shows "82,4" and "Doel 80,0 kg"; `GewichtVerloop` shows "−3,7" and a line starting with "Bij dit tempo haal je 80 kg rond"; `Nacht` shows "7:12"; adding a weight by hand with the text `82,4` stores 82.4.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Build to the designs. `Nacht` and `Gewicht` each have a "Handmatig invoeren" action. `Wegen` drives `ScaleService.measure` and falls back to manual entry with the message "Geen weegschaal gevonden" after 20 s. `Samenstelling` shows only the values the latest entry has.
- [ ] **Step 4:** Run the test file (PASS), `npx tsc --noEmit`.

### Task 7: Vandaag, instellingen and start

**Files:**
- Create: `src/features/vandaag/Vandaag.tsx`, `src/features/instellingen/Instellingen.tsx`, `src/features/start/{Doel,Health,Weegschaal}.tsx`
- Create: `src/services/health/types.ts` (`HealthService` as in `ARCHITECTURE.md`) and the fallback `src/services/health/index.ts` exporting `health: HealthService` (`available()` resolves `false`, `requestAccess()` resolves `'unavailable'`, reads resolve `null` or `[]`, writes resolve). Task 8 adds the iOS implementation.
- Modify: the matching route files; `app/_layout.tsx` redirects to `start/doel` while `settings.onboarded` is false
- Test: `src/features/__tests__/vandaag-start.test.tsx`

- [ ] **Step 1: Failing tests:** with demo data `Vandaag` shows "Push A", "760" and "kcal over"; with empty stores it shows "Nog geen schema voor vandaag"; finishing `start/weegschaal` with "Later koppelen" sets `onboarded` to true; `Instellingen` saves a goal of `2.500` kcal as 2500 and offers "Voorbeelddata laden" and "Alles wissen" (the second asks for confirmation).
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Build to the designs. Kcal goal proposal in `Doel`: Mifflin-St Jeor is not available without profile data, so the proposal is fixed per goal type (afvallen 2400, opbouwen 2900, behouden 2650) and editable.
- [ ] **Step 4:** Run the test file (PASS), `npx tsc --noEmit`.

### Task 8: Apple Health and scale services

**Files:**
- Create: `src/services/health/index.ios.ts`, `src/services/scale/{protocol.ts,index.ios.ts}`, `src/features/instellingen/Diagnose.tsx`, `app/diagnose.tsx` (the `types.ts` and fallback `index.ts` of both services exist from Tasks 6 and 7)
- Modify: `app.json` (plugins and permission texts), `src/features/start/Health.tsx`, `src/features/lichaam/Wegen.tsx`, `src/features/slaap/Nacht.tsx` to call the services
- Test: `src/services/scale/__tests__/protocol.test.ts`, `src/services/health/__tests__/fallback.test.ts`

- [ ] **Step 1: Failing tests:** the fallback `health.available()` resolves `false` and `requestAccess()` resolves `'unavailable'`; `parseFrame` on a 20-byte `AC 27` frame with wire type `0xD5` and weight bytes `69 5B 8A` at offset 8 returns `{ kind: 'live', weightKg: 88.97, stable: false }`; a `0xD6` frame with impedance `01 D5` at offset 4 returns `impedanceOhm: 469`; a frame with a wrong checksum or wrong length returns `null`.
- [ ] **Step 2:** Run; expected FAIL.
- [ ] **Step 3:** Implement the protocol from the openScale description (issue 1534: frame layout, 18-bit weight in grams, checksum `sum(bytes[2..18]) & 0x1F`). The iOS scale service scans for service `0xFFB0`, subscribes to `0xFFB2`, and passes frames to `parseFrame`. The iOS health service reads steps, active energy, sleep analysis and body mass, and writes workouts and body mass. `Diagnose` lists nearby Bluetooth devices with their service UUIDs and the raw hex of received frames, plus the Apple Health authorization status, so the real scales can be analysed on the phone. Also create `src/services/kitchenScale/index.ios.ts`: scan and connect over Bluetooth and forward notifications; the KN2432LB frame format is unknown, so until it has been captured with `Diagnose` the service reports raw frames to `Diagnose` and no grams (do not invent a protocol). For the 8-electrode body scale also read https://github.com/dandwhelan/fitdays-lefu-scale and https://github.com/ynsgnr/sacoma-lib (frame layouts with 10 impedances and segment calculations); check their licenses before reusing formulas and cite them.
- [ ] **Step 4:** Run the tests (PASS), `npx tsc --noEmit`, `npx expo export --platform web` (exits 0).

### Task 9: Build pipeline

**Files:**
- Create: `.github/workflows/ios.yml`, `SIDELOAD.md`
- Modify: `halterstang/app.json` (name "Halterstang", bundle identifier `nl.halterstang.app`, deployment target, HealthKit entitlement, usage descriptions in Dutch)

- [ ] **Step 1:** Workflow on `workflow_dispatch` and on push to `main`: macOS runner, Node 22, `npm ci`, `npx expo prebuild --platform ios`, `pod install`, `xcodebuild` Release for `iphoneos` with `CODE_SIGNING_ALLOWED=NO`, ad-hoc `codesign` of the `.app` with the generated entitlements file, zip to `Halterstang.ipa`, upload as artifact. Keep signing in one clearly named step so a later paid Apple Developer account only has to replace that step.
- [ ] **Step 2:** `SIDELOAD.md` in Dutch: download the IPA from the workflow run, install Impactor and iTunes, sign and install, trust the developer profile on the iPhone, repeat every 7 days, and what to check on the Diagnose screen, and a short section on what changes with a paid Apple Developer account (TestFlight, no weekly re-signing).
- [ ] **Step 3:** Validate the workflow file with `npx --yes yaml-lint .github/workflows/ios.yml` or equivalent (exits 0).

### Task 10: Whole-app check

- [ ] **Step 1:** `npx tsc --noEmit`, `npx jest`, `npx expo export --platform web` all pass.
- [ ] **Step 2:** Start `npx expo start --web`, load demo data, and walk every route at 414 × 896: no crash, no `NaN`, no clipped primary action. Fix what fails.
- [ ] **Step 3:** Confirm `web.output` is `single` in `app.json` and that the exported `dist/` opens as a single-page app (this is the Claude-artifact fallback).
- [ ] **Step 4:** Update `ARCHITECTURE.md` where the code ended up different.
