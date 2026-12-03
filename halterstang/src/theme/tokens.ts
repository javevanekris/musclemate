// Stijl uit ARCHITECTURE.md ("Stijl"). Nieuwe kleuren of lettertypes horen hier niet bij te komen.

export const colors = {
  bg: '#26282B',
  panel: '#1D1F21',
  raised: '#3A3D42',
  line: '#3F4247',
  track: '#4A4E54',
  text: '#F3F3F1',
  muted: '#B9BCC1',
  dark: '#1D1F21',
  yellow: '#F2C230',
  sleep: '#8FB4F7',
  bar2: '#6E7785',
  stang: '#8E9196',
  kraag: '#B9BCC1',
} as const;

// Namen zoals @expo-google-fonts/barlow en /barlow-condensed ze registreren (zie app/_layout.tsx).
export const fonts = {
  body: {
    400: 'Barlow_400Regular',
    500: 'Barlow_500Medium',
    600: 'Barlow_600SemiBold',
  },
  cond: {
    600: 'BarlowCondensed_600SemiBold',
    700: 'BarlowCondensed_700Bold',
  },
} as const;

export type BodyWeight = keyof typeof fonts.body;
export type CondWeight = keyof typeof fonts.cond;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  /** Zijmarge van elk scherm. */
  side: 24,
  /** Minimale maat van een raakvlak. */
  touch: 44,
} as const;

export const radius = {
  bar: 2,
  button: 10,
  chip: 22,
} as const;

export const tokens = { colors, fonts, space, radius } as const;

type PlateStyle = { kg: number; color: string; height: number };

// Van zwaar naar licht. height is het deel van de beschikbare hoogte.
const plateStyles: readonly PlateStyle[] = [
  { kg: 25, color: '#D9382E', height: 1 },
  { kg: 20, color: '#3B7BE8', height: 0.92 },
  { kg: 15, color: '#F2C230', height: 0.8 },
  { kg: 10, color: '#2FA865', height: 0.66 },
  { kg: 5, color: '#F3F3F1', height: 0.5 },
  { kg: 2.5, color: '#8E9196', height: 0.42 },
  { kg: 1.25, color: '#8E9196', height: 0.36 },
];

// Een schijf die niet in de lijst staat krijgt de stijl van de zwaarste bekende schijf die niet zwaarder is,
// of van de lichtste als hij nog lichter is.
function plateStyle(kg: number): PlateStyle {
  return plateStyles.find((p) => p.kg <= kg) ?? plateStyles[plateStyles.length - 1];
}

/** Kleur van een halterschijf. */
export function plateColor(kg: number): string {
  return plateStyle(kg).color;
}

/** Hoogte van een halterschijf als deel (0..1) van de beschikbare hoogte. */
export function plateHeight(kg: number): number {
  return plateStyle(kg).height;
}
