import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { plateChipColors, plateColor, plateHeight } from '@/theme/tokens';
import { BarChart, Barbell, Cond, EmptyState, LineChart, PlateChip, Row, Stepper, Toggle } from '@/ui';

// @testing-library/react-native 14: render is async.

describe('Barbell', () => {
  it('tekent elke schijf aan beide kanten', async () => {
    await render(<Barbell perSide={[25, 15, 1.25]} />);
    expect(screen.getAllByTestId('plate')).toHaveLength(6);
  });

  it('geeft elke schijf de kleur en hoogte uit tokens', async () => {
    await render(<Barbell perSide={[25, 1.25]} height={140} />);
    const [heavy, light] = screen.getAllByTestId('plate').map((p) => StyleSheet.flatten(p.props.style));
    expect(heavy.backgroundColor).toBe(plateColor(25));
    expect(light.backgroundColor).toBe(plateColor(1.25));
    expect(light.height / heavy.height).toBeCloseTo(plateHeight(1.25) / plateHeight(25), 5);
  });

  it('tekent een lege stang zonder schijven', async () => {
    await render(<Barbell perSide={[]} />);
    expect(screen.queryAllByTestId('plate')).toHaveLength(0);
    expect(screen.getByLabelText('Lege halterstang')).toBeTruthy();
  });
});

describe('Row', () => {
  it('toont label en waarde', async () => {
    await render(<Row label="Stang" value="20 kg" />);
    expect(screen.getByText('Stang')).toBeTruthy();
    expect(screen.getByText('20 kg')).toBeTruthy();
  });
});

describe('EmptyState', () => {
  it('toont de titel', async () => {
    await render(<EmptyState title="Nog geen metingen" hint="Weeg je om te beginnen" />);
    expect(screen.getByText('Nog geen metingen')).toBeTruthy();
    expect(screen.getByText('Weeg je om te beginnen')).toBeTruthy();
  });
});

describe('plateColor en plateHeight', () => {
  it('volgen de stijl uit ARCHITECTURE.md', () => {
    expect(plateColor(25)).toBe('#D9382E');
    expect(plateColor(10)).toBe('#2FA865');
    expect(plateColor(1.25)).toBe('#8E9196');
    expect(plateHeight(25)).toBe(1);
    expect(plateHeight(20)).toBe(0.92);
    expect(plateHeight(2.5)).toBe(0.42);
    expect(plateHeight(1.25)).toBe(0.36);
  });
});

describe('plateChipColors', () => {
  it('geeft donkerdere vullingen met leesbare tekst', () => {
    expect(plateChipColors(25)).toEqual({ bg: '#C22F26', fg: '#FFFFFF' });
    expect(plateChipColors(20)).toEqual({ bg: '#2B62C9', fg: '#FFFFFF' });
    expect(plateChipColors(15)).toEqual({ bg: '#F2C230', fg: '#1D1F21' });
    expect(plateChipColors(10)).toEqual({ bg: '#1B7F49', fg: '#FFFFFF' });
    expect(plateChipColors(5)).toEqual({ bg: '#F3F3F1', fg: '#1D1F21' });
    expect(plateChipColors(2.5)).toEqual({ bg: '#8E9196', fg: '#1D1F21' });
    expect(plateChipColors(1.25)).toEqual({ bg: '#8E9196', fg: '#1D1F21' });
  });

  it('geeft elk ander gewicht het grijze paar', () => {
    for (const kg of [0, 7.5, 30, 0.5, NaN]) {
      expect(plateChipColors(kg)).toEqual({ bg: '#8E9196', fg: '#1D1F21' });
    }
  });
});

describe('PlateChip', () => {
  it('gebruikt plateChipColors voor vulling en tekst', async () => {
    await render(<PlateChip kg={20} />);
    const chip = screen.getByLabelText('20 kg');
    expect(StyleSheet.flatten(chip.props.style).backgroundColor).toBe('#2B62C9');
    expect(StyleSheet.flatten(screen.getByText('20').props.style).color).toBe('#FFFFFF');
  });
});

describe('grafieken zonder gegevens', () => {
  it('LineChart en BarChart tekenen zonder NaN', async () => {
    const { toJSON } = await render(
      <>
        <LineChart values={[]} width={366} height={80} goal={80} forecastTo={78} />
        <LineChart values={[82.4]} width={366} height={80} />
        <BarChart bars={[{ label: 'ma', value: null }]} width={366} height={150} goal={2400} />
        <BarChart bars={[]} width={366} height={150} />
      </>,
    );
    expect(JSON.stringify(toJSON())).not.toContain('NaN');
  });
});

describe('Stepper typen', () => {
  it('tik op het getal opent een invoerveld en geeft de tekst door aan onEdit', async () => {
    const onEdit = jest.fn();
    await render(
      <Stepper label="Gewicht" value="70 kg" minusLabel="−2,5" plusLabel="+2,5" onMinus={() => undefined} onPlus={() => undefined} onEdit={onEdit} inputMode="decimal" />,
    );
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    const input = screen.getByLabelText('Gewicht');
    expect(input.props.value).toBe('70');
    await fireEvent.changeText(input, '72,5');
    await fireEvent(input, 'submitEditing');
    await fireEvent(input, 'blur');
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(onEdit).toHaveBeenCalledWith('72,5');
    expect(screen.queryByLabelText('Gewicht')).toBeNull();
  });

  it('zonder onEdit is het getal niet aantikbaar', async () => {
    await render(<Stepper label="Gewicht" value="70 kg" minusLabel="−2,5" plusLabel="+2,5" onMinus={() => undefined} onPlus={() => undefined} />);
    expect(screen.queryByLabelText('Gewicht typen')).toBeNull();
  });
});

describe('Toggle', () => {
  it('meldt of hij gekozen is', async () => {
    const onPress = jest.fn();
    await render(<Toggle label="do" accessibilityLabel="donderdag" selected onPress={onPress} />);
    const toggle = screen.getByLabelText('donderdag');
    expect(toggle).toBeSelected();
    await fireEvent.press(toggle);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Cond: grote tekst wordt op de iPhone niet afgesneden', () => {
  const styleOf = async (size: number, style?: object) => {
    await render(
      <Cond size={size} style={style} testID="cond">
        8:15
      </Cond>,
    );
    return StyleSheet.flatten(screen.getByTestId('cond').props.style);
  };

  it('krijgt de volle regelhoogte van het lettertype en trekt de ruimte met marges terug', async () => {
    // iOS zet tekst onderin de regel: bij regelhoogte 102 viel de bovenkant van cijfers van 120 buiten beeld.
    const big = await styleOf(120);
    expect(big.lineHeight).toBe(144);
    expect(big.marginTop).toBe(-21);
    expect(big.marginBottom).toBe(-21);
  });

  it('houdt een eigen marge van de aanroeper erbij', async () => {
    const titled = await styleOf(56, { marginTop: 10 });
    expect(titled.lineHeight).toBe(67);
    expect(titled.marginTop).toBe(10 - 7.5);
    expect(titled.marginBottom).toBe(-7.5);
  });

  it('laat kleine tekst zoals hij was', async () => {
    const small = await styleOf(30);
    expect(small.lineHeight).toBe(35);
    expect(small.marginTop).toBeUndefined();
  });
});
