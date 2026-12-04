import { act, render, screen } from '@testing-library/react-native';
import { AppState, Text, type AppStateStatus } from 'react-native';

import { toISODate } from '@/domain/dates';
import { useFreshNow } from '@/ui';

function Today() {
  return <Text>{toISODate(useFreshNow())}</Text>;
}

describe('useFreshNow', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('een scherm dat is blijven staan toont de nieuwe dag zodra de app weer naar voren komt', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 3, 22) });
    const handlers: ((state: AppStateStatus) => void)[] = [];
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      handlers.push(handler as (state: AppStateStatus) => void);
      return { remove } as unknown as ReturnType<typeof AppState.addEventListener>;
    });
    const view = await render(<Today />);
    expect(screen.getByText('2026-12-03')).toBeTruthy();

    jest.setSystemTime(new Date(2026, 11, 4, 7));
    await act(async () => handlers.forEach((h) => h('background')));
    expect(screen.getByText('2026-12-03')).toBeTruthy();
    await act(async () => handlers.forEach((h) => h('active')));
    expect(screen.getByText('2026-12-04')).toBeTruthy();

    await view.unmount();
    expect(remove).toHaveBeenCalled();
  });
});
