import { calibratedComposition, parseReference } from '../calibration';
import type { ScaleReference, Segments } from '../types';

// Een verzonnen rapport van een verzonnen persoon; geen echte meting.
const REF: ScaleReference = {
  weightKg: 80,
  impedancesOhm: [25, 300, 295, 250, 245, 22, 270, 265.5, 225, 220.5],
  ffmKg: 64,
  boneKg: 3.4,
  waterKg: 46.9,
  skeletalKg: 36.8,
  muscle: { armLeftKg: 3.6, armRightKg: 3.7, trunkKg: 28, legLeftKg: 10.4, legRightKg: 10.6 },
  fat: { armLeftKg: 0.9, armRightKg: 0.9, trunkKg: 8.4, legLeftKg: 2.7, legRightKg: 2.7 },
};
const CODE = 'MM1;80;25,300,295,250,245,22,270,265.5,225,220.5;64;3.4;46.9;36.8;3.6,3.7,28,10.4,10.6;0.9,0.9,8.4,2.7,2.7';
const PERSON = { heightCm: 180, sex: 'm' as const };

const total = (s: Segments) => s.armLeftKg + s.armRightKg + s.trunkKg + s.legLeftKg + s.legRightKg;
const closeTo = (s: Segments, expected: Segments) => {
  (Object.keys(expected) as (keyof Segments)[]).forEach((k) => expect(s[k]).toBeCloseTo(expected[k], 6));
};

describe('parseReference', () => {
  it('leest een ijkcode', () => {
    expect(parseReference(CODE)).toEqual(REF);
  });

  it('verdraagt spaties, regeleinden en kleine letters van plakken op de telefoon', () => {
    expect(parseReference(`  mm1; 80;25,300,295,250,245,\n22,270,265.5,225,220.5;64;3.4;46.9;36.8;3.6,3.7,28,10.4,10.6;0.9,0.9,8.4,2.7,2.7 \n`)).toEqual(REF);
  });

  it('weigert een code die niet klopt', () => {
    const part = (index: number, value: string) => CODE.split(';').map((p, i) => (i === index ? value : p)).join(';');
    const bad = [
      '',
      'hallo',
      part(0, 'MM2'),
      CODE.split(';').slice(0, 8).join(';'),
      `${CODE};1`,
      part(1, 'tachtig'),
      part(1, '5'),
      part(2, '25,300,295,250,245,22,270,265.5,225'),
      part(2, '25,300,295,250,245,22,270,265.5,225,0'),
      part(3, '80'),
      part(3, '-64'),
      part(4, '30'),
      part(6, '70'),
      part(7, '3.6,3.7,28,10.4'),
      part(7, '13.6,13.7,28,10.4,10.6'),
      part(8, '0.9,0.9,18.4,2.7,2.7'),
    ];
    for (const code of bad) expect(parseReference(code)).toBeNull();
  });
});

describe('calibratedComposition', () => {
  const at = (weightKg: number, impedancesOhm: number[]) => calibratedComposition({ weightKg, impedancesOhm, ...PERSON }, REF);

  it('geeft op de meting van het rapport het rapport zelf terug', () => {
    const c = at(REF.weightKg, REF.impedancesOhm)!;
    expect(c.ffmKg).toBeCloseTo(64, 6);
    expect(c.fatPct).toBeCloseTo(20, 6);
    expect(c.waterPct).toBeCloseTo((46.9 / 80) * 100, 6);
    expect(c.boneKg).toBeCloseTo(3.4, 6);
    expect(c.muscleKg).toBeCloseTo(60.6, 6);
    expect(c.skeletalKg).toBeCloseTo(36.8, 6);
    expect(c.bmrKcal).toBeCloseTo(370 + 21.6 * 64, 6);
    closeTo(c.segments, REF.muscle);
    closeTo(c.fatSegments, REF.fat);
  });

  it('een kilo zwaarder bij dezelfde weerstand: 0,26 kg vetvrij erbij en de rest vet (Sun 2003, mannen)', () => {
    const c = at(81, REF.impedancesOhm)!;
    expect(c.ffmKg).toBeCloseTo(64.26, 6);
    expect(c.fatPct).toBeCloseTo(((81 - 64.26) / 81) * 100, 6);
    // De vaste verhoudingen van het rapport schalen mee met de vetvrije massa.
    expect(c.boneKg).toBeCloseTo(3.4 * (64.26 / 64), 6);
    expect(c.skeletalKg).toBeCloseTo(36.8 * (64.26 / 64), 6);
    expect(c.muscleKg).toBeCloseTo(c.ffmKg - c.boneKg, 6);
    expect((c.waterPct / 100) * 81).toBeCloseTo(46.9 * (64.26 / 64), 6);
  });

  it('een hogere weerstand geeft minder vetvrije massa, een lagere meer', () => {
    const higher = at(80, REF.impedancesOhm.map((z) => z * 1.05))!;
    const lower = at(80, REF.impedancesOhm.map((z) => z * 0.95))!;
    expect(higher.ffmKg).toBeLessThan(64);
    expect(lower.ffmKg).toBeGreaterThan(64);
    expect(higher.fatPct).toBeGreaterThan(20);
  });

  it('de lichaamsdelen houden samen hun aandeel in spier en vet', () => {
    const c = at(78.5, REF.impedancesOhm.map((z) => z * 1.03))!;
    expect(total(c.segments)).toBeCloseTo((total(REF.muscle) / 60.6) * c.muscleKg, 6);
    expect(total(c.fatSegments)).toBeCloseTo((total(REF.fat) / 16) * (78.5 - c.ffmKg), 6);
    // Alles even veel hoger: de verdeling over de lichaamsdelen blijft die van het rapport.
    expect(c.segments.trunkKg / c.segments.armLeftKg).toBeCloseTo(28 / 3.6, 6);
  });

  it('een lichaamsdeel met meer weerstand krijgt minder spier dan in het rapport', () => {
    const z = [...REF.impedancesOhm];
    z[1] *= 1.1; // linkerarm op 20 kHz
    z[6] *= 1.1; // linkerarm op 100 kHz
    const c = at(80, z)!;
    expect(c.segments.armLeftKg / c.segments.armRightKg).toBeCloseTo(3.6 / 1.1 / 3.7, 6);
    expect(c.segments.armLeftKg).toBeLessThan(3.6);
  });

  it('rekent voor een vrouw met de vrouwenformule', () => {
    const v = calibratedComposition({ weightKg: 81, impedancesOhm: REF.impedancesOhm, heightCm: 180, sex: 'v' }, REF)!;
    expect(v.ffmKg).toBeCloseTo(64.17, 6);
  });

  it('null zonder tien bruikbare weerstanden of bij een uitkomst die niet kan', () => {
    expect(at(80, REF.impedancesOhm.slice(0, 5))).toBeNull();
    expect(at(80, [...REF.impedancesOhm.slice(0, 9), 0])).toBeNull();
    expect(at(0, REF.impedancesOhm)).toBeNull();
    expect(calibratedComposition({ weightKg: 80, impedancesOhm: REF.impedancesOhm, heightCm: 0, sex: 'm' }, REF)).toBeNull();
    // Een vetvrije massa boven het gewicht: de weerstand van een heel ander lichaam.
    expect(at(40, REF.impedancesOhm)).toBeNull();
  });
});
