import type { RidePoint } from '../domain/ride';
import type { ID } from '../domain/types';
import { reportStorageError, storageProxy } from './storage';

/** Elke rit bewaart zijn route onder een eigen sleutel, los van de stores. */
export const routeKey = (id: ID) => `hs.route.${id}`;

export async function saveRoute(id: ID, points: RidePoint[]): Promise<void> {
  try {
    await storageProxy.setItem(routeKey(id), JSON.stringify(points));
  } catch (e) {
    reportStorageError('write', routeKey(id), e);
  }
}

/** null als de route ontbreekt of onleesbaar is. */
export async function loadRoute(id: ID): Promise<RidePoint[] | null> {
  try {
    const raw = await storageProxy.getItem(routeKey(id));
    if (raw == null) return null;
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RidePoint[]) : null;
  } catch (e) {
    reportStorageError('read', routeKey(id), e);
    return null;
  }
}

/** Haalt elke bewaarde route weg, ook als er geen sessie meer naar verwijst. */
export async function removeAllRoutes(): Promise<void> {
  const prefix = routeKey('');
  const keys = await storageProxy.getAllKeys();
  await Promise.all(keys.filter((k) => k.startsWith(prefix)).map((k) => storageProxy.removeItem(k)));
}

export async function removeRoute(id: ID): Promise<void> {
  try {
    await storageProxy.removeItem(routeKey(id));
  } catch (e) {
    reportStorageError('remove', routeKey(id), e);
  }
}
