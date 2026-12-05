import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { nl } from '@/domain/format';

import { NumberRow } from '../NumberRow';

const ERROR = 'Vul een heel getal in';

function setup(onCommit: (text: string) => boolean) {
  return render(<NumberRow label="Calorieën" unit="kcal" value="2.400" error={ERROR} onCommit={onCommit} />);
}

/** Een rij met een echte opgeslagen waarde, zoals Instellingen: 500 tot 10.000. */
function Stored({ log }: { log: { kcal: number } }) {
  const [kcal, setKcal] = useState(log.kcal);
  return (
    <NumberRow
      label="Calorieën"
      value={nl(kcal)}
      error={ERROR}
      onCommit={(text) => {
        const n = Number(text.replace(/\./g, ''));
        if (!(Number.isInteger(n) && n >= 500 && n <= 10000)) return false;
        log.kcal = n;
        setKcal(n);
        return true;
      }}
    />
  );
}

describe('NumberRow typen', () => {
  it('bewaart een geldige waarde terwijl je typt, zonder blur of klaar', async () => {
    const onCommit = jest.fn(() => true);
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2600');
    expect(onCommit).toHaveBeenCalledWith('2600');
    // Het veld blijft de getypte tekst tonen.
    expect(screen.getByLabelText('Calorieën').props.value).toBe('2600');
  });

  it('bewaart niets en toont niets bij een ongeldige waarde tijdens het typen', async () => {
    const onCommit = jest.fn((text: string) => text !== '3x');
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '3x');
    expect(screen.queryByText(ERROR)).toBeNull();
    // De aanroeper bewaart bij false niets (onCommit meldt false): de enige geslaagde aanroep zou een bewaring zijn.
    expect(onCommit.mock.results.every((r) => r.value === false)).toBe(true);
  });

  it('toont de foutmelding pas bij blur', async () => {
    await setup((text) => text !== '3x');
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '3x');
    expect(screen.queryByText(ERROR)).toBeNull();
    await fireEvent(input, 'blur');
    expect(screen.getByText(ERROR)).toBeTruthy();
    expect(screen.getByLabelText('Calorieën').props.value).toBe('2.400');
  });

  it('verwerkt een geldige waarde niet nog een keer bij blur', async () => {
    const onCommit = jest.fn(() => true);
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2600');
    await fireEvent(input, 'blur');
    await fireEvent(input, 'submitEditing');
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(ERROR)).toBeNull();
  });

  it('wist de foutmelding zodra de tekst weer geldig is', async () => {
    await setup((text) => text === '2600');
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, 'x');
    await fireEvent(input, 'blur');
    expect(screen.getByText(ERROR)).toBeTruthy();
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2600');
    expect(screen.queryByText(ERROR)).toBeNull();
  });
});

describe('ongeldige eindtekst', () => {
  it('zet de waarde van vóór het typen terug: 2.400, typ 25000, verlaat het veld', async () => {
    const log = { kcal: 2400 };
    await render(<Stored log={log} />);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    for (const text of ['2', '25', '250', '2500', '25000']) await fireEvent.changeText(input, text);
    // Tijdens het typen is "2500" bewaard.
    expect(log.kcal).toBe(2500);
    await fireEvent(input, 'blur');
    expect(log.kcal).toBe(2400);
    expect(screen.getByText(ERROR)).toBeTruthy();
    expect(screen.getByLabelText('Calorieën').props.value).toBe('2.400');
  });

  it('zet de waarde ook terug bij klaar op het toetsenbord', async () => {
    const log = { kcal: 2400 };
    await render(<Stored log={log} />);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2500');
    await fireEvent.changeText(input, '25000');
    await fireEvent(input, 'submitEditing');
    expect(log.kcal).toBe(2400);
  });

  it('bewaart een geldige tekst ook als het veld zonder blur verdwijnt', async () => {
    const log = { kcal: 2400 };
    const view = await render(<Stored log={log} />);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2500');
    await view.unmount();
    expect(log.kcal).toBe(2500);
  });

  it('zet de oude waarde terug als het veld met een ongeldige tekst verdwijnt', async () => {
    const log = { kcal: 2400 };
    const view = await render(<Stored log={log} />);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2500');
    await fireEvent.changeText(input, '25000');
    await view.unmount();
    expect(log.kcal).toBe(2400);
  });
});

describe('terugzetten', () => {
  /** Slaapdoel: opgeslagen 465 minuten (7,75 uur), getoond als "7,8". */
  function Sleep({ log }: { log: { min: number } }) {
    const [min, setMin] = useState(log.min);
    return (
      <NumberRow
        label="Slaap"
        value={(min / 60).toFixed(1).replace('.', ',')}
        error={ERROR}
        onCommit={(text) => {
          const n = Number(text.replace(',', '.'));
          if (!(n > 0 && n <= 16)) return false;
          log.min = Math.round(n * 10) * 6;
          setMin(log.min);
          return true;
        }}
      />
    );
  }

  it('zet niets terug als er tijdens het typen niets is bewaard: 465 minuten blijft 465', async () => {
    const log = { min: 465 };
    await render(<Sleep log={log} />);
    const input = screen.getByLabelText('Slaap');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, 'veel');
    await fireEvent(input, 'blur');
    expect(log.min).toBe(465);
    expect(screen.getByText(ERROR)).toBeTruthy();
  });
});

describe('gevonden bugs', () => {
  it('aantikken en weer verlaten zonder te typen bewaart niets', async () => {
    const onCommit = jest.fn(() => false);
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent(input, 'blur');
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.queryByText(ERROR)).toBeNull();
  });
});
