# Maaltijden Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Op het Voeding-dagscherm losse regels kiezen en ze groeperen tot een maaltijd (A) of omzetten naar een gerecht (B), plus "Bewaar als gerecht" bij een maaltijd.

**Architecture:** Een maaltijd is een `MealGroup` in de voedingsstore; een regel hoort erbij via een optioneel `groupId`. De store bewaakt de regels (minstens twee regels, één dag, een groep van één valt weg). Pure functies in `src/features/voeding/meals.ts` bouwen de daglijst en maken van regels een `Dish`. Dag krijgt een kiesmodus, een maaltijdrij en een naamvraag, in eigen bestanden.

**Tech Stack:** Expo SDK 58, React Native 0.88, expo-router, zustand met persist (`makeStore`), jest-expo met `expo-router/testing-library`. Geen nieuwe pakketten.

**Spec:** `docs/superpowers/specs/2026-12-05-maaltijden-design.md` (lees die naast dit plan).

## Global Constraints

- Werk op branch `feature/maaltijden` vanaf `main`, in een eigen worktree (`C:/Claude/musclemate-maaltijden`). Code en commando's in `musclemate/`; `ARCHITECTURE.md` en `DECISIONS.md` staan een map hoger. Eerst `npm ci` als `node_modules` ontbreekt.
- Opslag via `makeStore` (`version: 1`, `migrate: keepAsIs`). Geen migratie: oude data zonder `groups` of `groupId` laadt ongewijzigd.
- `src/data` importeert alleen uit `src/domain`, nooit uit `src/features`.
- Alles Nederlands; getallen via `nl` uit `@/domain/format`. Kleuren en maten uit `@/theme/tokens`. Raakvlakken minimaal `space.touch` (44 pt). Knoppen met `Button` (`variant="text"` voor tekstknoppen), tikvlakken met `Tap`.
- Bij A blijven de kcal en macro's van de dag precies gelijk. Bij B gelijk op afronding na.
- Na elke taak `npx tsc --noEmit` en `npx jest` groen.
- Commits in het Nederlands zoals `git log` ("Voeding: ..."), met `git -c user.name="javevanekris" -c user.email="$(git log -1 --format=%ae)" commit`, eindigend met `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Niet pushen.

## Review Focus

1. Oude bewaarde voedingsdata zonder `groups`: Dag moet laden zoals voorheen. Test in Taak 1 (`oude data zonder groups laadt met een lege lijst`).
2. Ingrediënten uit een maaltijd verwijderen tot er één over is: de maaltijd verdwijnt en die regel staat weer los. Test in Taak 1 (`een groep van één valt weg`) en Taak 3 (`laatste twee ingrediënten`).
3. Een product dat na het eten is verwijderd of gewijzigd: Gerecht maken moet de waarden van de regel houden. Test in Taak 2 (`zonder bekend product komt een product uit de regel`).
4. Een naam van alleen spaties of heel lang: Opslaan kan niet bij leeg, de naam wordt getrimd en is maximaal 60 tekens. Test in Taak 4 (`naam van spaties`).
5. Gerecht maken met een naam die al bestaat: de app vraagt "Vervangen?", en bij ja houdt het gerecht zijn id en favoriet. Test in Taak 4 (`bestaande naam vervangen`).

---

### Task 1: Opslag van maaltijden

**Files:**
- Modify: `musclemate/src/domain/types.ts` (bij `MealEntry`, regel 27)
- Modify: `musclemate/src/data/stores.ts` (`NutritionState` en `createNutritionStore`, rond regel 249-332)
- Modify: `musclemate/src/data/demo.ts` (`loadDemoData` en `clearAllData`: `groups: []` in `useNutrition.setState`)
- Test: `musclemate/src/data/__tests__/nutrition.test.ts`

**Interfaces:**
- Produces:
  - `export interface MealGroup { id: ID; date: ISODate; name: string }` in `types.ts`
  - `MealEntry` krijgt `groupId?: ID`
  - `NutritionState.groups: MealGroup[]` (bewaard, in de partialize)
  - `groupEntries: (ids: ID[], name: string) => ID | null`: nieuwe groep-id, of `null` als het niet mag
  - `renameGroup: (id: ID, name: string) => void`
  - `ungroup: (id: ID) => void`
  - `removeGroup: (id: ID) => void`: groep plus zijn regels weg
  - `convertToDish: (ids: ID[], dish: Dish, entry: Omit<MealEntry, 'id'>) => void`: bewaart het gerecht (upsert op id), haalt de regels weg en voegt `entry` toe, in één `set`

Regels voor de store:
- `groupEntries` geeft `null` als: minder dan 2 ids, een id niet bestaat, de regels niet allemaal dezelfde `date` hebben, een regel al een `groupId` heeft, of de getrimde naam leeg is. De naam wordt getrimd en op 60 tekens afgekapt (ook bij `renameGroup`; een lege naam bij `renameGroup` doet niets).
- Eén interne helper voor het weghalen van regels, gebruikt door `removeEntry` en `convertToDish`: daarna valt elke groep met minder dan 2 regels weg, en een overgebleven regel verliest zijn `groupId`.

- [ ] **Step 1: Write the failing tests** in een nieuw `describe('maaltijden', ...)` in `nutrition.test.ts`, met drie regels op dezelfde dag (`a`, `b`, `c`) en één op een andere dag (`d`):
  - `groupEntries maakt een groep met de getrimde naam`: `groupEntries(['a','b'], '  Tosti ')` geeft een id; `groups` bevat `{ id, date, name: 'Tosti' }`; `a` en `b` hebben dat `groupId`, `c` niet.
  - `groupEntries weigert minder dan twee, andere dagen, al gegroepeerd en lege naam`: vier gevallen geven `null` en laten `groups` leeg.
  - `een groep van één valt weg`: groep van `a` en `b`, `removeEntry('a')`: `groups` is leeg en `b` heeft geen `groupId`.
  - `ungroup maakt de regels los`; `renameGroup wijzigt de naam`; `removeGroup haalt groep en regels weg` (`c` blijft).
  - `convertToDish vervangt de regels door één gerechtregel`: na `convertToDish(['a','b'], dish, entry)` staat `dish` in `dishes`, `a` en `b` zijn weg, er is één nieuwe regel met `dishId: dish.id`.
  - `oude data zonder groups laadt met een lege lijst`: bewaar in `memoryStorage` een `hs.nutrition` zonder `groups` (zie hoe de bestaande hydratietests dat doen), maak de store, wacht op `whenHydrated`: `groups` is `[]` en de regels staan er.
  - Breid de bestaande test `clearAllData maakt supplementen, het logboek en de planning leeg` uit met `expect(useNutrition.getState().groups).toEqual([])`.
- [ ] **Step 2:** `npx jest src/data/__tests__/nutrition.test.ts`: de nieuwe tests falen.
- [ ] **Step 3:** Voeg types, state, acties en de partialize toe; zet `groups: []` in `loadDemoData` en `clearAllData`.
- [ ] **Step 4:** Dezelfde jest-run slaagt; daarna volledige `npx jest` en `npx tsc --noEmit`.
- [ ] **Step 5: Commit** "Voeding: maaltijden in de opslag"

---

### Task 2: Pure functies voor de daglijst en gerechten

**Files:**
- Create: `musclemate/src/features/voeding/meals.ts`
- Test: `musclemate/src/features/voeding/__tests__/meals.test.ts`

**Interfaces:**
- Consumes: `MealGroup`, `MealEntry.groupId` (Taak 1); `macrosFor`, `sumMacros`, `dishTotals` uit `@/domain/nutrition`; `dishGrams` uit `./food`.
- Produces:
  - `export type DayItem = { kind: 'entry'; entry: MealEntry } | { kind: 'group'; group: MealGroup; entries: MealEntry[]; time: string; total: Macros }`
  - `export function dayItems(entries: MealEntry[], groups: MealGroup[], date: ISODate): DayItem[]`
  - `export function entryFood(entry: MealEntry, foods: Food[], makeId: () => string): Food`
  - `export function dishFromEntries(name: string, entries: MealEntry[], foods: Food[], makeId: () => string, existing?: Dish): Dish`
  - `export function dishEntryAt(dish: Dish, date: ISODate, time: string): Omit<MealEntry, 'id'>`
  - `export function findDishByName(dishes: Dish[], name: string): Dish | undefined`

Gedrag:
- `dayItems`: alleen regels van `date`. Regels met een `groupId` van een bestaande groep komen samen in één `group`-item, op tijd gesorteerd; `time` is de vroegste tijd, `total` is `sumMacros` van die regels. Alles samen op tijd gesorteerd. Een regel met een onbekend `groupId`, of een groep met maar één regel op die dag, staat als los `entry`-item.
- `entryFood`: heeft de regel een `foodId` dat in `foods` staat, dan dat product. Anders een nieuw product: `id: makeId()`, `name` van de regel, `kcal100`, `protein100`, `carbs100`, `fat100` (en `sugar100`, `satFat100`, `fiber100`, `salt100` als de regel die waarde heeft) als waarde ÷ `grams` × 100 zonder afronding, `portionG: grams`, `unit` van de regel, `source: 'eigen'`. Een gerechtregel valt onder dit tweede geval: hij wordt één ingrediënt.
- `dishFromEntries`: ingrediënten `{ food: entryFood(e), grams: e.grams }` op tijd van de regel; `id` en `favorite` van `existing` als die er is, anders `makeId()` en `false`; naam getrimd.
- `dishEntryAt`: als `dishEntry` in `food.ts`, met de gegeven datum en tijd.
- `findDishByName`: vergelijkt getrimd en zonder hoofdletters.

- [ ] **Step 1: Write the failing tests** met een bekend product `brood` (`kcal100: 250, protein100: 9, carbs100: 45, fat100: 3`), een regel brood 70 g om 08:10 (175 kcal, 6,3 / 31,5 / 2,1) en een regel kaas zonder product, 30 g om 08:05 (110 kcal, 7,5 eiwit, 0 koolhydraten, 9 vet):
  - `dayItems groepeert op de vroegste tijd`: met een groep van brood en kaas en een losse regel om 08:07 is de volgorde groep (time `08:05`), los; `total.kcal` is 285.
  - `dayItems toont een groep van één en een onbekende groep los`.
  - `zonder bekend product komt een product uit de regel`: `macrosFor(entryFood(kaas, [], id), 30)` geeft 110 kcal, 7,5 / 0 / 9.
  - `met bekend product wordt dat product gebruikt`: `entryFood(brood, [brood], id)` is het product `brood`.
  - `dishFromEntries houdt de totalen`: `dishTotals(dishFromEntries('Tosti', [brood, kaas], [brood], id))` geeft `{ kcal: 285, protein: 13.8, carbs: 31.5, fat: 11.1 }`; de eerste ingrediënt is kaas (08:05).
  - `dishFromEntries met bestaand gerecht houdt id en favoriet`.
  - `findDishByName vindt " tosti " bij "Tosti"`.
- [ ] **Step 2:** `npx jest src/features/voeding/__tests__/meals.test.ts` faalt.
- [ ] **Step 3:** Schrijf `meals.ts`.
- [ ] **Step 4:** Test slaagt; volledige `npx jest` en `npx tsc --noEmit`.
- [ ] **Step 5: Commit** "Voeding: daglijst en gerecht uit losse regels"

---

### Task 3: Maaltijden tonen op Dag

**Files:**
- Create: `musclemate/src/features/voeding/Regel.tsx` (de `Entry`-rij uit `Dag.tsx`, verplaatst, met props voor inspringen)
- Create: `musclemate/src/features/voeding/Maaltijd.tsx` (de maaltijdrij)
- Modify: `musclemate/src/features/voeding/Dag.tsx`
- Test: `musclemate/src/features/voeding/__tests__/maaltijden.test.tsx` (zelfde opzet als `voeding.test.tsx`: `renderRouter('./app', { initialUrl: '/voeding' })`, nep-tijd, `clearAllData`, `onboarded: true`; regels en groepen via `useNutrition.setState`)

**Interfaces:**
- Consumes: `dayItems` (Taak 2); `renameGroup`, `ungroup`, `removeGroup`, `removeEntry` (Taak 1).
- Produces: `Regel` met props `{ entry: MealEntry; open: boolean; onToggle: () => void; onRemove: () => void; indent?: boolean }`. Taak 4 voegt kiesprops toe.

Gedrag:
- De lijst rendert `dayItems(all, groups, today)`. De balk bovenaan en de tekst "... eetmomenten" tellen items: een maaltijd is één blok en één eetmoment.
- Een maaltijdrij toont tijd, naam en `nl(total.kcal)` op dezelfde plek als een gewone regel, met een pijltje (`›` dicht, `⌄` open) en `accessibilityLabel` `"Tosti, 2 ingrediënten, 285 kcal"`.
- Uitgeklapt: de ingrediënten als `Regel` met `indent` (inspringing `space.lg`), elk zelf uit te klappen, en daaronder tekstknoppen "Naam wijzigen", "Groep opheffen" en "Verwijderen". De knop "Bewaar als gerecht" komt in Taak 4.
- "Verwijderen" vraagt eerst, in dezelfde vorm als de bevestiging in `Gerecht.tsx`: tekst "Tosti en 2 ingrediënten verwijderen?", knoppen "Ja, verwijder" en "Annuleren".
- "Naam wijzigen" toont een tekstveld met de huidige naam (stijl als het naamveld in `Gerecht.tsx`), "Opslaan" (uit bij lege naam) en "Annuleren".

- [ ] **Step 1: Write the failing tests:**
  - `een maaltijd staat als één rij met de totale kcal`: groep Tosti van brood (175) en kaas (110): "Tosti" en "285" zijn te zien, "Kaas" niet; het restant bovenaan is gelijk aan dat zonder groep.
  - `uitklappen toont de ingrediënten en de knoppen`.
  - `Groep opheffen zet de regels los`.
  - `Verwijderen vraagt eerst en haalt dan alles weg`: na "Verwijderen" staat "Tosti en 2 ingrediënten verwijderen?" er en zijn de regels er nog; na "Ja, verwijder" zijn groep en regels weg.
  - `laatste twee ingrediënten`: een ingrediënt verwijderen in een groep van twee laat de andere regel los staan en de rij "Tosti" verdwijnt.
  - `Naam wijzigen bewaart de nieuwe naam`.
- [ ] **Step 2:** De nieuwe tests falen.
- [ ] **Step 3:** Verplaats `Entry` naar `Regel.tsx`, schrijf `Maaltijd.tsx`, pas `Dag.tsx` aan.
- [ ] **Step 4:** Nieuwe en bestaande tests (`voeding.test.tsx`) slagen; volledige `npx jest` en `npx tsc --noEmit`.
- [ ] **Step 5: Commit** "Voeding: maaltijden op het dagscherm"

---

### Task 4: Kiezen, Maaltijd maken, Gerecht maken en Bewaar als gerecht

**Files:**
- Create: `musclemate/src/features/voeding/NaamVraag.tsx` (naamveld met de vraag bij een bestaande gerechtnaam)
- Modify: `musclemate/src/features/voeding/Dag.tsx`, `Regel.tsx`, `Maaltijd.tsx`
- Modify: `ARCHITECTURE.md` (Voeding: maaltijden en `meals.ts`), `DECISIONS.md` (de keuzes van Claude uit de spec: groep in de store, product uit de regel, gerecht niet uitpakken)
- Test: `musclemate/src/features/voeding/__tests__/maaltijden.test.tsx`

**Interfaces:**
- Consumes: `groupEntries`, `convertToDish`, `saveDish` (Taak 1); `dishFromEntries`, `dishEntryAt`, `findDishByName` (Taak 2); `newId` uit `@/data`.
- Produces: `NaamVraag` met props `{ initial?: string; checkDish?: boolean; onSave: (name: string, existing?: Dish) => void; onCancel: () => void }`. Bij `checkDish` en een naam die `findDishByName` vindt, toont hij eerst "Er is al een gerecht Tosti. Vervangen?" met "Ja, vervang" (roept `onSave(name, gevonden)`) en "Andere naam" (terug naar het veld). `Maaltijd.tsx` hergebruikt `NaamVraag` voor "Naam wijzigen".

Gedrag:
- Boven de lijst rechts een tekstknop "Selecteren", alleen als er minstens twee losse regels zijn. In de kiesmodus heeft elke losse regel een vinkvak (`accessibilityRole="checkbox"`, `accessibilityState={{ checked }}`, vak 22 pt met rand `colors.text`, gevuld als gekozen); een tik op de rij kiest in plaats van uitklappen. Maaltijdrijen zijn niet te kiezen.
- Op de plek van de knop "Eten toevoegen" staat in de kiesmodus: tekst "2 gekozen", knop "Maaltijd maken" (primary), knop "Gerecht maken" (secondary), tekstknop "Annuleren". De twee knoppen zijn uit bij minder dan 2 gekozen.
- Beide knoppen tonen `NaamVraag` met placeholder "Bijvoorbeeld Tosti" (max 60 tekens, Opslaan uit bij een getrimde lege naam). Maaltijd maken roept `groupEntries`; Gerecht maken met `checkDish` roept `convertToDish(ids, dishFromEntries(name, gekozen, foods, newId, existing), dishEntryAt(dish, today, vroegsteTijd))`. Daarna sluit de kiesmodus.
- In een uitgeklapte maaltijd staat bovenaan de knoppen "Bewaar als gerecht": `NaamVraag` met `checkDish` en de naam van de maaltijd vooraf ingevuld, dan `saveDish(dishFromEntries(...))`. De dag verandert niet; onder de knoppen staat daarna "Bewaard bij Eigen gerechten".

- [ ] **Step 1: Write the failing tests:**
  - `Maaltijd maken groepeert de gekozen regels`: Selecteren, vink brood en kaas, Maaltijd maken, typ "Tosti", Opslaan: rij "Tosti" met 285; de kiesmodus is dicht.
  - `Gerecht maken vervangt de regels door één gerecht`: na dezelfde stappen met Gerecht maken staat er één regel "Tosti" met 285 kcal, en `useNutrition.getState().dishes` bevat Tosti met twee ingrediënten.
  - `naam van spaties`: Opslaan is uit bij "   "; een naam van 70 tekens wordt op 60 bewaard.
  - `bestaande naam vervangen`: met een favoriet gerecht "Tosti" (id `t1`) toont Gerecht maken "Er is al een gerecht Tosti. Vervangen?"; na "Ja, vervang" is er één gerecht Tosti met id `t1` en `favorite: true`.
  - `Bewaar als gerecht laat de dag zoals hij is`: de maaltijd blijft staan, het gerecht is bewaard en "Bewaard bij Eigen gerechten" is te zien.
  - `Selecteren ontbreekt bij minder dan twee losse regels`.
- [ ] **Step 2:** De nieuwe tests falen.
- [ ] **Step 3:** Schrijf `NaamVraag.tsx`, de kiesmodus in `Dag.tsx`/`Regel.tsx` en "Bewaar als gerecht" in `Maaltijd.tsx`; werk de twee documenten bij.
- [ ] **Step 4:** Alle tests slagen; volledige `npx jest` en `npx tsc --noEmit`.
- [ ] **Step 5: Commit** "Voeding: maaltijd of gerecht maken van losse regels"
