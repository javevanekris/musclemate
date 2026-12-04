import { fireEvent, render, screen } from '@testing-library/react-native';

import { Stepper } from '../Stepper';

const noop = () => undefined;

function setup(onEdit: (t: string) => void) {
  return render(
    <Stepper label="Gewicht" value="70 kg" minusLabel="−2,5" plusLabel="+2,5" onMinus={noop} onPlus={noop} onEdit={onEdit} inputMode="decimal" />,
  );
}

describe('Stepper typen', () => {
  it('geeft elke getypte tekst meteen door, zonder blur of klaar', async () => {
    const onEdit = jest.fn();
    await setup(onEdit);
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '7');
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '72,5');
    expect(onEdit.mock.calls).toEqual([['7'], ['72,5']]);
    // Het veld blijft open tot blur of klaar.
    expect(screen.getByLabelText('Gewicht')).toBeTruthy();
  });

  it('blur sluit het veld en geeft de tekst niet nog een keer door', async () => {
    const onEdit = jest.fn();
    await setup(onEdit);
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '72,5');
    await fireEvent(screen.getByLabelText('Gewicht'), 'blur');
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText('Gewicht')).toBeNull();
  });

  it('een leeg veld geeft de tekst van het begin door, niet de laatste tussenwaarde', async () => {
    const onEdit = jest.fn();
    await setup(onEdit);
    await fireEvent.press(screen.getByLabelText('Gewicht typen'));
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '7');
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '');
    await fireEvent.changeText(screen.getByLabelText('Gewicht'), '  ');
    expect(onEdit.mock.calls).toEqual([['7'], ['70'], ['70']]);
  });
});
