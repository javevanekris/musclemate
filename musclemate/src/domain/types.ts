import type { Split } from './ride';

export type ID = string;
export type ISODate = string;      // 'YYYY-MM-DD', lokale tijd
export type ISODateTime = string;  // Date.toISOString()
/** 'cardio' is geen spiergroep, wel een groep in de oefeningenlijst: zo staat cardio als onderdeel in een schema. */
export type Muscle = 'borst' | 'rug' | 'benen' | 'schouders' | 'armen' | 'core' | 'cardio';
export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'lichaamsgewicht';
export interface Exercise { id: ID; name: string; muscle: Muscle; equipment: Equipment; incrementKg: number; custom?: boolean; cardioKind?: CardioKind }
/** Een cardio-onderdeel heeft `minutes` en verder één set zonder herhalingen of gewicht. */
export interface RoutineItem { exerciseId: ID; sets: number; reps: number; weightKg: number; minutes?: number }
export interface Routine { id: ID; name: string; weekday: 1|2|3|4|5|6|7|null; restSec: number; items: RoutineItem[] } // 1 = maandag
/** planKg: het gewicht dat het schema voor deze set vroeg, om later te zien of het schema sindsdien is aangepast. */
/** Met `cardio` is de set een cardioblok: gewicht en herhalingen zijn dan 0 en tellen nergens mee. */
export interface LoggedSet { exerciseId: ID; weightKg: number; reps: number; doneAt: ISODateTime; planKg?: number; cardio?: CardioBlock }
export interface Workout { id: ID; routineId: ID | null; name: string; startedAt: ISODateTime; finishedAt: ISODateTime | null; sets: LoggedSet[]; note?: string }
/** Extra voedingswaarden in gram: suikers, verzadigd vet, vezels en zout. */
export type DetailKey = 'sugar' | 'satFat' | 'fiber' | 'salt';
/**
 * Een extra waarde die ontbreekt is onbekend, niet nul. `incomplete` noemt de waarden die niet van elk onderdeel
 * bekend zijn: de som is dan een ondergrens.
 */
export interface Macros { kcal: number; protein: number; carbs: number; fat: number; sugar?: number; satFat?: number; fiber?: number; salt?: number; incomplete?: DetailKey[] }
/** Eenheid van een hoeveelheid eten. Zonder eenheid is het gram. Bij 'ml' gelden de waarden per 100 ml en staat in `grams` en `portionG` het aantal milliliter. */
export type AmountUnit = 'g' | 'ml';
export interface Food { id: ID; name: string; brand?: string; kcal100: number; protein100: number; carbs100: number; fat100: number; sugar100?: number; satFat100?: number; fiber100?: number; salt100?: number; portionG: number; unit?: AmountUnit; barcode?: string; source: 'eigen' | 'openfoodfacts' }
export interface MealEntry extends Macros { id: ID; date: ISODate; time: string; name: string; grams: number; unit?: AmountUnit; foodId?: ID; dishId?: ID; groupId?: ID } // time 'HH:mm'
/** Een naam voor regels van één dag die samen één maaltijd zijn. De regels wijzen er met `groupId` naar. */
export interface MealGroup { id: ID; date: ISODate; name: string }
export interface Dish { id: ID; name: string; favorite: boolean; ingredients: { food: Food; grams: number }[] }
/** Een maaltijd die voor een dag is ingepland: dezelfde vorm als MealEntry, zonder tijd. */
export interface PlannedMeal extends Macros { id: ID; date: ISODate; name: string; grams: number; unit?: AmountUnit; foodId?: ID; dishId?: ID }
export type SupplementMoment = 'ochtend' | 'voor training' | 'na training' | 'avond';
/** dose is vrije tekst ("5 g", "2 capsules"). Supplementen tellen nooit mee in kcal of macro's. */
export interface Supplement { id: ID; name: string; dose: string; moment: SupplementMoment }
export interface Segments { armLeftKg: number; armRightKg: number; trunkKg: number; legLeftKg: number; legRightKg: number }
export interface WeightEntry { id: ID; at: ISODateTime; weightKg: number; fatPct?: number; muscleKg?: number; skeletalKg?: number; waterPct?: number; boneKg?: number; bmrKcal?: number; impedanceOhm?: number; impedancesOhm?: number[]; segments?: Segments; fatSegments?: Segments; source: 'weegschaal' | 'handmatig' | 'health' }
export interface SleepNight { date: ISODate; bedAt: ISODateTime; wakeAt: ISODateTime; minutes: number; source: 'health' | 'handmatig' } // date = dag van opstaan
export type GoalType = 'afvallen' | 'opbouwen' | 'behouden';
export type CardioKind = 'wandelen' | 'hardlopen' | 'fietsen' | 'roeien' | 'crosstrainer' | 'zwemmen' | 'traplopen' | 'anders';
export type Intensity = 'rustig' | 'gemiddeld' | 'zwaar';
/** Soorten rit die met gps gemeten worden. */
export type RideKind = Extract<CardioKind, 'wandelen' | 'fietsen'>;
/** Eén meting van iOS. t in ms sinds epoch, acc in meters, kmh null als iOS geen snelheid gaf. */
export interface Fix { lat: number; lon: number; t: number; acc: number; kmh: number | null }
/** Een stuk cardio. `kcal` is het verbruik tijdens het blok: de schatting van toen, of wat je zelf invulde. */
export interface CardioBlock { kind: CardioKind; intensity: Intensity; minutes: number; distanceKm?: number; kcal: number }
/** Cardio buiten een training, zoals een fietsrit. `counts: false` is een korte rit die los staat van het weekdoel. */
/** sourceId: de agenda-afspraak waar de sessie uit komt, zodat dezelfde afspraak niet twee keer wordt gelogd. */
export interface CardioSession extends CardioBlock { id: ID; at: ISODateTime; name?: string; counts?: boolean; sourceId?: string; routeId?: ID; movingSec?: number; stoppedSec?: number; maxKmh?: number; splits?: Split[] }
/** Een vaste rit die je met één tik logt. */
export interface Ride { id: ID; name: string; kind: CardioKind; intensity: Intensity; minutes: number; counts: boolean }
// Gezondheid: bloedwaarden, bloeddruk en kuur. Deze gegevens staan in een eigen store en gaan nergens anders heen.
/** Eén waarde van een uitslag, met het referentiebereik dat op die uitslag zelf staat. */
export interface LabValue { key: string; name: string; value: number; unit: string; low?: number; high?: number }
export interface LabDraw { id: ID; date: ISODate; lab?: string; values: LabValue[] }
export interface PlannedDraw { id: ID; date: ISODate; label: string }
export type Arm = 'links' | 'rechts';
export interface Pressure { id: ID; at: ISODateTime; systolic: number; diastolic: number; pulse?: number; arm?: Arm }
export type Phase = 'kuur' | 'pct' | 'cruise';
/** dose en frequency zijn vrije tekst, zoals je ze zelf noteert. Zonder end loopt het middel door. */
export interface Compound { id: ID; name: string; dose: string; frequency: string; start: ISODate; end?: ISODate; phase: Phase; injectable: boolean }
export interface Intake { id: ID; at: ISODateTime; compoundId: ID; site?: string }
/** Hoe actief het dagelijks leven is, zonder sport. */
export type ActivityLevel = 'zittend' | 'licht' | 'actief' | 'zwaar';
/** Een rapport van de app van de fabrikant als ankerpunt voor de berekening, zie domain/calibration.ts. */
export interface ScaleReference { weightKg: number; impedancesOhm: number[]; ffmKg: number; boneKg: number; waterKg: number; skeletalKg: number; muscle: Segments; fat: Segments }
export interface Profile { heightCm: number | null; birthYear: number | null; sex: 'm' | 'v' | null }
export interface Settings {
  onboarded: boolean; goalType: GoalType;
  goalKcal: number; goalProteinG: number; goalCarbsG: number; goalFatG: number;
  goalWeightKg: number | null; goalSleepMin: number; bedtimeGoal: string; workoutsPerWeek: number;
  /** Voor de kcal-calculator: dagelijks leven, tempo in kg per week (zonder teken) en cardio per week als er geen logboek is. */
  activity: ActivityLevel; goalRateKg: number; cardioMinPerWeek: number;
  /** Weekdoel voor cardio in minuten; korte ritten tellen daar niet in mee. */
  cardioGoalMin: number;
  /** Woord in de titel waaraan een rit in de agenda te herkennen is; leeg toont elke afspraak. */
  rideKeyword: string;
  /** Woord in de titel waaraan een sportdag in de agenda te herkennen is als de naam van het schema er niet in staat. */
  gymKeyword: string;
  barKg: number; platesKg: number[]; restSec: number;
  healthEnabled: boolean; scale: { id: string; name: string } | null; profile: Profile; scaleReference: ScaleReference | null;
}
