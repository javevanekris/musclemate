import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button } from '@/ui';

// @testing-library/react-native 14: render is async.

describe('Button, tekstvariant', () => {
  it('staat standaard links', async () => {
    await render(<Button title="Annuleren" variant="text" />);
    expect(StyleSheet.flatten(screen.getByRole('button').props.style).alignSelf).toBe('flex-start');
  });

  it('staat gecentreerd met align="center"', async () => {
    await render(<Button title="Annuleren" variant="text" align="center" />);
    expect(StyleSheet.flatten(screen.getByRole('button').props.style).alignSelf).toBe('center');
  });
});
