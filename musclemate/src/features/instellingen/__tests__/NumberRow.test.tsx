import { fireEvent, render, screen } from '@testing-library/react-native';

import { NumberRow } from '../NumberRow';

const ERROR = 'Vul een heel getal in';

function setup(onCommit: (text: string) => boolean) {
  return render(<NumberRow label="Calorieën" unit="kcal" value="2.400" error={ERROR} onCommit={onCommit} />);
}

describe('NumberRow typen', () => {
  it('bewaart een geldige waarde pas bij klaar op het toetsenbord, niet tijdens het typen', async () => {
    const onCommit = jest.fn(() => true);
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2600');
    expect(onCommit).not.toHaveBeenCalled();
    // Het veld blijft de getypte tekst tonen.
    expect(screen.getByLabelText('Calorieën').props.value).toBe('2600');
    await fireEvent(input, 'submitEditing');
    expect(onCommit).toHaveBeenCalledTimes(1);
    expect(onCommit).toHaveBeenCalledWith('2600');
  });

  it('bewaart een geldige waarde ook bij verlaten van het veld', async () => {
    const onCommit = jest.fn(() => true);
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '2600');
    await fireEvent(input, 'blur');
    expect(onCommit).toHaveBeenCalledWith('2600');
  });

  it('bewaart niets en toont niets bij een ongeldige waarde tijdens het typen', async () => {
    const onCommit = jest.fn((text: string) => text !== '3x');
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    await fireEvent.changeText(input, '3x');
    expect(screen.queryByText(ERROR)).toBeNull();
    expect(onCommit).not.toHaveBeenCalled();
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
    await fireEvent(input, 'submitEditing');
    await fireEvent(input, 'blur');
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
  it('laat de opgeslagen waarde staan en verwerkt alleen de eindtekst, niet de tussenstappen', async () => {
    const stored = { kcal: 2400 };
    const onCommit = jest.fn((text: string) => {
      const n = Number(text);
      if (!(n >= 500 && n <= 10000)) return false;
      stored.kcal = n;
      return true;
    });
    await setup(onCommit);
    const input = screen.getByLabelText('Calorieën');
    await fireEvent(input, 'focus');
    for (const text of ['2', '25', '250', '2500', '25000']) await fireEvent.changeText(input, text);
    await fireEvent(input, 'blur');
    expect(onCommit.mock.calls.map((c) => c[0])).toEqual(['25000']);
    expect(stored.kcal).toBe(2400);
    expect(screen.getByText(ERROR)).toBeTruthy();
    expect(screen.getByLabelText('Calorieën').props.value).toBe('2.400');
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
