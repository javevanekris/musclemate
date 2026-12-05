import { location, setLocation, type Fix } from '..';
import { fakeLocation } from '../testing';

describe('locatiedienst', () => {
  it('de terugval kent geen locatie', async () => {
    expect(location.supported()).toBe(false);
    expect(await location.requestPermission()).toBe('unavailable');
  });

  it('de nepdienst speelt punten af naar alle ontvangers', async () => {
    const fake = fakeLocation();
    setLocation(fake.service);
    const got: Fix[][] = [];
    const off = location.subscribe((f) => got.push(f));
    await location.start('fietsen');
    expect(fake.running()).toBe('fietsen');
    fake.emit([{ lat: 52, lon: 5, t: 1, acc: 5, kmh: null }]);
    off();
    fake.emit([{ lat: 52, lon: 5, t: 2, acc: 5, kmh: null }]);
    expect(got).toHaveLength(1);
    await location.stop();
    expect(fake.running()).toBeNull();
    setLocation(null);
  });

  it('de nepdienst kan toestemming weigeren', async () => {
    setLocation(fakeLocation({ permission: 'denied' }).service);
    expect(await location.requestPermission()).toBe('denied');
    setLocation(null);
  });
});
