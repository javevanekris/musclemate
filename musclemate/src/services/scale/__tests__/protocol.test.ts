import { fromHex } from '@/services/bluetooth/bytes';

import { createFrameDecoder, decodeFrame, frameVerdict, parseFrame } from '../protocol';

/*
 * Elk frame hieronder is een echte opname uit een van de bronnen, letterlijk overgenomen:
 * - AC 27: openScale issue/PR 1534, TaylorBIAHandlerTest.kt (ALPHA Smart Scale PRO 3 en Taylor 5331891).
 * - Lefu: github.com/dandwhelan/fitdays-lefu-scale, tests/test_protocol.py (JEETIF2421).
 * - Sacoma: github.com/ynsgnr/sacoma-lib, tests/vectors.py en tests/test_protocol_decode.py (SACOMA Ultra).
 */
const frame = (hex: string) => fromHex(hex);

// AC 27, ALPHA Smart Scale PRO 3.
const AC_LIVE = 'AC 27 00 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';
const AC_LOCKED = 'AC 27 80 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';
const AC_FINAL = 'AC 27 01 00 01 D5 01 80 69 5B 8A 00 00 00 00 00 00 24 D6 00';
const AC_FINAL_NO_IMPEDANCE = 'AC 27 01 00 00 00 01 80 69 5C 98 00 00 00 00 00 00 24 D6 19';
const AC_STORED = 'AC 27 00 6A B0 4E E1 80 68 18 F6 00 00 00 01 00 00 24 D8 1C';
// AC 27, Taylor 5331891: byte 19 draagt naast de checksum de vlag 0x20.
const TAYLOR_LOCKED = 'AC 27 80 8D 32 40 02 00 00 01 00 00 00 00 00 00 00 24 D5 3B';

// Lefu, JEETIF2421.
const LEFU_LIVE = '68000700a20100011ad0000e';
const LEFU_SETTLED = '65000700a203000119a40003';
const LEFU_RESULT =
  '52002300a76aa9a5d3250119a4000a011b0bf40c520ab90af500da0a5e0ad10959098e124de8bf36';
const LEFU_HELLO = '07001d00aab3711e1a0025010a00010000000000000000000000540000000340002e';

// Sacoma, SACOMA Ultra: het A3-resultaat komt in twee stukken van 20 bytes.
const SACOMA_A2 = '150700a2031900fae6000000000000000000001e';
const SACOMA_A3_PART0 = '01 1a 00 a3 19 00 fd 02 00 00 d3 0b 85 0b 4e 0a 74 0a f6 15';
const SACOMA_A3_PART1 = '01 1a 01 00 96 0a 0a 09 ec 09 2d 09 b6 00 00 00 00 00 00 14';
const SACOMA_A0 = '230300a000000000000000000000000000000000';

describe('AC 27 (openScale issue 1534)', () => {
  it('D5 met 69 5B 8A is live 88,97 kg, nog niet stabiel', () => {
    // De bron zet het gewicht van D5 op byte 3 en dat van D6 en D8 op byte 8 (zie het rapport).
    expect(parseFrame(frame(AC_LIVE))).toEqual({ kind: 'live', weightKg: 88.97, stable: false });
  });

  it('D5 met 0x80 op byte 2 is stabiel', () => {
    expect(parseFrame(frame(AC_LOCKED))).toEqual({ kind: 'live', weightKg: 88.97, stable: true });
  });

  it('D6 met impedantie 01 D5 op byte 4 geeft 469 ohm en het gewicht van byte 8', () => {
    expect(parseFrame(frame(AC_FINAL))).toEqual({ kind: 'final', weightKg: 88.97, impedanceOhm: 469 });
  });

  it('D6 met impedantie 0 betekent geen contact: impedantie null', () => {
    expect(parseFrame(frame(AC_FINAL_NO_IMPEDANCE))).toEqual({ kind: 'final', weightKg: 89.24, impedanceOhm: null });
  });

  it('D8 is een opgeslagen meting met Unix-tijd op byte 3', () => {
    expect(parseFrame(frame(AC_STORED))).toEqual({
      kind: 'stored',
      weightKg: 6.39,
      at: new Date(0x6ab04ee1 * 1000),
    });
  });

  it('de checksum telt alleen de onderste vijf bits van byte 19 (Taylor zet bit 5)', () => {
    expect(parseFrame(frame(TAYLOR_LOCKED))).toEqual({ kind: 'live', weightKg: 78.4, stable: true });
  });

  it('een verkeerde checksum geeft null', () => {
    const bad = frame(AC_LIVE);
    bad[19] = 0x1b;
    expect(parseFrame(bad)).toBeNull();
  });

  it('een verkeerde lengte geeft null', () => {
    expect(parseFrame(frame(AC_LIVE).slice(0, 19))).toBeNull();
    expect(parseFrame(Uint8Array.from([...frame(AC_LIVE), 0]))).toBeNull();
  });

  it('een onbekend berichttype geeft null, maar wordt wel als AC 27 herkend', () => {
    const unknown = frame(AC_LIVE);
    unknown[18] = 0xd9;
    unknown[19] = (unknown[19] & 0xe0) | (sum(unknown, 2, 18) & 0x1f);
    expect(parseFrame(unknown)).toBeNull();
    expect(decodeFrame(unknown)).toEqual({ family: 'ac27', type: 0xd9, frame: null });
  });
});

describe('Lefu 8 elektrodes (fitdays-lefu-scale)', () => {
  it('A2 met status 01 is live 72,4 kg, nog niet stabiel', () => {
    expect(parseFrame(frame(LEFU_LIVE))).toEqual({ kind: 'live', weightKg: 72.4, stable: false });
  });

  it('A2 met status 03 is stabiel', () => {
    expect(parseFrame(frame(LEFU_SETTLED))).toEqual({ kind: 'live', weightKg: 72.1, stable: true });
  });

  it('A7 van 40 bytes geeft het gewicht en tien impedanties in ohm', () => {
    expect(parseFrame(frame(LEFU_RESULT))).toEqual({
      kind: 'final',
      weightKg: 72.1,
      impedanceOhm: null,
      impedancesOhm: [28.3, 306, 315.4, 274.5, 280.5, 21.8, 265.4, 276.9, 239.3, 244.6],
    });
  });

  it('A7 met alleen nullen op de impedanties betekent geen contact', () => {
    const zero = frame(LEFU_RESULT);
    zero.fill(0, 15, 35);
    zero[39] = lefuChecksum(zero);
    expect(parseFrame(zero)).toEqual({ kind: 'final', weightKg: 72.1, impedanceOhm: null });
  });

  it('een geldig maar niet gedecodeerd bericht (AA, hallo) wordt herkend', () => {
    expect(decodeFrame(frame(LEFU_HELLO))).toEqual({ family: 'lefu', type: 0xaa, frame: null });
  });

  it('een verkeerde checksum of lengte geeft null', () => {
    const bad = frame(LEFU_LIVE);
    bad[11] ^= 1;
    expect(decodeFrame(bad)).toEqual({ family: null, type: null, frame: null });
    expect(parseFrame(frame(LEFU_LIVE).slice(0, 10))).toBeNull();
  });
});

describe('Sacoma (sacoma-lib)', () => {
  it('A2 in één frame: 64,23 kg, stabiel', () => {
    expect(parseFrame(frame(SACOMA_A2))).toEqual({ kind: 'live', weightKg: 64.23, stable: true });
  });

  it('A3 in twee stukken wordt samengevoegd tot gewicht en tien impedanties', () => {
    const decode = createFrameDecoder();
    const first = decode(frame(SACOMA_A3_PART0));
    expect(first).toEqual({ family: 'sacoma', type: 0xa3, frame: null, partial: true });
    expect(decode(frame(SACOMA_A3_PART1))).toEqual({
      family: 'sacoma',
      type: 0xa3,
      frame: {
        kind: 'final',
        weightKg: 64.77,
        impedanceOhm: null,
        impedancesOhm: [21.1, 294.9, 289.4, 267.6, 280.6, 15, 257, 254, 234.9, 248.6],
      },
    });
  });

  it('een tussendoor binnenkomend A0-frame verstoort het samenvoegen niet', () => {
    const decode = createFrameDecoder();
    decode(fromHex('0c1a00a31900ffbe0000c60b0e0aef098f0a2518'));
    expect(decode(frame(SACOMA_A0))).toEqual({ family: 'sacoma', type: 0xa0, frame: null });
    const done = decode(fromHex('0d1a01007f098b0996087809110000000000000c'));
    expect(done.frame).toEqual({
      kind: 'final',
      weightKg: 65.47,
      impedanceOhm: null,
      impedancesOhm: [19.8, 283, 279.9, 244.7, 259.7, 12.7, 244.3, 245.4, 216.8, 232.1],
    });
  });

  it('parseFrame zonder geheugen geeft null voor het eerste stuk van A3', () => {
    expect(parseFrame(frame(SACOMA_A3_PART0))).toBeNull();
  });

  it('een losse vervolgframe zonder begin geeft niets', () => {
    expect(createFrameDecoder()(frame(SACOMA_A3_PART1)).frame).toBeNull();
  });

  it('een verkeerde checksum geeft null', () => {
    const bad = frame(SACOMA_A2);
    bad[19] = 0x1f;
    expect(parseFrame(bad)).toBeNull();
  });
});

/*
 * Vlagbits in het gewicht. De Evolve EV10765 gaf op 2026-12-04 in de app 6380,8 kg bij een gewicht van ruim 89 kg:
 * de bovenste gewichtsbyte was 0x61 in plaats van 0x01. Net als bij AC 27 is het gewicht de onderste 18 bits van de
 * u24; de zes bits erboven zijn vlaggen. De frames hieronder zijn GEEN opnames: het zijn de opnames van hierboven met
 * 0x60 in de bovenste gewichtsbyte. De checksum telt vijf bits en verandert daar niet door.
 */
describe('vlagbits boven bit 18 van het gewicht tellen niet mee', () => {
  it('Lefu A2 live', () => {
    expect(parseFrame(frame('65000700a203006119a40003'))).toEqual({ kind: 'live', weightKg: 72.1, stable: true });
  });

  it('Lefu A2 met 61 5D 06 is 89,35 kg en geen 6380,806 kg', () => {
    expect(parseFrame(frame('65000700a20300615d060009'))).toEqual({ kind: 'live', weightKg: 89.35, stable: true });
  });

  it('Lefu A7 resultaat', () => {
    const flagged = '52002300a76aa9a5d3256119a4000a011b0bf40c520ab90af500da0a5e0ad10959098e124de8bf36';
    expect(parseFrame(frame(flagged))).toMatchObject({ kind: 'final', weightKg: 72.1 });
  });

  it('Sacoma A2 live', () => {
    expect(parseFrame(frame('150700a2031960fae6000000000000000000001e'))).toEqual({ kind: 'live', weightKg: 64.23, stable: true });
  });

  it('Sacoma A3 resultaat in twee stukken', () => {
    const decode = createFrameDecoder();
    decode(frame('01 1a 00 a3 19 60 fd 02 00 00 d3 0b 85 0b 4e 0a 74 0a f6 15'));
    expect(decode(frame(SACOMA_A3_PART1)).frame).toMatchObject({ kind: 'final', weightKg: 64.77 });
  });
});

describe('createFrameDecoder', () => {
  it('decodeert ook de families zonder geheugen', () => {
    const decode = createFrameDecoder();
    expect(decode(frame(AC_FINAL)).frame).toEqual({ kind: 'final', weightKg: 88.97, impedanceOhm: 469 });
    expect(decode(frame(LEFU_LIVE)).frame).toEqual({ kind: 'live', weightKg: 72.4, stable: false });
  });

  it('onzin is geen frame', () => {
    expect(createFrameDecoder()(Uint8Array.from([1, 2, 3]))).toEqual({ family: null, type: null, frame: null });
    expect(createFrameDecoder()(new Uint8Array(0))).toEqual({ family: null, type: null, frame: null });
  });
});

describe('frameVerdict', () => {
  it('beschrijft een decodeerd frame in het Nederlands', () => {
    expect(frameVerdict(decodeFrame(frame(AC_LIVE)))).toBe('AC 27 D5: live gewicht 88,97 kg, nog niet stabiel');
    expect(frameVerdict(decodeFrame(frame(AC_LOCKED)))).toBe('AC 27 D5: live gewicht 88,97 kg, stabiel');
    expect(frameVerdict(decodeFrame(frame(AC_FINAL)))).toBe('AC 27 D6: eindresultaat 88,97 kg, impedantie 469 Ω');
    expect(frameVerdict(decodeFrame(frame(AC_FINAL_NO_IMPEDANCE)))).toBe(
      'AC 27 D6: eindresultaat 89,24 kg, geen impedantie',
    );
    expect(frameVerdict(decodeFrame(frame(AC_STORED)))).toBe('AC 27 D8: opgeslagen meting 6,39 kg');
    expect(frameVerdict(decodeFrame(frame(LEFU_RESULT)))).toBe('Lefu A7: eindresultaat 72,1 kg, 10 impedanties');
  });

  it('noemt herkende maar niet gedecodeerde en onbekende frames', () => {
    expect(frameVerdict(decodeFrame(frame(LEFU_HELLO)))).toBe('Lefu AA: niet gedecodeerd');
    expect(frameVerdict({ family: 'sacoma', type: 0xa3, frame: null, partial: true })).toBe(
      'Sacoma A3: deel van een bericht, wacht op de rest',
    );
    expect(frameVerdict(decodeFrame(Uint8Array.from([1, 2, 3])))).toBe('Onbekend bericht');
  });
});

function sum(bytes: Uint8Array, from: number, to: number): number {
  let total = 0;
  for (let i = from; i <= to; i++) total += bytes[i];
  return total;
}

function lefuChecksum(bytes: Uint8Array): number {
  const type = bytes[4];
  const low = (type + sum(bytes, 5, bytes.length - 2)) & 0x1f;
  return type === 0xa2 ? low : low | 0x20;
}
