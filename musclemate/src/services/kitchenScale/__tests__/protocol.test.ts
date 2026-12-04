import { fromHex, toHex } from '@/services/bluetooth/bytes';

import {
  KITCHEN_CMD,
  appReplyFrame,
  decodeFrame,
  decodeWeight,
  encodeFrame,
  isKitchenAdvert,
  kitchenVerdict,
  userInfoFrame,
} from '../protocol';

// Zelf samengestelde berichten, geen opnames. 250 g, stabiel, geen product, gebruiker 1.
const WEIGHT_250 = 'AC 42 00 0E 00 01 00 03 D0 90 00 00 00 00 00 00 00 01 00 A6 19';

/** Gewichtsbericht met vlaggen, eenheid en milligram naar keuze; de rest staat op nul. */
const weightFrame = (flags: number, unit: number, milligrams: number) =>
  encodeFrame(KITCHEN_CMD.weight, [flags, unit, milligrams >> 16, milligrams >> 8, milligrams, 0, 0, 0, 0, 0, 0, 0, 1, 0]);

const weightOf = (bytes: Uint8Array) => {
  const frame = decodeFrame(bytes);
  return frame && decodeWeight(frame);
};

describe('encodeFrame en decodeFrame', () => {
  it('bouwt begin, type, lengte, volgnummer, gegevens, opdracht en som', () => {
    expect(toHex(encodeFrame(0xd4))).toBe('AC 42 00 00 00 D4 D4');
    expect(toHex(weightFrame(0x01, 0x00, 250000))).toBe(WEIGHT_250);
  });

  it('leest een bericht terug', () => {
    expect(decodeFrame(fromHex('AC 42 00 02 00 DB 00 A1 7E'))).toEqual({ cmd: 0xa1, data: fromHex('DB 00') });
    expect(decodeFrame(encodeFrame(0xd4))).toEqual({ cmd: 0xd4, data: new Uint8Array(0) });
  });

  it('weigert een bericht waarvan begin, type, lengte of som niet klopt', () => {
    expect(decodeFrame(fromHex('AB 42 00 00 00 D4 D4'))).toBeNull();
    expect(decodeFrame(fromHex('AC 27 00 00 00 D4 D4'))).toBeNull();
    expect(decodeFrame(fromHex('AC 42 00 01 00 D4 D5'))).toBeNull();
    expect(decodeFrame(fromHex('AC 42 00 00 00 D4 D5'))).toBeNull();
    expect(decodeFrame(fromHex(WEIGHT_250).slice(0, 20))).toBeNull();
    expect(decodeFrame(new Uint8Array(0))).toBeNull();
  });
});

describe('decodeWeight', () => {
  it('leest grammen uit milligram en de vlag voor stabiel', () => {
    expect(weightOf(fromHex(WEIGHT_250))).toEqual({ grams: 250, stable: true });
    expect(weightOf(weightFrame(0x00, 0x00, 137000))).toEqual({ grams: 137, stable: false });
    expect(weightOf(weightFrame(0x00, 0x00, 0))).toEqual({ grams: 0, stable: false });
  });

  it('maakt het gewicht negatief bij de vlag voor onder nul', () => {
    expect(weightOf(weightFrame(0x80, 0x00, 12000))).toEqual({ grams: -12, stable: false });
    expect(weightOf(weightFrame(0x81, 0x00, 12000))).toEqual({ grams: -12, stable: true });
    expect(weightOf(weightFrame(0x80, 0x00, 0))).toEqual({ grams: 0, stable: false });
  });

  it('geeft het gewicht, welke eenheid het scherm van de weegschaal ook toont', () => {
    expect(weightOf(weightFrame(0x01, 0x10, 250000))).toEqual({ grams: 250, stable: true });
    expect(weightOf(weightFrame(0x01, 0x50, 250000))).toEqual({ grams: 250, stable: true });
  });

  it('leest alleen een A6-bericht van 14 bytes', () => {
    expect(decodeWeight({ cmd: KITCHEN_CMD.funInfo, data: new Uint8Array(14) })).toBeNull();
    expect(decodeWeight({ cmd: KITCHEN_CMD.weight, data: new Uint8Array(13) })).toBeNull();
  });
});

describe('berichten van de app', () => {
  it('userInfoFrame zet tijd, tijdzone, gebruiker en nul voedingsdoelen achter elkaar', () => {
    const at = new Date(1_700_000_000_000);
    expect(toHex(userInfoFrame(at, 60, 1))).toBe('AC 42 00 0B 00 65 53 F1 00 00 3C 00 00 00 01 00 DB CC');
    expect(toHex(userInfoFrame(at, -300, 1)).slice(27, 32)).toBe('FE D4');
  });

  it('appReplyFrame antwoordt op de genoemde opdracht', () => {
    expect(toHex(appReplyFrame(KITCHEN_CMD.funInfo))).toBe('AC 42 00 02 00 A0 00 D1 73');
  });
});

describe('isKitchenAdvert', () => {
  it('herkent AC met apparaattype 42 aan het begin van de fabrikantgegevens', () => {
    expect(isKitchenAdvert(fromHex('AC 42 01 02 03 04 05 06'))).toBe(true);
    expect(isKitchenAdvert(fromHex('AC 2C 01 02 03 04 05 06'))).toBe(false);
    expect(isKitchenAdvert(fromHex('AC'))).toBe(false);
    expect(isKitchenAdvert(null)).toBe(false);
  });
});

describe('kitchenVerdict', () => {
  it('beschrijft elk bericht voor Diagnose', () => {
    expect(kitchenVerdict(decodeFrame(fromHex(WEIGHT_250)))).toBe('Keukenweegschaal: 250 g, stabiel');
    expect(kitchenVerdict(decodeFrame(weightFrame(0x80, 0x00, 12000)))).toBe('Keukenweegschaal: −12 g, nog niet stabiel');
    expect(kitchenVerdict(decodeFrame(encodeFrame(KITCHEN_CMD.funInfo, [1, 2, 3])))).toBe(
      'Keukenweegschaal: meldt zich en wacht op antwoord',
    );
    expect(kitchenVerdict(decodeFrame(fromHex('AC 42 00 02 00 DB 00 A1 7E')))).toBe(
      'Keukenweegschaal: antwoord op opdracht DB, status 0',
    );
    expect(kitchenVerdict(decodeFrame(encodeFrame(0xac, [0])))).toBe('Keukenweegschaal: bericht AC niet gedecodeerd');
    expect(kitchenVerdict(null)).toBe('Keukenweegschaal: geen geldig bericht');
  });
});
