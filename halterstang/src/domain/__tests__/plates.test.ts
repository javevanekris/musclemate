import { platesPerSide } from '../plates';

describe('platesPerSide', () => {
  const all = [25, 20, 15, 10, 5, 2.5, 1.25];
  it('rekent schijven uit', () => {
    expect(platesPerSide(102.5, 20, all)).toEqual({ perSide: [25, 15, 1.25], totalKg: 102.5, exact: true });
    expect(platesPerSide(70, 20, all)).toEqual({ perSide: [25], totalKg: 70, exact: true });
    expect(platesPerSide(40, 20, [20, 10])).toEqual({ perSide: [10], totalKg: 40, exact: true });
  });
  it('rondt af naar beneden als het niet precies kan', () => {
    expect(platesPerSide(71, 20, all)).toEqual({ perSide: [25], totalKg: 70, exact: false });
    expect(platesPerSide(15, 20, all)).toEqual({ perSide: [], totalKg: 20, exact: false });
  });
  it('gebruikt een schijf zo vaak als nodig', () => {
    expect(platesPerSide(120, 20, [25]).perSide).toEqual([25, 25]);
  });
  it('slaat schijven onder 0,005 kg over in plaats van eindeloos te tellen', () => {
    expect(platesPerSide(70, 20, [0.001, 25])).toEqual({ perSide: [25], totalKg: 70, exact: true });
  });
  it('sorteert zelf, ook als de lijst ongeordend is', () => {
    expect(platesPerSide(102.5, 20, [1.25, 25, 15]).perSide).toEqual([25, 15, 1.25]);
  });
});
