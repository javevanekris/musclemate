import { fanout } from '../fanout';
import type { Fix } from '../types';

const fix = (t: number): Fix => ({ lat: 52, lon: 5, t, acc: 5, kmh: null });

describe('fanout', () => {
  it('bewaart punten zonder ontvanger en geeft ze aan de eerste die zich aanmeldt', () => {
    const f = fanout();
    f.emit([fix(1)]);
    f.emit([fix(2)]);
    const got: Fix[][] = [];
    f.subscribe((x) => got.push(x));
    expect(got).toEqual([[fix(1), fix(2)]]);
  });

  it('geeft wachtende punten maar één keer door', () => {
    const f = fanout();
    f.emit([fix(1)]);
    f.subscribe(() => undefined);
    const second: Fix[][] = [];
    f.subscribe((x) => second.push(x));
    expect(second).toEqual([]);
  });

  it('stuurt nieuwe punten naar alle ontvangers en niet meer naar wie zich afmeldde', () => {
    const f = fanout();
    const a: Fix[][] = [];
    const b: Fix[][] = [];
    const offA = f.subscribe((x) => a.push(x));
    f.subscribe((x) => b.push(x));
    f.emit([fix(1)]);
    offA();
    f.emit([fix(2)]);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(2);
  });

  it('houdt na afmelden van de laatste ontvanger weer punten vast', () => {
    const f = fanout();
    f.subscribe(() => undefined)();
    f.emit([fix(1)]);
    const got: Fix[][] = [];
    f.subscribe((x) => got.push(x));
    expect(got).toEqual([[fix(1)]]);
  });
});
