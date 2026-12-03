import { hm, kg, nl, parseDecimal, signed } from '../format';

describe('format', () => {
  it('nl', () => {
    expect(nl(1640)).toBe('1.640');
    expect(nl(82.4, 1)).toBe('82,4');
    expect(nl(1234567)).toBe('1.234.567');
    expect(nl(-1640)).toBe('\u22121.640');
  });
  it('kg', () => {
    expect(kg(102.5)).toBe('102,5 kg');
    expect(kg(70)).toBe('70 kg');
    expect(kg(1.25)).toBe('1,25 kg');
  });
  it('hm', () => {
    expect(hm(432)).toBe('7:12');
    expect(hm(65)).toBe('1:05');
  });
  it('signed', () => {
    expect(signed(-3.7, 1)).toBe('\u22123,7');
    expect(signed(10)).toBe('+10');
    expect(signed(0)).toBe('0');
    expect(signed(-0.04, 1)).toBe('0');
  });
  it('parseDecimal', () => {
    expect(parseDecimal('82,4')).toBe(82.4);
    expect(parseDecimal('82.4')).toBe(82.4);
    expect(parseDecimal(' 70 ')).toBe(70);
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('')).toBeNull();
  });
});
