import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';

import { clearAllData, loadDemoData, memoryStorage, setStorage, useNutrition, useSettings } from '@/data';
import type { Supplement } from '@/domain/types';

// Donderdag 3 december 2026, 17:00: de dag van de ontwerpen en de demodata.
const NOW = new Date(2026, 11, 3, 17);
const TODAY = '2026-12-03';

jest.setTimeout(30000);

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  setStorage(memoryStorage());
  clearAllData();
  useSettings.getState().update({ onboarded: true }); // de poort stuurt anders naar start/doel
});

afterEach(() => {
  jest.useRealTimers();
});

const open = (url: string) => renderRouter('./app', { initialUrl: url });
const noNaN = () => expect(JSON.stringify(screen.toJSON())).not.toContain('NaN');
const box = (name: string) => screen.getByRole('checkbox', { name });
const supplements = () => useNutrition.getState().supplements;

const creatine: Supplement = { id: 'creatine', name: 'Creatine', dose: '5 g', moment: 'ochtend' };
const zink: Supplement = { id: 'zink', name: 'Zink', dose: '1 tablet', moment: 'avond' };

describe('Supplementen op Voeding', () => {
  it('zonder supplementen staat er alleen een link om ze toe te voegen', async () => {
    await open('/voeding');
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    await fireEvent.press(screen.getByText('Supplementen toevoegen'));
    expect(screen).toHavePathname('/voeding/supplementen');
  });

  it('met demodata: de lijst op volgorde van moment, wat al genomen is en de link Beheer', async () => {
    loadDemoData(NOW);
    await open('/voeding');
    expect(screen.getByText('Supplementen')).toBeTruthy();
    expect(screen.getByText('2 van 3')).toBeTruthy();
    expect(screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel)).toEqual([
      'Creatine, 5 g, ochtend',
      'Vitamine D, 1 tablet, ochtend',
      'Magnesium, 2 capsules, avond',
    ]);
    expect(box('Creatine, 5 g, ochtend')).toBeChecked();
    expect(box('Magnesium, 2 capsules, avond')).not.toBeChecked();
    expect(screen.getByText('2 capsules, avond')).toBeTruthy();
    noNaN();
    await fireEvent.press(screen.getByText('Beheer'));
    expect(screen).toHavePathname('/voeding/supplementen');
  });

  it('aanvinken en weer uitvinken per dag; kcal en macro\'s blijven gelijk', async () => {
    loadDemoData(NOW);
    await open('/voeding');
    await fireEvent.press(box('Magnesium, 2 capsules, avond'));
    expect(box('Magnesium, 2 capsules, avond')).toBeChecked();
    expect(screen.getByText('3 van 3')).toBeTruthy();
    expect(useNutrition.getState().supplementLog[TODAY]).toContain('demo-s-magnesium');
    expect(screen.getByText('760')).toBeTruthy();
    expect(screen.getByText('1.640 gegeten van 2.400')).toBeTruthy();
    await fireEvent.press(box('Creatine, 5 g, ochtend'));
    expect(box('Creatine, 5 g, ochtend')).not.toBeChecked();
    expect(screen.getByText('2 van 3')).toBeTruthy();
  });

  it('sorteert op ochtend, voor training, na training, avond en dan op naam', async () => {
    useNutrition.setState({
      supplements: [
        zink,
        { id: 'c', name: 'Cafeïne', dose: '200 mg', moment: 'voor training' },
        { id: 'a', name: 'Ashwagandha', dose: '', moment: 'avond' },
        { id: 'w', name: 'Whey', dose: '30 g', moment: 'na training' },
        creatine,
      ],
    });
    await open('/voeding');
    expect(screen.getAllByRole('checkbox').map((c) => c.props.accessibilityLabel)).toEqual([
      'Creatine, 5 g, ochtend',
      'Cafeïne, 200 mg, voor training',
      'Whey, 30 g, na training',
      'Ashwagandha, avond',
      'Zink, 1 tablet, avond',
    ]);
    expect(screen.getByText('0 van 5')).toBeTruthy();
  });
});

describe('Supplementen beheren', () => {
  it('een lege lijst toont een hint en de knop om er een toe te voegen; buiten de menubalk', async () => {
    await open('/voeding/supplementen');
    expect(screen).toHavePathname('/voeding/supplementen');
    expect(screen.getByText('Supplementen')).toBeTruthy();
    expect(screen.getByText('Nog geen supplementen')).toBeTruthy();
    expect(screen.getByText('Supplement toevoegen')).toBeTruthy();
    expect(screen.queryAllByTestId(/^tab-/)).toHaveLength(0);
    noNaN();
  });

  it('een supplement toevoegen met naam, dosis en moment', async () => {
    await open('/voeding/supplementen');
    await fireEvent.press(screen.getByText('Supplement toevoegen'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Creatine');
    await fireEvent.changeText(screen.getByLabelText('Dosis'), '5 g');
    await fireEvent.press(screen.getByText('Na training'));
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(supplements()).toEqual([{ id: expect.any(String), name: 'Creatine', dose: '5 g', moment: 'na training' }]);
    expect(screen.queryByLabelText('Naam')).toBeNull();
    expect(screen.getByText('Creatine')).toBeTruthy();
    expect(screen.getByText('5 g, na training')).toBeTruthy();
  });

  it('zonder naam: "Vul een naam in" en er wordt niets bewaard', async () => {
    await open('/voeding/supplementen');
    await fireEvent.press(screen.getByText('Supplement toevoegen'));
    await fireEvent.changeText(screen.getByLabelText('Dosis'), '5 g');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(screen.getByText('Vul een naam in')).toBeTruthy();
    expect(supplements()).toEqual([]);
  });

  it('een tik op een supplement opent het om aan te passen', async () => {
    useNutrition.setState({ supplements: [creatine, zink] });
    await open('/voeding/supplementen');
    await fireEvent.press(screen.getByLabelText('Creatine, 5 g, ochtend'));
    expect(screen.getByLabelText('Naam').props.value).toBe('Creatine');
    await fireEvent.changeText(screen.getByLabelText('Dosis'), '3 g');
    await fireEvent.press(screen.getByText('Opslaan'));
    expect(supplements()).toEqual([{ ...creatine, dose: '3 g' }, zink]);
  });

  it('Annuleren sluit de editor zonder te bewaren', async () => {
    useNutrition.setState({ supplements: [creatine] });
    await open('/voeding/supplementen');
    await fireEvent.press(screen.getByLabelText('Creatine, 5 g, ochtend'));
    await fireEvent.changeText(screen.getByLabelText('Naam'), 'Iets anders');
    await fireEvent.press(screen.getByText('Annuleren'));
    expect(supplements()).toEqual([creatine]);
    expect(screen.queryByLabelText('Naam')).toBeNull();
  });

  it('Verwijderen vraagt één keer om bevestiging en haalt het ook uit het logboek', async () => {
    useNutrition.setState({ supplements: [creatine, zink], supplementLog: { [TODAY]: ['creatine', 'zink'] } });
    await open('/voeding/supplementen');
    await fireEvent.press(screen.getByLabelText('Creatine, 5 g, ochtend'));
    await fireEvent.press(screen.getByText('Verwijderen'));
    expect(supplements()).toHaveLength(2);
    await fireEvent.press(screen.getByText('Tik nogmaals om te verwijderen'));
    expect(supplements()).toEqual([zink]);
    expect(useNutrition.getState().supplementLog[TODAY]).toEqual(['zink']);
    expect(screen.queryByText('Creatine')).toBeNull();
  });
});
