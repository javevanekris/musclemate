import { fromBase64, fromHex, toBase64, toHex } from '../bytes';
import { sameUUID, shortUUID } from '../uuid';

describe('bytes', () => {
  it('toHex schrijft hoofdletters met spaties', () => {
    expect(toHex(Uint8Array.from([0xac, 0x27, 0x00, 0x5b]))).toBe('AC 27 00 5B');
    expect(toHex(new Uint8Array(0))).toBe('');
  });

  it('fromHex leest met en zonder spaties, in beide kasten', () => {
    expect(Array.from(fromHex('AC 27 00 5b'))).toEqual([0xac, 0x27, 0x00, 0x5b]);
    expect(Array.from(fromHex('ac27005B'))).toEqual([0xac, 0x27, 0x00, 0x5b]);
  });

  it('fromHex weigert een oneven aantal tekens of iets dat geen hex is', () => {
    expect(() => fromHex('AC 2')).toThrow();
    expect(() => fromHex('ZZ')).toThrow();
  });

  it('fromBase64 levert de bytes van een melding', () => {
    expect(Array.from(fromBase64('rCcA'))).toEqual([0xac, 0x27, 0x00]);
    expect(Array.from(fromBase64('rCc='))).toEqual([0xac, 0x27]);
    expect(Array.from(fromBase64('rA=='))).toEqual([0xac]);
    expect(Array.from(fromBase64(''))).toEqual([]);
  });

  it('toBase64 schrijft bytes zoals fromBase64 ze leest, met opvulling', () => {
    expect(toBase64(Uint8Array.from([0xac, 0x27, 0x00]))).toBe('rCcA');
    expect(toBase64(Uint8Array.from([0xac, 0x27]))).toBe('rCc=');
    expect(toBase64(Uint8Array.from([0xac]))).toBe('rA==');
    expect(toBase64(new Uint8Array(0))).toBe('');
    const frame = 'AC 27 00 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';
    expect(toBase64(fromHex(frame))).toBe('rCcAaVuKAgAwAQAAAAAAAAAk1Ro=');
    expect(toHex(fromBase64(toBase64(fromHex('FF FE FD FC FB'))))).toBe('FF FE FD FC FB');
  });

  it('fromBase64 en toHex samen op een echt frame', () => {
    // "AC 27 00 69 5B 8A ..." uit openScale issue 1534, als base64.
    const hex = 'AC 27 00 69 5B 8A 02 00 30 01 00 00 00 00 00 00 00 24 D5 1A';
    expect(toHex(fromBase64('rCcAaVuKAgAwAQAAAAAAAAAk1Ro='))).toBe(hex);
  });
});

describe('uuid', () => {
  it('kort een Bluetooth-basis-UUID in tot vier tekens', () => {
    expect(shortUUID('0000ffb0-0000-1000-8000-00805f9b34fb')).toBe('FFB0');
    expect(shortUUID('0000FFB2-0000-1000-8000-00805F9B34FB')).toBe('FFB2');
    expect(shortUUID('ffb0')).toBe('FFB0');
  });

  it('laat een eigen 128-bits UUID heel, in hoofdletters', () => {
    expect(shortUUID('6e400001-b5a3-f393-e0a9-e50e24dcca9e')).toBe('6E400001-B5A3-F393-E0A9-E50E24DCCA9E');
  });

  it('sameUUID vergelijkt kort en lang', () => {
    expect(sameUUID('FFB0', '0000ffb0-0000-1000-8000-00805f9b34fb')).toBe(true);
    expect(sameUUID('FFB0', 'FFB2')).toBe(false);
  });
});
