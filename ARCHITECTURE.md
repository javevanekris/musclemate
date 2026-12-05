# Architectuur

Expo-app (React Native, TypeScript, expo-router) in `musclemate/`. Eén gebruiker, alles lokaal. Ontwerp: `design/B-*.dc.html`. Beslissingen: [DECISIONS.md](DECISIONS.md).

## Mappen

```
design/                    27 ontwerpschermen (visuele specificatie)
docs/superpowers/          spec en bouwplan
.github/workflows/ios.yml  cloud-build naar ongesigneerde IPA
SIDELOAD.md                installatiegids: IPA downloaden en op de iPhone zetten
musclemate/
  jest.resolver.js         tests kiezen het gewone bestand naast een `.ios.ts(x)`-bestand
  app/                     routes (dun: importeren een scherm uit src/features)
  src/theme/tokens.ts      kleuren, lettertypes, maten
  src/ui/                  bouwstenen zonder kennis van data (ook `TabStack`, `Field`, `useContentWidth`)
  src/domain/              pure rekenlogica en types, geen React, geen native
  src/data/                opslag, stores, startdata, voorbeelddata
  src/services/            Apple Health, weegschaal, voedingsdatabase achter interfaces
  src/platform/            doelwit van de build (`isArtifact`, artifact-teksten) en het klembord van de browser
  src/features/<naam>/     schermen per onderdeel (`rit/`: gps-ritten, met `RouteMap.tsx` als terugval naast `RouteMap.ios.tsx`)
  scripts/                 build-artifact.mjs (artifact bouwen) en serve-artifact.mjs (proefomgeving op poort 8090)
                           ble-luister-win.ps1 en .cs (weegschaal afluisteren vanaf een Windows-pc, logboek in ble-log/)
                           ble-luister.mjs (hetzelfde in Chrome met Web Bluetooth, poort 8091)
```

Afhankelijkheden lopen één kant op: `features` gebruikt `ui`, `data`, `services`, `domain`. `data` en `services` gebruiken `domain`. `domain` gebruikt niets. Native modules worden alleen geïmporteerd in bestanden die op `.ios.ts` eindigen; het gewone `.ts`-bestand ernaast is de terugval voor web en tests. Universele Expo-modules met een webversie (`expo-haptics`, `expo-keep-awake`) mogen direct geïmporteerd worden; de `.ios.ts`-regel geldt voor modules die alleen native bestaan (Bluetooth, HealthKit, camera).

## Types (`src/domain/types.ts`)

```ts
export type ID = string;
export type ISODate = string;      // 'YYYY-MM-DD', lokale tijd
export type ISODateTime = string;  // Date.toISOString()
export type Muscle = 'borst' | 'rug' | 'benen' | 'schouders' | 'armen' | 'core';
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'lichaamsgewicht';
export interface Exercise { id: ID; name: string; muscle: Muscle; equipment: Equipment; incrementKg: number; custom?: boolean }
export interface RoutineItem { exerciseId: ID; sets: number; reps: number; weightKg: number }
export interface Routine { id: ID; name: string; weekday: 1|2|3|4|5|6|7|null; restSec: number; items: RoutineItem[] } // 1 = maandag
export interface LoggedSet { exerciseId: ID; weightKg: number; reps: number; doneAt: ISODateTime }
export interface Workout { id: ID; routineId: ID | null; name: string; startedAt: ISODateTime; finishedAt: ISODateTime | null; sets: LoggedSet[]; note?: string }
export type DetailKey = 'sugar' | 'satFat' | 'fiber' | 'salt'; // suikers, verzadigd vet, vezels, zout
export interface Macros { kcal: number; protein: number; carbs: number; fat: number; sugar?: number; satFat?: number; fiber?: number; salt?: number; incomplete?: DetailKey[] } // een extra waarde die ontbreekt is onbekend, niet nul; incomplete noemt de waarden die een ondergrens zijn
export type AmountUnit = 'g' | 'ml'; // zonder eenheid is het gram; bij 'ml' gelden de waarden per 100 ml en is grams/portionG het aantal milliliter
export interface Food { id: ID; name: string; brand?: string; kcal100: number; protein100: number; carbs100: number; fat100: number; sugar100?: number; satFat100?: number; fiber100?: number; salt100?: number; portionG: number; unit?: AmountUnit; barcode?: string; source: 'eigen' | 'openfoodfacts' }
export interface MealEntry extends Macros { id: ID; date: ISODate; time: string; name: string; grams: number; unit?: AmountUnit; foodId?: ID; dishId?: ID } // time 'HH:mm'
export interface Dish { id: ID; name: string; favorite: boolean; ingredients: { food: Food; grams: number }[] }
export interface PlannedMeal extends Macros { id: ID; date: ISODate; name: string; grams: number; unit?: AmountUnit; foodId?: ID; dishId?: ID } // ingepland eten, zonder tijd
export type SupplementMoment = 'ochtend' | 'voor training' | 'na training' | 'avond';
export interface Supplement { id: ID; name: string; dose: string; moment: SupplementMoment } // telt nooit mee in kcal of macro's
export interface Segments { armLeftKg: number; armRightKg: number; trunkKg: number; legLeftKg: number; legRightKg: number }
export interface WeightEntry { id: ID; at: ISODateTime; weightKg: number; fatPct?: number; muscleKg?: number; skeletalKg?: number; waterPct?: number; boneKg?: number; bmrKcal?: number; impedanceOhm?: number; impedancesOhm?: number[]; segments?: Segments; fatSegments?: Segments; source: 'weegschaal' | 'handmatig' | 'health' } // muscleKg = alle spier, skeletalKg = skeletspier, segments = spier per deel
export interface ScaleReference { weightKg: number; impedancesOhm: number[]; ffmKg: number; boneKg: number; waterKg: number; skeletalKg: number; muscle: Segments; fat: Segments } // rapport van de fabrikant als ijkpunt
export interface SleepNight { date: ISODate; bedAt: ISODateTime; wakeAt: ISODateTime; minutes: number; source: 'health' | 'handmatig' } // date = dag van opstaan
export type GoalType = 'afvallen' | 'opbouwen' | 'behouden';
export type CardioKind = 'wandelen' | 'hardlopen' | 'fietsen' | 'roeien' | 'crosstrainer' | 'zwemmen' | 'traplopen' | 'anders';
export type Intensity = 'rustig' | 'gemiddeld' | 'zwaar';
export interface CardioBlock { kind: CardioKind; intensity: Intensity; minutes: number; distanceKm?: number; kcal: number } // kcal: de schatting van toen, of zelf ingevuld
export interface CardioSession extends CardioBlock { id: ID; at: ISODateTime; name?: string; counts?: boolean; sourceId?: string; routeId?: ID; movingSec?: number; stoppedSec?: number; maxKmh?: number; splits?: Split[] } // cardio buiten een training; counts false is een korte rit, los van het weekdoel; routeId, movingSec, stoppedSec, maxKmh en splits komen van een getrackte rit (de punten staan onder `hs.route.<routeId>`, zie Data)
export interface Ride { id: ID; name: string; kind: CardioKind; intensity: Intensity; minutes: number; counts: boolean } // vaste rit, met één tik te loggen
// Cardio binnen een training: Muscle heeft de groep 'cardio', Exercise een cardioKind, RoutineItem een minutes (dan sets 1, reps 0, weightKg 0) en LoggedSet een cardio: CardioBlock.
export type ActivityLevel = 'zittend' | 'licht' | 'actief' | 'zwaar'; // dagelijks leven zonder sport
export interface Profile { heightCm: number | null; birthYear: number | null; sex: 'm' | 'v' | null }
export interface Settings {
  onboarded: boolean; goalType: GoalType;
  goalKcal: number; goalProteinG: number; goalCarbsG: number; goalFatG: number;
  goalWeightKg: number | null; goalSleepMin: number; bedtimeGoal: string; workoutsPerWeek: number;
  activity: ActivityLevel; goalRateKg: number; cardioMinPerWeek: number; // voor de kcal-calculator: tempo in kg per week zonder teken, cardio per week als er geen logboek is
  cardioGoalMin: number; // weekdoel voor cardio in minuten, standaard 120; korte ritten tellen niet mee
  barKg: number; platesKg: number[]; restSec: number;
  healthEnabled: boolean; scale: { id: string; name: string } | null; profile: Profile; scaleReference: ScaleReference | null;
}
```

## Rekenlogica (`src/domain/`)

| Bestand | Functies |
|---|---|
| `format.ts` | `nl(value, decimals = 0)`, `kg(value)`, `bodyKg(value)` (een gemeten lichaamsgewicht, altijd twee decimalen: `75,36`), `hm(minutes)`, `signed(value, decimals = 0)`, `parseDecimal(text): number \| null` |
| `dates.ts` | `toISODate(d)`, `startOfWeek(d)`, `addDays(d, n)`, `isoWeek(d)`, `weekdayNl(d)`, `weekdayLongNl(d)`, `monthNl(d)`, `shortDateNl(d)` (`26 nov`), `timeHM(d)`, `sinceNl(at, now)` (`07:05`, `gisteren 22:10`, `26 nov 09:00`) |
| `plates.ts` | `platesPerSide(targetKg, barKg, availableKg): { perSide: number[]; totalKg: number; exact: boolean }` (kleur en hoogte van een schijf staan in `src/theme/tokens.ts`: `plateColor(kg)`, `plateHeight(kg)`) |
| `strength.ts` | `epley1RM(weightKg, reps)`, `volumeKg(sets)`, `bestSet(sets)`, `advice(item, done, incrementKg): { action: 'omhoog' \| 'blijf'; nextKg: number }`, `recordsByExercise(workouts)` (bij gelijk geschat maximum de vroegste set), `beats(a, b)` (hoger geschat maximum, en bij twee sets zonder gewicht meer herhalingen), `workoutEnd(sets, now)` (de laatste set als er daarna meer dan 30 minuten niets gebeurde) |
| `nutrition.ts` | `macrosFor(food, grams): Macros`, `sumMacros(list): Macros`, `dishTotals(dish): Macros`, `energyShares(m): { protein, carbs, fat } | null` (hele procenten van de calorieën, samen 100), `DETAIL_KEYS`. `macrosFor` neemt een extra waarde alleen mee als het product haar kent; `sumMacros` telt haar op over de onderdelen die haar kennen en zet haar in `incomplete` als een onderdeel haar mist |
| `macros.ts` | Verdeling van de calorieën in hele procenten: `gramsFromSplit(kcal, split): MacroGrams`, `splitFromGrams(grams): MacroSplit` (telt altijd op tot 100), `goalSplit(settings)`, `splitText(split)` (`27 / 44 / 29`), `stepPercent(pct, direction)` (stappen van 5) |
| `sleep.ts` | `sleepMinutes(bedAt, wakeAt)`, `averageMinutes(nights)` |
| `weight.ts` | `weeklyAverages(entries)`, `ratePerWeek(entries, now, weeks): number \| null`, `forecast(currentKg, goalKg, rateKgPerWeek, from): Date \| null`, `deltaKg(entries, now, days): number \| null`, `plausibleWeight(kg)` (20 tot 400 kg, `MIN_WEIGHT_KG` en `MAX_WEIGHT_KG`). Een tempo is er pas als de eerste en laatste meting zes dagen uit elkaar liggen. `latestEntry(entries)`, `recentFatPct(entries, now, days = 30)` |
| `energy.ts` | De kcal-calculator. `restingKcal({ weightKg, fatPct?, profile, now }): { kcal, formula } | null` (Katch-McArdle met vetpercentage, anders Mifflin-St Jeor), `workoutMinutes(workouts)` (gemiddelde van de laatste vijf, anders 60), `rateFor(goalType, rateKg)`, `energyPlan(input): EnergyPlan` (rust, dagelijks leven, kracht, cardio, verbruik, tekort of overschot, advies op tientallen, `steep` bij een tekort boven een kwart van het verbruik, eiwit). Tabellen `ACTIVITY`, `RATES`, `PROTEIN_PER_KG` |
| `cardio.ts` | `CARDIO` (soorten met MET per intensiteit), `cardioKcal(kind, intensity, minutes, weightKg)`, `cardioEntries(workouts, sessions): CardioEntry[]` (cardio uit trainingen en losse ritten op één rij, met `counts`), `cardioMinutes(sets)`, `isCardioItem(item)`, `cardioWeek(entries, now): { minutes, otherMinutes, kcal }` (`minutes` telt mee voor het weekdoel, `otherMinutes` zijn korte ritten), `cardioAverage(entries, now): { minutesPerWeek, netKcalPerDay } | null` (laatste vier weken, alleen het deel boven rust), `genericCardioPerDay(minutesPerWeek, weightKg)` |
| `ride.ts` | Rekenwerk voor een gps-rit, puur. Constanten: `ACCURACY_M` 30 (een slechter punt telt niet), `GOOD_ACCURACY_M` 20 (tot hier "GPS goed"), `JUMP_KMH` (fietsen 60, wandelen 15), `STOP_KMH` (fietsen 3, wandelen 1), `STOP_AFTER_MS` 5000, `SMOOTH_MS` 10000, `GAP_MS` 15000. `addFix(kind, points, fix, afterPause?)` voegt een punt toe als het meetelt en geeft anders dezelfde array terug; een punt na een handmatige pauze of na een gat krijgt `brk` ('pauze' of 'gat'). `distanceM` (haversine), `smoothKmh(points, i)`, `rideMet(kind, kmh)` (MET-tabellen uit het Compendium of Physical Activities 2011: wandelen lineair, fietsen in banden), `rideIntensity(kind, avgKmh)`, `segments(points)` (de lijn tussen twee `brk`-punten springt), `summarize(kind, points, weightKg): RideSummary` (afstand, tijd in beweging en stil, gemiddelde, snelste, snelheid nu, `motion` rijdt of stil, kcal per stuk, intensiteit en tussentijden), `splitKmh`, `fastestSplit` |
| `labs.ts` | `MARKERS` (vaste lijst bloedwaarden met een voorgestelde eenheid, zonder bereiken), `rangeState(value)` tegen het bereik van de eigen uitslag, `markerSeries`, `markerSummaries`, `hematocritAlert`, `overdueDraws`, `upcomingDraw` |
| `pressure.ts` | `averagePressure`, `recentAverage` (7 dagen), `weeklyPressure` (maandag tot zondag), `pressureAlert` (minstens 3 metingen in 7 dagen met een gemiddelde op of boven 140/90) |
| `cycle.ts` | `PHASES`, `SITES`, `nextSite(intakes)` (plek die het langst niet is gebruikt), `isActive`, `cycleBands(compounds)` (perioden per fase), `currentCycle`, `drawPlan(cycle)` (nulmeting, halverwege, na afloop). Geen lijst met middelen en geen doseeradvies |
| `bodycomp.ts` | `estimateComposition({ weightKg, impedanceOhm, heightCm, age, sex }): { fatPct; ffmKg; skeletalKg; waterPct; bmrKcal } \| null` (algemene formules: Sun 2003 en Janssen 2000), `sunFfmKg(weightKg, ohm, heightCm, sex)`, `katchMcArdleKcal(ffmKg)`, `validFat(fatPct)` (3 tot 60 telt als meting, ook voor een met de hand ingevoerd vetpercentage) |
| `impedance.ts` | `segmentsAt50(impedances): number[] \| null` (tien waarden van 20 en 100 kHz naar vijf bij 50 kHz), `handToFoot(five)`, `wholeBodyImpedance(segments): number \| null` |
| `calibration.ts` | `calibratedComposition({ weightKg, impedancesOhm, heightCm, sex }, reference): CalibratedComposition \| null` (vetvrije massa is Sun plus het verschil met het rapport; bot, water en skeletspier houden hun aandeel; spier en vet per lichaamsdeel schalen mee), `parseReference(code): ScaleReference \| null` voor een ijkcode `MM1;...` |
| `standards.ts` | Normen bij een meting, afgeleid van het ideale gewicht bij de lengte (BMI 22 man, 21,5 vrouw): `idealWeightKg(heightCm, sex)`, `compositionRows(values, heightCm, sex): NormRow[]` (standaardbereik in kg en oordeel `laag`, `standaard`, `hoog` of `uitstekend`), `barPosition(value, low, high)`, `weightControl({ weightKg, fatKg, skeletalKg }, heightCm, sex): WeightControl \| null`, `bmiClass(bmi)`, `fatClass(fatPct, sex)`, `obesity(weightKg, heightCm, sex)`, `segmentMuscleNorms(segments, heightCm, sex)`, `segmentFatNorms(fat, heightCm, sex)`. Voor een vrouw alleen gewicht en vet |

## Data (`src/data/`)

- `storage.ts`: `KeyValueStorage { getItem; setItem; removeItem }`, `memoryStorage()`, `deviceStorage` (AsyncStorage).
- Stores (zustand met persist): `useSettings` (`settings`, `update(patch)`), `useTraining` (`exercises`, `routines`, `workouts`, `active`, `startWorkout(routineId): Workout` (geeft een lopende training terug in plaats van hem te vervangen), `logSet(set)`, `finishWorkout(note?)`, `cancelWorkout()`, `saveRoutine(r)`, `deleteRoutine(id)`, `addExercise(e)`, `cardio` (ritten buiten een training, oudste eerst), `addCardio(c)`, `removeCardio(id)`, `rides` (vaste ritten), `saveRide(r)`, `deleteRide(id)`; bij het herstellen komen ingebouwde oefeningen die in de bewaarde lijst ontbreken erbij), `useNutrition` (`entries`, `foods`, `dishes`, `supplements`, `supplementLog` (per dag de ids die zijn genomen), `planned`, `addEntry(e)`, `removeEntry(id)`, `saveFood(f)`, `saveDish(d)`, `saveSupplement(s)`, `deleteSupplement(id)`, `toggleSupplement(date, id)`, `planMeal(e)`, `removePlanned(id)`, `eatPlanned(id, now)` (zet het in het logboek van vandaag en haalt het uit de planning), `copyPlannedDay(from, to)`), `useBody` (`weights`, `addWeight(e)`, `removeWeight(id)`), `useSleep` (`nights`, `upsertNight(n)`).
- Alle stores bewaren met `version: 1` en een `migrate` die versie 0 (de eerste opzet zonder versienummer, dezelfde vorm) ongemoeid laat; zonder migratie gooit zustand bewaarde gegevens weg bij een andere versie. `useSettings` heeft een `merge` die `defaultSettings` onder de bewaarde `settings` legt, zodat een later toegevoegde instelling zijn standaardwaarde krijgt. `useBody` heeft een `merge` die bewaarde gewichten buiten 20 tot 400 kg weglaat. Bewaarde tekst die geen JSON is komt via `onStorageError` bij dezelfde melding terecht als een leesfout.
- `seed.ts`: `defaultSettings`, `seedExercises`, `seedRoutines`.
- `builtinReference.ts`: een ijking die bij een eigen build in de app gezet kan worden (`EXPO_PUBLIC_SCALE_REFERENCE` in `.env.local`). De workflow op GitHub zet er geen in. `builtinReference()`, `activeReference(settings)` (een eigen code uit Instellingen gaat voor op de ingebouwde) en `setBuiltinReference(reference)` voor tests.
- `demo.ts`: `loadDemoData(now: Date)` vult alle stores met de voorbeelddata uit de ontwerpen en zet `onboarded` aan, zodat de app niet terugspringt naar de startschermen. De wekelijkse voorbeeldgewichten hebben een `fatPct`, zodat Progressie een verandering in vetpercentage toont. `clearAllData()` zet de app terug naar de staat van een verse installatie: standaardinstellingen (dus `onboarded` uit en de startschermen weer eerst), de standaardoefeningen en standaardschema's, en lege lijsten voor trainingen, maaltijden, gerechten, gewichten en nachten.
- `Gate` (`features/start/Gate.tsx`) is de poort in de hoofdlayout: wacht op het laden van de opslag, stuurt een nieuwe gebruiker naar de startschermen en toont een melding als opslaan mislukt.

- `useRide` (store `hs.rit`, onderaan `stores.ts`): de lopende rit, los van de training. `ride: ActiveRide | null` met soort, `startedAt`, `paused`, `resumePending`, `points`, `lastFix` en `closedAt`; acties `startRide(kind)` (doet niets als er al een rit loopt), `addFixes(fixes)`, `pauseRide`, `resumeRide`, `clearRide`. Een punt in een pauze telt niet, `lastFix` wel. Weggeschreven met `writeMs: RIDE_WRITE_MS` (30 s): de eerste wijziging meteen, daarna hooguit eens per 30 s de laatste stand. `flushRide()` schrijft meteen weg; dat gebeurt bij start, pauze, wissen en als de app naar de achtergrond gaat. Bij het herstellen komt een lopende rit gepauzeerd terug met `closedAt` (tijd van het laatste punt).
- `routes.ts`: elke route onder een eigen sleutel `hs.route.<id>` (`routeKey`), los van de stores: `saveRoute(id, points)`, `loadRoute(id): RidePoint[] | null`, `removeRoute(id)`, `removeAllRoutes()`. `removeCardio` verwijdert de route van die sessie, `clearAllData` wist alle routes en de lopende rit.
### Voeding: maaltijden

Een maaltijd is een `MealGroup` (`id`, `date`, `name`) in `useNutrition.groups`; de regels (`MealEntry`) wijzen er met `groupId` naar. Store-acties: `groupEntries(ids, name)`, `renameGroup`, `ungroup`, `removeGroup` en `convertToDish(ids, dish, entry)` (bewaart het gerecht, haalt de regels weg, zet één gerechtregel terug). Namen zijn maximaal 60 tekens. `features/voeding/meals.ts` bevat de afleiding voor het scherm: `dayItems` (losse regels en groepen op tijd), `entryFood`, `dishFromEntries` en `findDishByName`. Een groep met minder dan twee regels toont `dayItems` weer als losse regel. Schermdelen: `Dag` (kiesmodus), `Regel`, `Maaltijd` (uitklapbare rij) en `NaamVraag` (naamveld met de vraag bij een bestaande gerechtnaam).

## Diensten (`src/services/`)

- `bluetooth/`: dunne laag over Bluetooth LE. De app luistert; schrijven gaat alleen via `write` en alleen de keukenweegschaal gebruikt dat, voor haar aanmelding. `BluetoothService { supported; state(); scan(onDevice: (NearbyDevice) => void): () => void; listen(deviceId, onEvent: (LinkEvent) => void, serviceUUIDs?): () => void; write(deviceId, serviceUUID, characteristicUUID, bytes): Promise<void> }`. `write` schrijft met bevestiging naar een kenmerk van een open verbinding en weigert alles buiten de diensten waar `listen` om vroeg. `LinkEvent` is `connected` (met de kenmerken, nadat de abonnementen zijn aangevraagd), `notification` (bytes als `Uint8Array`), `error` (met `characteristicUUID` als één kenmerk faalt en de verbinding blijft) of `disconnected`. `index.ts` is de terugval (`supported: false`). `adapter.ts` bevat de iPhone-laag zonder native import: `createBleAdapter(manager)` met de geteste beslissingen `scanStep` (zoeken start bij elke PoweredOn, het toestandsabonnement blijft de hele scan staan), `linkGate` (wachten bij Unknown en Resetting, meteen een Nederlandse fout bij PoweredOff, Unauthorized en Unsupported) en `monitorErrorText` (alleen annuleren en verbreken genegeerd). `index.ios.ts` geeft er alleen de BleManager van react-native-ble-plx aan. Verder `bytes.ts` (hex, base64), `uuid.ts` (`FFB0` en de lange vorm gelijk), `log.ts` (`frameLog`: elk bericht met tijd, bron, apparaat, kenmerk, hex en oordeel, alleen in het geheugen; `logText` voor Delen) en `testing.ts` (`createFakeBluetooth` voor tests).
- `health/`: `HealthService { available(); requestAccess(): 'granted' | 'denied' | 'unavailable'; steps(date); activeKcal(date); sleep(from, to); weights(from, to); saveWorkout(w); saveRide(r: RideWorkout); saveWeight(e); status(): HealthStatus }`. `RideWorkout { kind, start, end, distanceKm, kcal }` is een wandel- of fietsrit als workout in Apple Health, zonder route. `mapping.ts` (puur) vertaalt HealthKit-samples naar `SleepNight` en `WeightEntry` en terug; `sync.ts` (puur) beslist wat er wordt overgenomen (`nightsToImport`, `weightsToImport`) en leest met `readHealth`. `index.ts` is de terugval (niet beschikbaar), `index.ios.ts` gebruikt @kingstinct/react-native-healthkit en leest pas als iOS zegt dat toestemming vragen niet meer nodig is.
- `location/`: `LocationService { supported(); requestPermission(): 'granted' | 'denied' | 'unavailable'; permissionState(): 'altijd' | 'bij gebruik' | 'geweigerd' | 'nog niet gevraagd' | 'geen'; start(kind); stop(); subscribe(onFixes): () => void }` voor gps-punten (`Fix`: breedte, lengte, tijd, nauwkeurigheid, snelheid). `index.ios.ts` gebruikt expo-location met een achtergrondtaak van expo-task-manager (`musclemate-rit`, gedefinieerd op moduleniveau en bij het opstarten geïmporteerd in `app/_layout.tsx`) en vraagt eerst "bij gebruik", dan "altijd". `index.ts` is de terugval (`supported: false`, `permissionState` 'geen'), `fanout.ts` verdeelt punten over ontvangers en houdt ze vast tot de eerste zich meldt, `injectable.ts` laat tests de dienst vervangen (`setLocation`), `testing.ts` heeft `fakeLocation(opts)`. Diagnose toont de toestemming als één regel.
- `scale/`: `protocol.ts` (puur): `decodeFrame(bytes): Decoded`, `parseFrame(bytes): ScaleFrame | null`, `createFrameDecoder()` (voegt Sacoma-berichten over meerdere frames samen) en `frameVerdict(decoded)` voor het log. Families: AC 27 (openScale 1534), Lefu (fitdays-lefu-scale) en Sacoma (sacoma-lib), elk met de bron bij de decoder. `ScaleFrame = live | final { impedanceOhm, impedancesOhm? } | stored`. `session.ts` (puur): regels per weging (stabiel, herhaald resultaat negeren, 8 elektrodes naar één impedantie). `ble.ts`: `bleScale(bluetooth)`. `ScaleService { scan(onDevice): () => void; measure(deviceId, onFrame: (ScaleReading) => void): { result: Promise<{ weightKg; impedanceOhm: number | null }>; cancel(): void } }`; Wegen roept `cancel` aan bij weggaan en bij Opnieuw zoeken. `index.ts` is de terugval, `index.ios.ts` gebruikt Bluetooth. `types.ts` bevat de interface, `injectable.ts` laat tests een eigen dienst inzetten.
- `kitchenScale/`: `KitchenScaleService { scan(onDevice): () => void; watch(deviceId, onWeight: (grams: number, stable: boolean) => void): () => void }` voor de keukenweegschaal KN2432LB. `protocol.ts` (puur) bevat het protocol van deze weegschaal: `encodeFrame` en `decodeFrame` (AC 42, lengte, opdracht, som), `decodeWeight` (bericht A6: grammen uit milligram, stabiel, onder nul), de twee berichten van de aanmelding (`userInfoFrame`, `appReplyFrame`), `isKitchenAdvert` (fabrikantgegevens beginnen met AC 42) en `kitchenVerdict` voor het log. De bronnen en de eigen opname staan bovenaan dat bestand. `index.ts` is de terugval (vindt niets), `index.ios.ts` (`ble.ts`) kiest apparaten op hun advertentie, verbindt alleen met de dienst FFB0 en meldt elk gewichtsbericht als grammen. Zodra de verbinding staat schrijft de app het gebruikersbericht naar FFB1 (nog één keer als de weegschaal 3 s stil blijft) en beantwoordt daarna haar functiebericht (hooguit één keer per seconde zolang ze het herhaalt). Verder schrijft de app niets. Grammen intypen kan altijd. `scale/` slaat een apparaat met deze advertentie over.
- `food/off.ts`: `parseOffProduct(json): Food | null`, `lookupBarcode(code): Promise<Food | null>`, `searchFoods(query): Promise<Food[]>`. Een merk komt zonder taalvoorvoegsel binnen en een merktag als `albert-heijn` wordt `Albert Heijn`. Suikers, verzadigd vet, vezels en zout komen mee als Open Food Facts ze geeft; een waarde die ontbreekt, leeg of negatief is blijft weg.

### Apple Health in de app

`src/features/start/healthSync.ts` haalt met `healthEnabled` aan de laatste 28 nachten, recente gewichten en de stappen en actieve energie van vandaag op: in de poort na de hydratie, als Health aangaat, bij terugkeer naar de app en bij het openen van Slaap. Een handmatige nacht of een eigen meting in dezelfde minuut wordt nooit overschreven. Stappen en energie staan alleen in het geheugen (`useHealthToday`) en verschijnen als regel op Vandaag. Een opgeslagen training (Klaar) en een opgeslagen gewicht (Wegen, handmatig) gaan op de achtergrond naar Apple Health. Niets hiervan gaat over het netwerk.

## Routes (`app/`)

| Route | Ontwerp | Scherm in `src/features` |
|---|---|---|
| `(tabs)/index` | B-Vandaag | `vandaag/Vandaag` |
| `(tabs)/training/index` | B-Schema | `training/Overzicht` |
| `(tabs)/voeding/index` | B-Voeding | `voeding/Dag` |
| `(tabs)/slaap/index` | B-Slaap | `slaap/Nacht` |
| `(tabs)/gewicht` | B-Gewicht | `lichaam/Gewicht` |
| `(tabs)/progressie/index` | B-Progressie | `progressie/Overzicht` |
| `training/schema/[id]` | B-SchemaDetail | `training/SchemaBewerken` |
| `training/oefeningen` | B-Oefeningen | `training/OefeningKiezen` |
| `training/sessie` | B-Training | `training/SetLoggen` |
| `training/rust` | B-Rust | `training/Rust` |
| `training/klaar` | B-Klaar | `training/Klaar` |
| `training/oefening/[id]` | B-Oefening | `training/Oefening` |
| `(tabs)/training/historie` | B-Historie | `training/Historie` |
| `(tabs)/training/records` | B-Records | `training/Records` |
| `training/schijven` | B-Schijven | `training/Schijven` (`?kg=` zet het doelgewicht) |
| `training/cardio` | geen ontwerp, eigen stijl | `training/Cardio`: cardio buiten een training. Een opgeslagen rit met route toont kaart (`useRoute`) en tussentijden. Stand van de week tegen het weekdoel, vaste ritten (één tik logt, met Ongedaan maken), het formulier (soort, intensiteit, minuten, optioneel afstand, eigen kcal en naam; telt mee of korte rit; bewaren als vaste rit), het weekdoel en het logboek. Het trainingsoverzicht heeft een regel "Cardio deze week". Cardio binnen een training is een oefening uit de groep Cardio in het schema: `SchemaBewerken` geeft die regel alleen minuten, `SetLoggen` toont er het cardioformulier voor (minuten, intensiteit, afstand) en gaat zonder rust door |
| `rit/bezig` | geen ontwerp in `design/`, canvas "MuscleMate rit-tracker" | `rit/Bezig`: buiten de tabs, zonder menubalk. Kaart (`RouteMap`, `live`), gps-kwaliteit, snelheid nu, afstand, tijd in beweging, gemiddelde en snelste, Pauze, Hervatten en Afronden. Stilstand staat in de toestand, de tijd loopt dan niet. Heeft de gebruiker alleen "bij gebruik" gegeven, dan houdt `expo-keep-awake` het scherm aan en staat er "Meet alleen zolang het scherm aan is". `useRideKeeper` (aangeroepen in `Gate`) luistert naar de locatiedienst en schrijft weg bij naar de achtergrond gaan |
| `rit/klaar` | idem | `rit/Klaar`: de hele route, vier waarden, kcal met uitleg, `Tussentijden`, keuze "Telt mee voor weekdoel" of "Korte rit", Opslaan (maakt een `CardioSession`, bewaart de route, stuurt de rit naar Apple Health als dat aan staat en gaat naar `training/cardio`) en Weggooien (met bevestiging). Acties in `rit/actions.ts` |
| `voeding/toevoegen` | B-Eten | `voeding/Toevoegen` (met `?plan=YYYY-MM-DD` plant hij in voor die dag in plaats van te loggen) |
| `voeding/scan` | B-Scan | `voeding/Scan` (zoekt eerst in de eigen producten op barcode, daarna bij Open Food Facts) |
| `voeding/gerecht/[id]` | B-Maaltijd | `voeding/Gerecht` (`nieuw` als id maakt een nieuw gerecht). De voedingswaarden staan in `voeding/NutrientTable` (regels uit `voeding/nutrients.ts`): eiwit, koolhydraten en vet met hun deel van de calorieën, daaronder suikers, verzadigd vet, vezels en zout voor zover bekend. Dezelfde tabel staat bij een geopende portie in `voeding/Dag` |
| `(tabs)/voeding/week` | B-VoedingWeek | `voeding/Week` |
| `(tabs)/voeding/planning` | geen ontwerp, eigen stijl | `voeding/Planning` (eten per dag inplannen voor deze en volgende week, `?dag=YYYY-MM-DD` kiest de dag) |
| `voeding/doelen` | geen ontwerp, eigen stijl | `voeding/Doelen` (kcal-doel en de verdeling over eiwit, koolhydraten en vet) |
| `voeding/calculator` | geen ontwerp, eigen stijl | `voeding/Calculator` (rekent het kcal-doel uit met `domain/energy`; keuzes worden meteen bewaard, het advies wordt pas het doel met "Neem over als doel"). Lengte, geboortejaar en geslacht komen uit `instellingen/ProfileFields`, dat ook `start/Weegschaal` gebruikt |
| `voeding/supplementen` | geen ontwerp, eigen stijl | `voeding/Supplementen` (lijst beheren; afvinken per dag staat op `voeding/Dag`) |
| `(tabs)/slaap/trend` | B-SlaapTrend | `slaap/Trend` |
| `gewicht/wegen` | B-Wegen | `lichaam/Wegen` |
| `gewicht/lichaam` | B-Lichaam | `lichaam/Samenstelling` |
| `(tabs)/progressie/gewicht` | B-ProgressieDetail | `progressie/GewichtVerloop` |
| `start/doel`, `start/health`, `start/weegschaal` | B-Start, B-Health, B-Koppelen | `start/Doel`, `start/Health`, `start/Weegschaal` |
| `instellingen` | B-Instellingen | `instellingen/Instellingen` |
| `dev/ui` | geen | galerij van alle bouwstenen, alleen in ontwikkeling |
| `diagnose` | geen | `instellingen/Diagnose` (Apple Health-status, Bluetooth-apparaten, log van elk bericht met oordeel en van elke nieuwe advertentie met fabrikantgegevens, Deel log; scanresultaten komen gebundeld om de 500 ms op het scherm) |
| `+not-found` | geen | geen scherm: elk onbekend pad gaat naar `/` (vangnet voor het artifact, dat op een onbekend pad start) |

Schermen die in het ontwerp de menubalk tonen staan binnen `(tabs)`. De tabs Training, Voeding, Slaap en Progressie zijn mappen met een eigen `_layout.tsx` zodat hun vervolgscherm de menubalk houdt en de tab actief blijft. De vier bestanden zijn gelijk en geven `TabStack` uit `src/ui` (Stack zonder kop) door, met `anchor: 'index'` zodat het overzicht onder een vervolgscherm ligt. Schermen zonder menubalk (set loggen, rust, eten toevoegen, wegen, start, instellingen) staan buiten `(tabs)` in de hoofdstack. Maak nooit een map `src/app` aan: expo-router ziet die als routemap.

### Agenda

`src/services/agenda` leest de agenda van het toestel met expo-calendar (`index.ios.ts`; `index.ts` is de variant zonder agenda voor web, het artifact en de tests). Alleen lezen, en pas na een tik op een knop. Een Google-account dat in de Agenda van iOS staat komt zo mee, zonder Google-login in de app. `src/domain/agenda.ts` bevat de regels: `rideCandidates` (afspraken van de laatste 14 dagen met het zoekwoord `settings.rideKeyword`, nog niet gelogd; een gelogde rit onthoudt de afspraak in `CardioSession.sourceId`), `daysFromAgenda` (sportdagen van de komende 7 dagen: eerst op schemanaam in de titel, dan op `settings.gymKeyword` in de volgorde van de lijst) en `applyDays`. De schermdelen zijn `AgendaRitten` bij Cardio en `AgendaSportdagen` bij Training.

Een afspraak die in tijd overlapt met een opgeslagen getrackte rit (een sessie met `routeId`) verschijnt niet meer bij de ritjes uit de agenda (`rideCandidates` in `src/domain/agenda.ts`).

### Gezondheid

Zevende tab, `app/(tabs)/gezondheid/` met `index` (drie tabbladen via `?tab=bloedwaarden|bloeddruk|kuur`), `afname`, `waarde` en `middel`; schermen in `src/features/gezondheid/`. De gegevens staan in een eigen store `useMedical` (sleutel `hs.medical`: `labs`, `planned`, `pressures`, `compounds`, `intakes`), los van de rest zodat een back-up hem kan overslaan. Er gaat niets naar Apple Health en de tab zit niet in het artifact.

Het slot: `src/services/lock` (`index.ios.ts` met expo-local-authentication, `index.ts` zonder slot voor web en tests) en `features/gezondheid/lock.ts` (`useLock`, alleen in het geheugen). `Slot.tsx` staat om de hele stack en vraagt bij het openen één keer om Face ID; op de achtergrond gaat het slot dicht. Buiten de tab staat alleen een regel op Vandaag dat Gezondheid aandacht vraagt. `CycleChart` zet kuurperiodes en bloedafnames in de grafieken van gewicht en kracht, alleen zolang het slot open is. `LineChart` kent daarvoor `times`, `bands`, `marks`, `alerts`, `second` en `zone`.

## Stijl (`src/theme/tokens.ts`)

`bg #26282B`, `panel #1D1F21`, `raised #3A3D42`, `line #3F4247`, `track #4A4E54`, `text #F3F3F1`, `muted #B9BCC1`, `dark #1D1F21`, `yellow #F2C230`, `sleep #8FB4F7`, `bar2 #6E7785`, stang `#8E9196`, kraag `#B9BCC1`. Schijven: 25 `#D9382E`, 20 `#3B7BE8`, 15 `#F2C230`, 10 `#2FA865`, 5 `#F3F3F1`, 2,5 en 1,25 `#8E9196`. Schijfjes met tekst erop gebruiken `plateChipColors(kg): { bg; fg }` met donkerdere vullingen voor leesbaarheid: 25 `#C22F26` met wit, 20 `#2B62C9` met wit, 15 `#F2C230` met `#1D1F21`, 10 `#1B7F49` met wit, 5 `#F3F3F1` met `#1D1F21`, 2,5 en 1,25 `#8E9196` met `#1D1F21`. Tekst in Barlow (400, 500, 600), grote cijfers en knoppen in Barlow Condensed (600, 700). Zijmarge 24, raakvlakken minimaal 44.

## Commando's (in `musclemate/`)

| Doel | Commando |
|---|---|
| Typecontrole | `npx tsc --noEmit` |
| Tests | `npx jest` |
| Bekijken in de browser | `npx expo start --web` |
| Statische webversie | `npx expo export --platform web` (`web.output` is `single`, zodat `dist/` als losse app met `index.html` werkt; `dist/` staat in `.gitignore`) |
| Claude-artifact | `npm run build:artifact` schrijft één zelfstandig `artifact/index.html` (export in `dist-artifact/`; beide in `.gitignore`) |
| Artifact proberen | `node musclemate/scripts/serve-artifact.mjs` vanuit de repo, of `musclemate-artifact` in `.claude/launch.json`: `/` toont het in een frame met sandbox en strenge CSP, `/hostile` via srcdoc zonder eigen origin |
| Bouwen naar een IPA | de workflow `.github/workflows/ios.yml`, zie [SIDELOAD.md](SIDELOAD.md). Een push naar `main` zet de IPA in een release met de tag `build-<commit>`. De build bevat geen ijking: de IPA is openbaar, en een ijkcode zijn iemands lichaamsgegevens. Een gebruiker plakt zijn code zelf bij Instellingen, Weegschaal |

### Artifact-editie

`EXPO_PUBLIC_HS_TARGET=artifact` zet de artifact-modus aan. Alleen `src/platform/target.ts` leest de vlag (`isArtifact()`, `artifactText(key)`); de teksten staan achter de vlag, zodat een gewone build ze bij het bouwen weglaat. In de modus gaat de eerste start van Doel direct naar Vandaag, verbergt Instellingen de koppelingen, toont Wegen meteen het formulier, zeggen zoeken en scannen dat de productdatabase er niet is, valt de keukenweegschaal weg en kopieert Diagnose het log naar het klembord in plaats van te delen. Gegevens staan in `localStorage` van de browser; lukt dat niet, dan werkt de app in het geheugen met de opslagmelding.

`build-artifact.mjs` zet alle chunks inline en laat een opstartscript eerst draaien: dat zet `__loadBundleAsync` vast op een loader die niets ophaalt (de chunks staan al in de pagina), zet het adres op `/` en vangt een geweigerde `pushState`/`replaceState` op door het zonder adres opnieuw te proberen. De letters staan als data-URI in `<style id="expo-generated-fonts">`, zodat `useFonts` meteen klaar is. In tests zet `withArtifactTarget()` uit `src/platform/testing.ts` de vlag per test aan en ruimt hem op.

Tests: `@testing-library/react-native` 14 rendert asynchroon, dus `await render(...)`. Jest draait als iOS; `jest.resolver.js` kiest voor eigen bestanden het gewone bestand naast een `.ios.ts(x)`-bestand, zodat native modules in tests niet geladen worden.
