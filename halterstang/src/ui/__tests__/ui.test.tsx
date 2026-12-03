import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { plateColor, plateHeight } from '@/theme/tokens';
import { BarChart, Barbell, EmptyState, LineChart, Row } from '@/ui';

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
