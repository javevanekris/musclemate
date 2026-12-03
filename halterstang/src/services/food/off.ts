import { Platform } from 'react-native';

import type { Food } from '../../domain/types';

// Open Food Facts. Er gaat alleen een barcode of zoektekst naar buiten, niets over de gebruiker.
const BASE = 'https://world.openfoodfacts.org';
const FIELDS = 'code,product_name,brands,nutriments,serving_quantity';
const USER_AGENT = 'Halterstang/0.1 (persoonlijke app)';
const OFFLINE = 'Geen verbinding met Open Food Facts';
const MIN_QUERY = 3;

const round1 = (n: number) => Math.round(n * 10) / 10;

function num(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value.replace(',', '.')) : value;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function productToFood(raw: unknown): Food | null {
  const product = record(raw);
  if (!product) return null;
  const nutriments = record(product.nutriments);
  const kcal = nutriments ? num(nutriments['energy-kcal_100g']) : null;
  if (kcal === null || kcal < 0) return null;

  const macro = (key: string) => Math.max(0, round1(num(nutriments?.[key]) ?? 0));
  const code = typeof product.code === 'string' || typeof product.code === 'number' ? String(product.code).trim() : '';
  const name = typeof product.product_name === 'string' ? product.product_name.trim() : '';
  const brand = typeof product.brands === 'string' ? product.brands.split(',')[0].trim() : '';
  const serving = num(product.serving_quantity);

  return {
    id: code ? `off-${code}` : `off-${name.toLowerCase().replace(/\s+/g, '-')}`,
    name: name || 'Onbekend product',
    ...(brand ? { brand } : {}),
    kcal100: round1(kcal),
    protein100: macro('proteins_100g'),
    carbs100: macro('carbohydrates_100g'),
    fat100: macro('fat_100g'),
    portionG: serving !== null && serving > 0 ? serving : 100,
    ...(code ? { barcode: code } : {}),
    source: 'openfoodfacts',
  };
}

/** Zet het antwoord van de product-API om in een Food; null als het product ontbreekt of geen kcal per 100 g heeft. */
export function parseOffProduct(json: unknown): Food | null {
  const root = record(json);
  if (!root || root.status === 0) return null;
  return productToFood(root.product);
}

// Browsers verbieden een eigen User-Agent; op het web laten we de header weg.
function headers(): Record<string, string> {
  return Platform.OS === 'web' ? {} : { 'User-Agent': USER_AGENT };
}

async function getJson(url: string, allowNotFound: boolean): Promise<unknown> {
  try {
    const response = await fetch(url, { headers: headers() });
    if (response.status === 404 && allowNotFound) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await response.json();
  } catch {
    throw new Error(OFFLINE);
  }
}

/** Zoekt een product op barcode. Geeft null als het onbekend is; een netwerkfout wordt Error('Geen verbinding met Open Food Facts'). */
export async function lookupBarcode(code: string): Promise<Food | null> {
  const clean = code.trim();
  if (!clean) return null;
  const json = await getJson(`${BASE}/api/v2/product/${encodeURIComponent(clean)}.json?fields=${FIELDS}`, true);
  return parseOffProduct(json);
}

/** Zoekt producten op naam (vanaf 3 tekens); producten zonder kcal vallen weg. */
export async function searchFoods(query: string): Promise<Food[]> {
  const q = query.trim();
  if (q.length < MIN_QUERY) return [];
  const url =
    `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1` +
    `&page_size=20&fields=${FIELDS}&lc=nl&cc=nl`;
  const json = record(await getJson(url, false));
  const products = json && Array.isArray(json.products) ? json.products : [];
  return products.map(productToFood).filter((f): f is Food => f !== null);
}
