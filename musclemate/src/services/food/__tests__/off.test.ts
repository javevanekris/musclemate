import { lookupBarcode, parseOffProduct, searchFoods } from '../off';

const kwark = {
  status: 1,
  product: {
    code: '8710398500434',
    product_name: 'Magere kwark',
    brands: 'Campina, Melkunie',
    serving_quantity: '125',
    nutriments: { 'energy-kcal_100g': 59, proteins_100g: 10.4, carbohydrates_100g: 3.6, fat_100g: 0.3 },
  },
};

const okResponse = (body: unknown, status = 200) =>
  Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) } as Response);

let fetchMock: jest.Mock;
beforeEach(() => {
  fetchMock = jest.fn();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe('parseOffProduct: uitgebreide voedingswaarden', () => {
  const withNutriments = (extra: Record<string, unknown>) =>
    parseOffProduct({ ...kwark, product: { ...kwark.product, nutriments: { ...kwark.product.nutriments, ...extra } } });
  const DETAILS = ['sugar100', 'satFat100', 'fiber100', 'salt100'];

  it('neemt suikers, verzadigd vet, vezels en zout over als Open Food Facts ze geeft', () => {
    const food = withNutriments({ sugars_100g: 3.55, 'saturated-fat_100g': '0,2', fiber_100g: 0, salt_100g: 0.127 });
    expect(food).toMatchObject({ sugar100: 3.55, satFat100: 0.2, fiber100: 0, salt100: 0.13 });
  });

  it('laat een waarde die ontbreekt onbekend in plaats van er nul van te maken', () => {
    const food = withNutriments({ sugars_100g: 3.6 });
    expect(food).toMatchObject({ sugar100: 3.6 });
    for (const key of DETAILS.slice(1)) expect(food).not.toHaveProperty(key);
  });

  it('slaat een lege of negatieve waarde over', () => {
    const food = withNutriments({ sugars_100g: '', 'saturated-fat_100g': -1, fiber_100g: 'veel', salt_100g: null });
    expect(food).not.toBeNull();
    for (const key of DETAILS) expect(food).not.toHaveProperty(key);
  });
});

describe('parseOffProduct', () => {
  it('slaat een product met een lege kcal-waarde over in plaats van er 0 kcal van te maken', () => {
    const withKcal = (kcal: unknown) => parseOffProduct({ ...kwark, product: { ...kwark.product, nutriments: { 'energy-kcal_100g': kcal } } });
    expect(withKcal('')).toBeNull();
    expect(withKcal('  ')).toBeNull();
    expect(withKcal('59,5')?.kcal100).toBe(59.5);
  });

  it('maakt een Food van een product met kcal', () => {
    const food = parseOffProduct({
      product: {
        product_name: 'Magere kwark',
        nutriments: { 'energy-kcal_100g': 59, proteins_100g: 10.4, carbohydrates_100g: 3.6, fat_100g: 0.3 },
        code: '8710398500434',
      },
      status: 1,
    });
    expect(food).toMatchObject({
      name: 'Magere kwark',
      kcal100: 59,
      protein100: 10.4,
      carbs100: 3.6,
      fat100: 0.3,
      portionG: 100,
      source: 'openfoodfacts',
      barcode: '8710398500434',
    });
    expect(food?.id).toBeTruthy();
  });

  it('neemt het eerste merk en de portiegrootte over', () => {
    expect(parseOffProduct(kwark)).toMatchObject({ brand: 'Campina', portionG: 125 });
  });

  it('maakt van een merktag een leesbare merknaam', () => {
    const brandOf = (brands: unknown) => parseOffProduct({ ...kwark, product: { ...kwark.product, brands } })?.brand;
    expect(brandOf(['albert-heijn'])).toBe('Albert Heijn');
    expect(brandOf(['xx:g-woon'])).toBe('G Woon');
    expect(brandOf(['jumbo'])).toBe('Jumbo');
    expect(brandOf('AH Squeezer')).toBe('AH Squeezer');
    expect(brandOf('Campina, Melkunie')).toBe('Campina');
  });

  it('geeft null zonder energy-kcal_100g', () => {
    expect(parseOffProduct({ status: 1, product: { product_name: 'X', code: '1', nutriments: { proteins_100g: 3 } } })).toBeNull();
    expect(parseOffProduct({ status: 1, product: { product_name: 'X', code: '1' } })).toBeNull();
  });

  it('geeft null bij status 0 of rommel', () => {
    expect(parseOffProduct({ status: 0 })).toBeNull();
    expect(parseOffProduct(null)).toBeNull();
    expect(parseOffProduct('x')).toBeNull();
  });

  it('vult ontbrekende macro\'s met 0 en negeert onzin als portie', () => {
    const food = parseOffProduct({
      status: 1,
      product: { product_name: 'Appel', code: '2', serving_quantity: 'abc', nutriments: { 'energy-kcal_100g': '52' } },
    });
    expect(food).toMatchObject({ kcal100: 52, protein100: 0, carbs100: 0, fat100: 0, portionG: 100 });
  });
});

describe('lookupBarcode', () => {
  it('weigt met een Error als er geen verbinding is', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(lookupBarcode('8710398500434')).rejects.toThrow(new Error('Geen verbinding met Open Food Facts'));
    await expect(lookupBarcode('8710398500434')).rejects.toBeInstanceOf(Error);
  });

  it('geeft dezelfde fout bij een serverfout of kapotte JSON', async () => {
    fetchMock.mockReturnValueOnce(okResponse({}, 503));
    await expect(lookupBarcode('1')).rejects.toThrow('Geen verbinding met Open Food Facts');
    fetchMock.mockReturnValueOnce(Promise.resolve({ ok: true, status: 200, json: () => Promise.reject(new Error('bad json')) }));
    await expect(lookupBarcode('1')).rejects.toThrow('Geen verbinding met Open Food Facts');
  });

  it('vraagt alleen om de barcode en geeft het product terug', async () => {
    fetchMock.mockReturnValue(okResponse(kwark));
    const food = await lookupBarcode(' 8710398500434 ');
    expect(food?.name).toBe('Magere kwark');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://world.openfoodfacts.org/api/v2/product/8710398500434.json?fields=code,product_name,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity_unit',
    );
    expect(init.headers['User-Agent']).toBe('MuscleMate/0.1 (persoonlijke app)');
  });

  it('geeft null voor een onbekend product (404 met status 0)', async () => {
    fetchMock.mockReturnValue(okResponse({ status: 0, status_verbose: 'product not found' }, 404));
    await expect(lookupBarcode('0000')).resolves.toBeNull();
  });
});

describe('searchFoods', () => {
  const NEW_URL =
    'https://search.openfoodfacts.org/search?q=kwark%20%26%20co&langs=nl&page_size=20&fields=code,product_name,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity_unit';
  const OLD_URL =
    'https://world.openfoodfacts.org/cgi/search.pl?search_terms=kwark%20%26%20co&search_simple=1&action=process&json=1&page_size=20&fields=code,product_name,brands,nutriments,serving_quantity,serving_quantity_unit,product_quantity_unit&lc=nl&cc=nl';

  it('zoekt pas vanaf 3 tekens', async () => {
    await expect(searchFoods('ka')).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('leest hits van de zoekdienst, ook met brands als lijst, en slaat producten zonder kcal over', async () => {
    fetchMock.mockReturnValue(
      okResponse({
        hits: [
          { ...kwark.product, brands: ['xx:Campina', 'Melkunie'] },
          { code: '9', product_name: 'Zonder', nutriments: {} },
          { code: '7', product_name: 'Skyr', brands: 'Arla', nutriments: { 'energy-kcal_100g': 63 } },
        ],
      }),
    );
    const found = await searchFoods('kwark & co');
    expect(found.map((f) => f.name)).toEqual(['Magere kwark', 'Skyr']);
    expect(found[0].brand).toBe('Campina');
    expect(found[1].brand).toBe('Arla');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe(NEW_URL);
  });

  it('valt terug op cgi/search.pl als de zoekdienst faalt', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    fetchMock.mockReturnValueOnce(okResponse({ products: [kwark.product] }));
    const found = await searchFoods('kwark & co');
    expect(found.map((f) => f.name)).toEqual(['Magere kwark']);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(OLD_URL);
  });

  it('valt ook terug bij een niet-2xx antwoord', async () => {
    fetchMock.mockReturnValueOnce(okResponse({}, 502));
    fetchMock.mockReturnValueOnce(okResponse({ products: [kwark.product] }));
    await expect(searchFoods('kwark & co')).resolves.toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('meldt een netwerkfout als Error als beide falen', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    await expect(searchFoods('kwark')).rejects.toThrow(new Error('Geen verbinding met Open Food Facts'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
